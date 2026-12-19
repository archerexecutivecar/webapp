<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AssistantProfile;
use App\Models\AuditLog;
use App\Models\LoginCode;
use App\Models\RideRequest;
use App\Models\Role;
use App\Models\User;
use App\Support\CustomerMailer;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * Read-only customer directory for dispatch/operations. Customers are User rows holding only the
 * `customer` role; staff accounts are never listed here. Opening a customer is audited because the
 * record holds personal data.
 */
class CustomerController extends Controller
{
    /** GET /admin/customers?search= or ?q= */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $searchInput = trim((string) ($data['search'] ?? $data['q'] ?? ''));

        $query = $this->customers()
            ->withCount('rideRequests')
            ->withMax('rideRequests', 'created_at');

        if ($searchInput !== '') {
            // Escape LIKE wildcards so a search for "%" or "_" matches literally.
            $term = '%'.addcslashes(Str::lower($searchInput), '%_\\').'%';
            $query->where(fn ($q) => $q
                ->whereRaw('lower(name) like ?', [$term])
                ->orWhereRaw('lower(email) like ?', [$term])
                ->orWhereRaw('lower(phone) like ?', [$term]));
        }

        $customers = $query->orderByDesc('ride_requests_max_created_at')->orderByDesc('id')->limit(200)->get()
            ->map(fn (User $u) => $this->summary($u));

        return ApiResponse::data(['customers' => $customers]);
    }

    /** POST /admin/customers */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:150|unique:users,email',
            'phone' => 'nullable|string|max:50',
        ]);

        $email = Str::lower(trim($validated['email']));
        $user = User::create([
            'name' => trim($validated['name']),
            'email' => $email,
            'password' => Str::random(64),
            'phone' => $validated['phone'] ?? null,
        ]);

        $role = Role::where('key', 'customer')->first();
        if ($role) {
            $user->roles()->attach($role->id);
        }

        CustomerMailer::sendWelcome($user);

        AuditLog::record('customer.created', $request->user()->getKey(), ['customer_id' => $user->id], $user);

        return ApiResponse::data(['customer' => $this->summary($user->fresh())], 201);
    }

    /** GET /admin/customers/{id} */
    public function show(Request $request, int $id): JsonResponse
    {
        $user = $this->customers()->withCount('rideRequests')->withMax('rideRequests', 'created_at')->findOrFail($id);

        $rides = RideRequest::with('assignedDriver:id,name')
            ->where(function ($q) use ($user) {
                $q->where('customer_id', $user->id)
                  ->orWhere('email', $user->email);
            })
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn (RideRequest $r) => [
                'id' => $r->id, 'reference' => $r->reference, 'request_type' => $r->request_type, 'service_type' => $r->service_type,
                'status' => $r->status, 'ride_date' => $r->ride_date, 'ride_time' => $r->ride_time,
                'pickup_location' => $r->pickup_location, 'dropoff_location' => $r->dropoff_location,
                'vehicle' => $r->vehicle, 'driver_tier' => $r->driver_tier,
                'driver' => $r->assignedDriver?->name, 'created_at' => $r->created_at?->toIso8601String(),
                'fare_amount' => $this->fareAmountFromRide($r),
            ]);

        // EA/PA profiles saved under the same email (an assistant can have submitted more than one).
        $profiles = AssistantProfile::where('email', $user->email)->orderByDesc('created_at')->get()
            ->map(fn (AssistantProfile $p) => [
                'id' => $p->id, 'reference' => $p->reference, 'company' => $p->company, 'mobile' => $p->mobile,
                'data' => $p->data, 'created_at' => $p->created_at?->toIso8601String(),
            ]);

        AuditLog::record('customer.viewed', $request->user()->getKey(), ['customer_id' => $user->id], $user);

        return ApiResponse::data(['customer' => $this->summary($user) + ['rides' => $rides, 'assistant_profiles' => $profiles]]);
    }

    /**
     * POST /admin/customers/{id}/reset-credentials
     * Removes the customer's password, signs out every session and voids pending sign-in codes, then emails
     * them. Staff never see or set a customer's password; the customer signs in with an emailed code and
     * chooses a new password themselves.
     */
    public function resetCredentials(Request $request, int $id): JsonResponse
    {
        $user = $this->customers()->findOrFail($id);

        $user->forceFill(['password' => Str::random(48), 'password_set_at' => null])->save();
        $user->apiTokens()->delete();
        LoginCode::where('email', Str::lower($user->email))->whereNull('consumed_at')->update(['consumed_at' => now()]);

        AuditLog::record('customer.credentials_reset', $request->user()->getKey(), ['customer_id' => $user->id], $user);

        $tpl = \App\Models\EmailTemplate::render('customer_credentials_reset', [
            'customer_name' => $user->name ?: 'Valued Customer',
            'email' => $user->email,
            'dispatch_phone' => '(848) 231-9997',
        ]);

        if ($tpl['is_active']) {
            Mail::raw(
                $tpl['body'],
                fn ($m) => $m->to($user->email)->subject($tpl['subject'])
            );
        }

        return ApiResponse::data(['message' => 'Credentials reset. The customer was emailed and can sign in with an emailed code.', 'has_password' => false]);
    }

    /** POST /admin/customers/{id}/reset-password — set a new customer portal password and revoke active sessions. */
    public function resetPassword(Request $request, int $id): JsonResponse
    {
        $user = $this->customers()->findOrFail($id);

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'max:255'],
        ]);

        return DB::transaction(function () use ($user, $validated, $request): JsonResponse {
            $user->forceFill([
                'password' => Hash::make($validated['password']),
                'password_set_at' => now(),
            ])->save();
            $user->apiTokens()->delete();
            LoginCode::where('email', Str::lower($user->email))->whereNull('consumed_at')->update(['consumed_at' => now()]);

            AuditLog::record('customer.password_reset', $request->user()?->getKey(), ['customer_id' => $user->id], $user);

            return ApiResponse::data([
                'message' => 'Client password has been reset. Active sessions were signed out.',
                'has_password' => true,
            ]);
        });
    }

    /** PUT /admin/customers/{id} */
    public function update(Request $request, int $id): JsonResponse
    {
        $user = $this->customers()->findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:100',
            'phone' => 'nullable|string|max:50',
            'email' => 'sometimes|required|email|max:150|unique:users,email,' . $user->id,
            'preferred_driver' => 'nullable|string|max:100',
            'home_address' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
            'cash_venmo_approved' => 'nullable|boolean',
            'client_vehicles' => 'nullable|array',
            'agreement_signed' => 'nullable|boolean',
        ]);

        $prefs = $user->preferences ?? [];
        if (array_key_exists('preferred_driver', $validated)) $prefs['preferred_driver'] = $validated['preferred_driver'];
        if (array_key_exists('home_address', $validated)) $prefs['home_address'] = $validated['home_address'];
        if (array_key_exists('notes', $validated)) $prefs['notes'] = $validated['notes'];
        if (array_key_exists('cash_venmo_approved', $validated)) $prefs['cash_venmo_approved'] = (bool) $validated['cash_venmo_approved'];
        if (array_key_exists('client_vehicles', $validated)) $prefs['client_vehicles'] = $validated['client_vehicles'];
        if (array_key_exists('agreement_signed', $validated)) $prefs['agreement_signed'] = (bool) $validated['agreement_signed'];

        $user->forceFill([
            'name' => $validated['name'] ?? $user->name,
            'phone' => array_key_exists('phone', $validated) ? $validated['phone'] : $user->phone,
            'email' => $validated['email'] ?? $user->email,
            'preferences' => $prefs,
        ])->save();

        AuditLog::record('customer.updated', $request->user()->getKey(), [
            'customer_id' => $user->id,
            'cash_venmo_approved' => $prefs['cash_venmo_approved'] ?? false,
        ], $user);

        return ApiResponse::data(['customer' => $this->summary($user->fresh())]);
    }

    /** Users whose only role is customer. */
    private function customers()
    {
        return User::query()
            ->whereHas('roles', fn ($q) => $q->where('key', 'customer'))
            ->whereDoesntHave('roles', fn ($q) => $q->where('key', '!=', 'customer'));
    }

    private function summary(User $u): array
    {
        $prefs = $u->preferences ?? [];
        $isCashApproved = (bool) ($prefs['cash_venmo_approved'] ?? false);
        $vehicles = $prefs['client_vehicles'] ?? [];
        if (! is_array($vehicles)) {
            $vehicles = [];
        }

        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'status' => $u->status,
            'has_password' => $u->password_set_at !== null,
            'email_verified' => $u->email_verified_at !== null,
            'last_login_at' => $u->last_login_at?->toIso8601String(),
            'created_at' => $u->created_at?->toIso8601String(),
            'rides_count' => (int) ($u->ride_requests_count ?? 0),
            'last_ride_at' => $u->ride_requests_max_created_at ? \Illuminate\Support\Carbon::parse($u->ride_requests_max_created_at)->toIso8601String() : null,
            'preferred_driver' => $prefs['preferred_driver'] ?? null,
            'home_address' => $prefs['home_address'] ?? null,
            'notes' => $prefs['notes'] ?? null,
            'cash_venmo_approved' => $isCashApproved,
            'payment_label' => $isCashApproved ? 'Cash/Venmo OK' : 'Card',
            // Only report a stored preference total; never invent prototype spend for empty profiles.
            'lifetime_spend' => array_key_exists('lifetime_spend', $prefs) ? (float) $prefs['lifetime_spend'] : 0.0,
            'agreement_signed' => (bool) ($prefs['agreement_signed'] ?? false),
            'client_vehicles' => array_values($vehicles),
        ];
    }

    /** Real stored fare only — never invent prototype amounts when closeout/pricing is missing. */
    private function fareAmountFromRide(RideRequest $r): ?float
    {
        $details = is_array($r->details) ? $r->details : [];
        $closeout = is_array($details['closeout'] ?? null) ? $details['closeout'] : [];

        foreach ([
            $details['ride_amount'] ?? null,
            $closeout['total'] ?? null,
            $closeout['amount'] ?? null,
            $details['fare_total'] ?? null,
            $details['booked_price'] ?? null,
            $details['fare'] ?? null,
        ] as $candidate) {
            if ($candidate === null || $candidate === '') {
                continue;
            }
            if (! is_numeric($candidate)) {
                continue;
            }

            return round((float) $candidate, 2);
        }

        return null;
    }
}
