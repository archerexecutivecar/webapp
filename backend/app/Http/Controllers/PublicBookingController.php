<?php

namespace App\Http\Controllers;

use App\Models\AdminNotification;
use App\Models\AssistantProfile;
use App\Models\AuditLog;
use App\Models\PartnerProfile;
use App\Models\PartnerTeamMember;
use App\Models\RideRequest;
use App\Models\SiteTier;
use App\Support\ApiResponse;
use App\Support\AssistantProfileRules;
use App\Support\CustomerAccounts;
use App\Support\CustomerMailer;
use App\Support\FleetAvailability;
use App\Support\OperationalFleet;
use App\Support\PartnerCommissionCalculator;
use App\Support\PartnerProfileRules;
use App\Support\Pricing\QuoteException;
use App\Support\Pricing\QuoteService;
use App\Support\RateCatalog;
use App\Support\ServiceAreas;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Public booking-request intake for the website forms.
 *
 * Authority notes (docs/PRICING_RULES.md): this endpoint NEVER accepts or stores a price, fare or total
 * from the client. Requests are stored as `pending` for dispatch, which confirms the price. Any estimate
 * shown in the browser is display-only. Every field is validated here; the browser is not trusted.
 */
class PublicBookingController extends Controller
{
    private const TYPES = [
        'general' => ['prefix' => 'ARC', 'label' => 'General booking'],
        'point_to_point' => ['prefix' => 'P2P', 'label' => 'Point to Point'],
        'airport' => ['prefix' => 'AIR', 'label' => 'Airport Transportation'],
        'client_car' => ['prefix' => 'CCS', 'label' => 'Client Car Service'],
        'concierge' => ['prefix' => 'CON', 'label' => 'Concierge Services'],
        'assistant_week' => ['prefix' => 'WEEK', 'label' => 'EA/PA weekly plan'],
        'fbo_hotel' => ['prefix' => 'GST', 'label' => 'FBO & Hotel Concierge'],
    ];


    /** POST /v1/booking-requests */
    public function store(Request $request): JsonResponse
    {
        $type = $request->input('request_type');
        if (! is_string($type) || ! array_key_exists($type, self::TYPES)) {
            return ApiResponse::error('VALIDATION_FAILED', 'The given data was invalid.', 422, [
                'request_type' => ['Choose a valid request type.'],
            ]);
        }

        $key = $this->idempotencyKey($request);
        if ($key && ($existing = RideRequest::where('idempotency_key', $key)->first())) {
            return $this->accepted($existing->reference, $existing->status, 200);
        }

        $data = $request->validate($this->rules($type, $request->input('service')));
        $this->assertVehicleInCatalog($data);
        $this->assertVehicleAvailable($data);

        $columns = $this->columns($type, $data);
        $details = Arr::except($data, ['request_type', 'first_name', 'last_name', 'email', 'phone', 'terms_accepted']);
        $partnerExtras = $type === 'fbo_hotel' ? $this->fboHotelColumns($data) : [];

        try {
            $ride = RideRequest::create($columns + $partnerExtras + [
                'reference' => $this->reference(self::TYPES[$type]['prefix'], fn (string $r) => RideRequest::where('reference', $r)->exists()),
                'request_type' => $type,
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'] ?? null,
                'email' => $data['email'] ?? null,
                'phone' => $data['phone'],
                'status' => 'pending',
                'details' => $details ?: null,
                'idempotency_key' => $key,
                // Linked by email: the customer signs in later (emailed code or password) to see this ride.
                'customer_id' => CustomerAccounts::forBooking($data['email'] ?? null, trim($data['first_name'].' '.($data['last_name'] ?? '')), $data['phone'])?->getKey(),
            ]);
        } catch (QueryException $e) {
            // Two simultaneous submits with the same key: return the one that won.
            if ($key && ($existing = RideRequest::where('idempotency_key', $key)->first())) {
                return $this->accepted($existing->reference, $existing->status, 200);
            }
            throw $e;
        }

        AuditLog::record('booking_request.created', null, ['reference' => $ride->reference, 'type' => $type], $ride);

        CustomerMailer::sendBookingConfirmation($ride);
        $this->createSecurityLead($ride, $data);

        AdminNotification::create([
            'ride_request_id' => $ride->id,
            'title' => 'New '.self::TYPES[$type]['label'].' request ('.$ride->reference.')',
            'message' => trim($ride->first_name.' '.$ride->last_name).' submitted a '.self::TYPES[$type]['label'].' request'
                .($ride->ride_date ? ' for '.$ride->ride_date.($ride->ride_time ? ' at '.$ride->ride_time : '') : '').'.',
            'type' => 'ride_request',
            'is_read' => false,
        ]);

        return $this->accepted($ride->reference, $ride->status, 201);
    }

    /** POST /v1/assistant-profiles */
    public function storeAssistantProfile(Request $request): JsonResponse
    {
        $key = $this->idempotencyKey($request);
        if ($key && ($existing = AssistantProfile::where('idempotency_key', $key)->first())) {
            return $this->accepted($existing->reference, $existing->status, 200);
        }

        $short = ['nullable', 'string', 'max:150'];
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150'],
            'mobile' => ['required', 'string', 'max:50'],
            'company' => $short,
            'terms_accepted' => ['accepted'],
        ] + AssistantProfileRules::sections());

        // The assistant gets a customer account too, so they can sign in and see their rides.
        CustomerAccounts::forBooking($data['email'], trim($data['first_name'].' '.$data['last_name']), $data['mobile']);

        try {
            $profile = AssistantProfile::create([
                'reference' => $this->reference('AST', fn (string $r) => AssistantProfile::where('reference', $r)->exists()),
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'],
                'email' => $data['email'],
                'mobile' => $data['mobile'],
                'company' => $data['company'] ?? null,
                'data' => Arr::only($data, ['about', 'company_info', 'people', 'billing']),
                'terms_accepted_at' => now(),
                'idempotency_key' => $key,
                'status' => 'active',
            ]);
        } catch (QueryException $e) {
            if ($key && ($existing = AssistantProfile::where('idempotency_key', $key)->first())) {
                return $this->accepted($existing->reference, $existing->status, 200);
            }
            throw $e;
        }

        // Audit trail without personal details.
        AuditLog::record('assistant_profile.created', null, ['reference' => $profile->reference], $profile);

        return $this->accepted($profile->reference, $profile->status, 201);
    }

    /** POST /v1/partner-profiles */
    public function storePartnerProfile(Request $request): JsonResponse
    {
        $key = $this->idempotencyKey($request);
        if ($key && ($existing = PartnerProfile::where('idempotency_key', $key)->first())) {
            return $this->accepted($existing->reference, $existing->status, 200);
        }

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150'],
            'mobile' => ['required', 'string', 'max:50'],
            'terms_accepted' => ['accepted'],
        ] + PartnerProfileRules::propertyFields(true) + PartnerProfileRules::sections());

        CustomerAccounts::forBooking($data['email'], trim($data['first_name'].' '.$data['last_name']), $data['mobile']);

        try {
            $profile = DB::transaction(function () use ($data, $key) {
                $profile = PartnerProfile::create([
                    'reference' => $this->reference('PTR', fn (string $r) => PartnerProfile::where('reference', $r)->exists()),
                    'property_type' => $data['property_type'],
                    'property_name' => $data['property_name'],
                    'brand' => $data['brand'] ?? null,
                    'address' => $data['address'],
                    'city' => $data['city'],
                    'phone' => $data['phone'],
                    'desk_email' => $data['desk_email'] ?? null,
                    'desk_hours' => $data['desk_hours'] ?? null,
                    'airports' => $data['airports'] ?? null,
                    'staging_notes' => $data['staging_notes'] ?? null,
                    'first_name' => $data['first_name'],
                    'last_name' => $data['last_name'],
                    'role' => $data['role'] ?? null,
                    'mobile' => $data['mobile'],
                    'email' => $data['email'],
                    'preferred_contact' => $data['preferred_contact'] ?? 'Text',
                    'data' => Arr::only($data, PartnerProfileRules::SECTIONS),
                    'house_account_approved' => false,
                    'status' => 'active',
                    'terms_accepted_at' => now(),
                    'idempotency_key' => $key,
                ]);

                foreach ($data['people'] ?? [] as $member) {
                    $user = ! empty($member['email'])
                        ? CustomerAccounts::forBooking($member['email'], $member['name'], $member['mobile'] ?? null)
                        : null;

                    PartnerTeamMember::create([
                        'partner_profile_id' => $profile->getKey(),
                        'user_id' => $user?->getKey(),
                        'name' => $member['name'],
                        'role' => $member['role'] ?? null,
                        'mobile' => $member['mobile'] ?? null,
                        'email' => $member['email'] ?? null,
                        'notify' => $member['notify'] ?? 'Rides they book',
                        'shift' => $member['shift'] ?? 'Day',
                        'is_active' => true,
                    ]);
                }

                return $profile;
            });
        } catch (QueryException $e) {
            if ($key && ($existing = PartnerProfile::where('idempotency_key', $key)->first())) {
                return $this->accepted($existing->reference, $existing->status, 200);
            }
            throw $e;
        }

        AuditLog::record('partner_profile.created', null, ['reference' => $profile->reference], $profile);

        AdminNotification::create([
            'title' => 'New FBO & Hotel partner profile ('.$profile->reference.')',
            'message' => $profile->property_name.' ('.$profile->property_type.') registered by '.trim($profile->first_name.' '.$profile->last_name).'.',
            'type' => 'partner_profile',
            'is_read' => false,
        ]);

        return $this->accepted($profile->reference, $profile->status, 201);
    }

    // ---------------------------------------------------------------------------------------------

    /** A website security request also lands in Admin → Security leads (linked by ride request). Never fails the booking. */
    private function createSecurityLead(RideRequest $ride, array $d): void
    {
        if ($ride->request_type !== 'general' || ($d['service'] ?? null) !== 'security') {
            return;
        }
        try {
            $name = trim($ride->first_name.' '.$ride->last_name);
            DB::table('security_leads')->insertOrIgnore([
                'client_name' => $name, 'contact_name' => $name, 'phone' => $ride->phone, 'email' => $ride->email,
                'status' => 'new', 'source' => 'website', 'ride_request_id' => $ride->getKey(),
                'coverage_type' => 'Website request', 'starts_at' => $d['date'] ?? null,
                'hours_per_day' => $d['hours'] ?? 8, 'protecting' => $d['pickup_address'] ?? null,
                'instructions' => trim('Booking '.$ride->reference.'. Tier T'.($d['tier'] ?? '?').', guards: '.($d['guards'] ?? 0).'. '.($d['special_requests'] ?? '')),
                'created_at' => now(), 'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    private function accepted(string $reference, string $status, int $http): JsonResponse
    {
        return ApiResponse::data([
            'reference' => $reference,
            'status' => $status,
            'message' => 'Request received. Dispatch will confirm the details and final price.',
        ], $http);
    }

    private function idempotencyKey(Request $request): ?string
    {
        $key = $request->header('Idempotency-Key');

        return is_string($key) && $key !== '' && strlen($key) <= 100 && preg_match('/^[A-Za-z0-9._-]+$/', $key) ? $key : null;
    }

    /** The requested class + size must be an active car on Fleet & availability. */
    private function assertVehicleInCatalog(array $data): void
    {
        $pairs = [];
        if (! empty($data['vehicle_class']) && ! empty($data['vehicle_size'])) {
            $pairs['vehicle_size'] = [$data['vehicle_class'], $data['vehicle_size']];
        }
        if (isset($data['vehicle']) && preg_match('/^([^|]+)\|([^|]+)$/', $data['vehicle'], $m)) {
            $pairs['vehicle'] = [$m[1], $m[2]];
        }

        foreach ($pairs as $field => [$class, $size]) {
            if (! OperationalFleet::offered($class, $size)) {
                throw ValidationException::withMessages([$field => ['This vehicle is not currently offered.']]);
            }
        }
    }

    /** Reject a class and size when every matching Site Vehicles car is out of service or blocked. */
    private function assertVehicleAvailable(array $data): void
    {
        $class = $data['vehicle_class'] ?? null;
        $size = $data['vehicle_size'] ?? null;
        if ((! $class || ! $size) && isset($data['vehicle']) && preg_match('/^([^|]+)\|([^|]+)$/', $data['vehicle'], $m)) {
            [$class, $size] = [$m[1], $m[2]];
        }
        $message = FleetAvailability::unavailableMessage(
            is_string($class) ? $class : null,
            is_string($size) ? $size : null,
            $data['date'] ?? null,
            $data['time'] ?? null,
            isset($data['hours']) ? (int) $data['hours'] : null,
        );
        if ($message) {
            throw ValidationException::withMessages(['vehicle_size' => [$message]]);
        }
    }

    private function reference(string $prefix, callable $exists): string
    {
        $alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alike characters
        do {
            $suffix = '';
            for ($i = 0; $i < 6; $i++) {
                $suffix .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $reference = $prefix.'-'.$suffix;
        } while ($exists($reference));

        return $reference;
    }

    /** Maps validated form data onto the legacy ride_requests columns dispatch already reads. */
    private function columns(string $type, array $d): array
    {
        $vehicle = fn (?string $c, ?string $s) => $c && $s ? "$c|$s" : null;

        $base = match ($type) {
            'general' => [
                'service_type' => $d['service'],
                'driver_tier' => (string) $d['tier'],
                'ride_date' => $d['date'], 'ride_time' => $d['time'],
                'pickup_location' => $d['pickup_address'], 'dropoff_location' => $d['dropoff_address'] ?? null,
                'vehicle' => $vehicle($d['vehicle_class'] ?? null, $d['vehicle_size'] ?? null) ?? ($d['client_vehicle'] ?? null),
                'security_addon' => (string) ($d['guards'] ?? 0),
            ],
            'point_to_point' => [
                'service_type' => 'p2p', 'driver_tier' => (string) $d['tier'],
                'ride_date' => $d['date'], 'ride_time' => $d['time'],
                'pickup_location' => $d['pickup_address'], 'dropoff_location' => $d['dropoff_address'],
                'vehicle' => $vehicle($d['vehicle_class'], $d['vehicle_size']),
            ],
            'airport' => [
                'service_type' => 'airport', 'driver_tier' => (string) $d['tier'],
                'ride_date' => $d['date'], 'ride_time' => $d['time'],
                'pickup_location' => $d['direction'] === 'from' ? $d['airport'] : $d['address'],
                'dropoff_location' => $d['direction'] === 'from' ? $d['address'] : $d['airport'],
                'vehicle' => $vehicle($d['vehicle_class'], $d['vehicle_size']),
            ],
            'client_car' => [
                'service_type' => 'client-car', 'driver_tier' => (string) $d['tier'],
                'ride_date' => $d['date'], 'ride_time' => $d['time'],
                'pickup_location' => $d['pickup_address'], 'dropoff_location' => $d['destination'],
                'vehicle' => trim(($d['vehicle_make'] ?? '').' '.($d['vehicle_model'] ?? '').' '.($d['vehicle_year'] ?? '')) ?: null,
            ],
            'concierge' => [
                'service_type' => 'concierge', 'driver_tier' => '1',
                'ride_date' => $d['date'] ?? null,
                'pickup_location' => $d['area'] ?? null,
            ],
            'assistant_week' => [
                'service_type' => 'assistant-week', 'driver_tier' => (string) $d['tier'],
                'ride_date' => $d['rides'][0]['date'], 'ride_time' => $d['rides'][0]['time'] ?? null,
                'pickup_location' => $d['rides'][0]['from'] ?? null, 'dropoff_location' => $d['rides'][0]['to'] ?? null,
                'vehicle' => $d['vehicle'],
            ],
            'fbo_hotel' => [
                'service_type' => 'fbo-hotel', 'driver_tier' => (string) $d['tier'],
                'ride_date' => $d['rides'][0]['date'], 'ride_time' => $d['rides'][0]['time'] ?? null,
                'pickup_location' => $d['rides'][0]['from'] ?? null, 'dropoff_location' => $d['rides'][0]['to'] ?? null,
                'vehicle' => $d['vehicle'],
            ],
        };

        if (isset($d['pickup_lat']) && isset($d['pickup_lng'])) {
            $base['pickup_lat'] = $d['pickup_lat'];
            $base['pickup_lng'] = $d['pickup_lng'];
        }
        if (isset($d['dropoff_lat']) && isset($d['dropoff_lng'])) {
            $base['dropoff_lat'] = $d['dropoff_lat'];
            $base['dropoff_lng'] = $d['dropoff_lng'];
        }

        return $base;
    }

    /** Links partner profile, computes server-side quote (including $24.95 FBO/hotel fee), and calculates commissions. */
    private function fboHotelColumns(array $d): array
    {
        $partner = null;
        if (! empty($d['partner_reference'])) {
            $partner = PartnerProfile::where('reference', $d['partner_reference'])->first();
        }
        if (! $partner && ! empty($d['email'])) {
            $partner = PartnerProfile::where('email', $d['email'])
                ->orWhereHas('teamMembers', fn ($q) => $q->where('email', $d['email']))
                ->first();
        }

        $member = null;
        if ($partner && ! empty($d['email'])) {
            $member = $partner->teamMembers()->where('email', $d['email'])->first();
        }

        [$class, $size] = explode('|', $d['vehicle']);
        $subtotalCents = 0;
        $serviceChargeCents = 2495; // $24.95 FBO & hotel guest service charge once per booking

        try {
            $quoter = app(QuoteService::class);
            foreach ($d['rides'] as $index => $ride) {
                $service = match ($ride['type']) {
                    'hourly' => 'hourly',
                    'p2p' => 'p2p',
                    default => 'airport',
                };
                $q = $quoter->quote([
                    'service' => $service,
                    'tier' => (int) $d['tier'],
                    'vehicle_class' => $class,
                    'vehicle_size' => $size,
                    'hours' => $service === 'hourly' ? max(4, (int) ($ride['hours'] ?? 4)) : null,
                    'passengers' => (int) $d['passengers'],
                    'bags' => (int) ($d['bags'] ?? 0),
                    'is_fbo_hotel' => $index === 0,
                ]);
                $subtotalCents += (int) ($q['subtotal_cents'] ?? 0);
            }
        } catch (QuoteException|\Throwable) {
            // If a rate card row is unpublished, dispatch confirms price; service charge remains $24.95.
        }

        $commissions = PartnerCommissionCalculator::calculate($partner, $subtotalCents);

        return [
            'partner_profile_id' => $partner?->getKey(),
            'partner_team_member_id' => $member?->getKey(),
            'is_fbo_hotel' => true,
            'guest_name' => $d['guest_name'],
            'guest_phone' => $d['guest_phone'] ?? null,
            'tail_number' => $d['tail_number'] ?? null,
            'flight_number' => $d['flight_number'] ?? null,
            'room_or_ref' => $d['room_or_ref'] ?? null,
            'payer_type' => $d['billing'] === 'house' ? 'house_account' : 'guest_card',
            'estimated_subtotal_cents' => $subtotalCents > 0 ? $subtotalCents : null,
            'service_charge_cents' => $serviceChargeCents,
            'hotel_commission_cents' => $commissions['hotel_commission_cents'],
            'driver_commission_cents' => $commissions['driver_commission_cents'],
            'commission_status' => 'pending',
        ];
    }

    private function rules(string $type, mixed $service = null): array
    {
        // Standalone security books from the Security staffing tiers; everything else from chauffeur tiers.
        // Tiers marked "Call to book" in Website Tiers cannot be booked online.
        $tierKind = $type === 'general' && $service === 'security' ? 'security' : 'driver';
        $short = ['nullable', 'string', 'max:150'];
        $date = ['required', 'date_format:Y-m-d', 'after_or_equal:today'];
        $time = ['required', 'date_format:H:i'];
        // The Admin website catalog (Website Tiers / Website Fleet) is the source of truth for what can be booked.
        $tier = ['required', 'integer', Rule::in(SiteTier::where('kind', $tierKind)->where('is_active', true)->where('call_only', false)->pluck('tier')->all())];
        $cls = ['required', Rule::in(RateCatalog::classKeys())];
        $size = ['required', Rule::in(RateCatalog::sizeKeys())];
        $stops = ['nullable', 'array', 'max:5'];

        $contact = [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150'],
            'phone' => ['required', 'string', 'max:50'],
            'terms_accepted' => ['accepted'],
            'special_requests' => ['nullable', 'string', 'max:1000'],
        ];

        $rules = match ($type) {
            'general' => [
                'service' => ['required', Rule::in(['hourly', 'airport', 'p2p', 'client', 'security'])],
                'pickup_address' => ['required', 'string', 'max:255'],
                'dropoff_address' => ['nullable', 'string', 'max:255'],
                'date' => $date, 'time' => $time,
                'passengers' => ['required', 'integer', 'between:1,60'], 'bags' => ['nullable', 'integer', 'between:0,60'],
                'stops' => $stops, 'stops.*' => ['nullable', 'string', 'max:255'],
                'hours' => ['nullable', 'integer', 'between:3,24'],
                'airline_flight' => $short, 'terminal' => $short,
                'tier' => $tier,
                'vehicle_class' => ['nullable', 'required_if:service,hourly,airport,p2p', Rule::in(RateCatalog::classKeys())],
                'vehicle_size' => ['nullable', 'required_if:service,hourly,airport,p2p', Rule::in(RateCatalog::sizeKeys())],
                'client_vehicle' => ['nullable', 'required_if:service,client', 'string', 'max:150'],
                'guards' => ['nullable', 'integer', 'between:0,10'],
            ],
            'point_to_point' => [
                'way' => ['required', Rule::in(['one', 'round'])],
                'pickup_address' => ['required', 'string', 'max:255'], 'dropoff_address' => ['required', 'string', 'max:255'],
                'stops' => $stops, 'stops.*' => ['nullable', 'string', 'max:255'],
                'date' => $date, 'time' => $time, 'return_time' => ['nullable', 'required_if:way,round', 'date_format:H:i'],
                'passengers' => ['required', 'integer', 'between:1,60'], 'bags' => ['nullable', 'integer', 'between:0,60'],
                'tier' => $tier, 'vehicle_class' => $cls, 'vehicle_size' => $size,
            ],
            'airport' => [
                'direction' => ['required', Rule::in(['from', 'to'])],
                'airport' => ['required', Rule::in(ServiceAreas::codes())],
                'airline' => $short, 'flight_number' => ['required', 'string', 'max:20'], 'terminal' => $short,
                'date' => $date, 'time' => $time, 'address' => ['required', 'string', 'max:255'],
                'passengers' => ['required', 'integer', 'between:1,60'],
                'checked_bags' => ['nullable', 'integer', 'between:0,60'], 'carry_ons' => ['nullable', 'integer', 'between:0,60'],
                'meet' => ['required', Rule::in(['curb', 'sign'])],
                'tier' => $tier, 'vehicle_class' => $cls, 'vehicle_size' => $size,
                'return_trip' => ['nullable', 'boolean'], 'sign_name' => $short,
            ],
            'client_car' => [
                'pickup_address' => ['required', 'string', 'max:255'], 'destination' => ['required', 'string', 'max:255'],
                'date' => $date, 'time' => $time,
                'hours' => ['required', 'integer', 'between:3,24'],
                'frequency' => $short,
                'vehicle_make' => ['required', 'string', 'max:60'], 'vehicle_model' => ['required', 'string', 'max:60'],
                'vehicle_year' => ['nullable', 'digits:4'], 'vehicle_color' => ['nullable', 'string', 'max:40'],
                'key_handover' => $short, 'tier' => $tier,
                'vehicle_confirmed' => ['accepted'],
            ],
            'concierge' => [
                'occasion' => ['required', Rule::in(['dinner', 'celebration', 'proposal', 'corporate', 'itinerary', 'other'])],
                'date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:today'],
                'guests' => ['nullable', 'integer', 'between:1,500'], 'area' => $short, 'transport' => $short,
                'itinerary' => ['required', 'string', 'max:4000'],
            ],
            'assistant_week' => [
                'executive_name' => ['required', 'string', 'max:150'], 'executive_mobile' => ['nullable', 'string', 'max:50'],
                'vehicle' => ['required', 'regex:/^[a-z][a-z0-9_]{0,19}\|[a-z][a-z0-9_]{0,19}$/'],
                'passengers' => ['required', 'integer', 'between:1,60'],
                'tier' => $tier, 'preferences' => ['nullable', 'string', 'max:2000'],
                'rides' => ['required', 'array', 'min:1', 'max:12'],
                'rides.*.type' => ['required', Rule::in(['airport_in', 'airport_out', 'p2p', 'hourly'])],
                'rides.*.date' => $date, 'rides.*.time' => ['nullable', 'date_format:H:i'],
                'rides.*.from' => ['nullable', 'string', 'max:255'], 'rides.*.to' => ['nullable', 'string', 'max:255'],
                'rides.*.hours' => ['nullable', 'integer', 'between:4,24'],
                'repeat' => $short,
                'notify' => ['required', Rule::in(['me', 'exec', 'both'])],
                'billing' => ['required', Rule::in(['card', 'invoice'])],
                'company' => $short,
            ],
            'fbo_hotel' => [
                'partner_reference' => ['nullable', 'string', 'max:24'],
                'guest_name' => ['required', 'string', 'max:150'],
                'guest_phone' => ['nullable', 'string', 'max:50'],
                'vehicle' => ['required', 'regex:/^[a-z][a-z0-9_]{0,19}\|[a-z][a-z0-9_]{0,19}$/'],
                'passengers' => ['required', 'integer', 'between:1,60'],
                'bags' => ['nullable', 'integer', 'between:0,60'],
                'tier' => $tier,
                'standards_notes' => ['nullable', 'string', 'max:2000'],
                'room_or_ref' => ['nullable', 'string', 'max:120'],
                'tail_number' => ['nullable', 'string', 'max:60'],
                'flight_number' => ['nullable', 'string', 'max:60'],
                'rides' => ['required', 'array', 'min:1', 'max:12'],
                'rides.*.type' => ['required', Rule::in(['fbo_in', 'fbo_out', 'airport_in', 'airport_out', 'p2p', 'hourly'])],
                'rides.*.date' => $date,
                'rides.*.time' => ['nullable', 'date_format:H:i'],
                'rides.*.from' => ['nullable', 'string', 'max:255'],
                'rides.*.to' => ['nullable', 'string', 'max:255'],
                'rides.*.hours' => ['nullable', 'integer', 'between:4,24'],
                'notify' => ['required', Rule::in(['me', 'exec', 'both'])],
                'billing' => ['required', Rule::in(['house', 'guest'])],
                'property_name' => $short,
            ],
        };

        if ($type === 'concierge') {
            // Concierge keeps the design's lighter contact form: phone required, email optional.
            $contact['email'] = ['nullable', 'email', 'max:150'];
        }

        $geo = [
            'pickup_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'pickup_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'dropoff_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'dropoff_lng' => ['nullable', 'numeric', 'between:-180,180'],
        ];

        return $contact + $rules + $geo;
    }
}
