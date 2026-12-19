<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PartnerProfile;
use App\Models\RideRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PartnerProfileController extends Controller
{
    /** GET /v1/admin/partner-profiles */
    public function index(Request $request): JsonResponse
    {
        $query = PartnerProfile::withCount('teamMembers')
            ->withCount('rideRequests')
            ->withSum('rideRequests as hotel_commission_sum_cents', 'hotel_commission_cents')
            ->withSum('rideRequests as driver_commission_sum_cents', 'driver_commission_cents')
            ->orderByDesc('created_at');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search): void {
                $q->where('property_name', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $partners = $query->get()->map(fn (PartnerProfile $p) => [
            'id' => $p->id,
            'reference' => $p->reference,
            'property_type' => $p->property_type,
            'property_name' => $p->property_name,
            'brand' => $p->brand,
            'city' => $p->city,
            'phone' => $p->phone,
            'desk_email' => $p->desk_email,
            'airports' => $p->airports,
            'staging_notes' => $p->staging_notes,
            'contact_name' => trim($p->first_name.' '.$p->last_name),
            'email' => $p->email,
            'mobile' => $p->mobile,
            'house_account_approved' => (bool) $p->house_account_approved,
            'hotel_commission_bp' => (int) $p->hotel_commission_bp,
            'hotel_commission_flat_cents' => (int) $p->hotel_commission_flat_cents,
            'driver_commission_bp' => (int) $p->driver_commission_bp,
            'driver_commission_flat_cents' => (int) $p->driver_commission_flat_cents,
            'status' => $p->status,
            'team_members_count' => (int) $p->team_members_count,
            'rides_count' => (int) $p->ride_requests_count,
            'hotel_commission_sum_cents' => (int) ($p->hotel_commission_sum_cents ?? 0),
            'driver_commission_sum_cents' => (int) ($p->driver_commission_sum_cents ?? 0),
            'data' => $p->data ?? [],
            'created_at' => $p->created_at?->toIso8601String(),
        ]);

        return ApiResponse::data(['partners' => $partners]);
    }

    /** GET /v1/admin/partner-profiles/{id} */
    public function show(string $id): JsonResponse
    {
        $partner = PartnerProfile::with(['teamMembers', 'rideRequests' => fn ($q) => $q->orderByDesc('created_at')->limit(50)])
            ->findOrFail($id);

        return ApiResponse::data(['partner' => $partner]);
    }

    /** PATCH /v1/admin/partner-profiles/{id} */
    public function update(Request $request, string $id): JsonResponse
    {
        $partner = PartnerProfile::findOrFail($id);

        $data = $request->validate([
            'status' => ['sometimes', Rule::in(['active', 'pending_review', 'suspended'])],
            'house_account_approved' => ['sometimes', 'boolean'],
            'hotel_commission_bp' => ['sometimes', 'integer', 'between:0,5000'],
            'hotel_commission_flat_cents' => ['sometimes', 'integer', 'between:0,500000'],
            'driver_commission_bp' => ['sometimes', 'integer', 'between:0,5000'],
            'driver_commission_flat_cents' => ['sometimes', 'integer', 'between:0,500000'],
        ]);

        $before = $partner->only(array_keys($data));
        $partner->fill($data);
        $partner->save();

        AuditLog::record('partner_profile.updated_by_admin', $request->user()?->getKey(), [
            'reference' => $partner->reference,
            'before' => $before,
            'after' => $partner->only(array_keys($data)),
        ], $partner);

        return ApiResponse::data(['partner' => $partner]);
    }

    /** PATCH /v1/admin/partner-rides/{id}/commission-status */
    public function updateCommissionStatus(Request $request, string $id): JsonResponse
    {
        $ride = RideRequest::where('is_fbo_hotel', true)->findOrFail($id);

        $data = $request->validate([
            'commission_status' => ['required', Rule::in(['pending', 'earned', 'paid', 'void'])],
        ]);

        $from = $ride->commission_status;
        $ride->commission_status = $data['commission_status'];
        $ride->save();

        AuditLog::record('ride_commission.status_updated', $request->user()?->getKey(), [
            'reference' => $ride->reference,
            'from' => $from,
            'to' => $ride->commission_status,
        ], $ride);

        return ApiResponse::data(['ride' => $ride]);
    }
}
