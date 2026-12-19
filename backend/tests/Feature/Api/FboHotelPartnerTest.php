<?php

namespace Tests\Feature\Api;

use App\Models\AdminNotification;
use App\Models\ApiToken;
use App\Models\PartnerProfile;
use App\Models\RideRequest;
use App\Models\User;
use Database\Seeders\SiteContentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\CreatesStaff;
use Tests\Support\SeedsOperationalFleet;
use Tests\TestCase;

class FboHotelPartnerTest extends TestCase
{
    use CreatesStaff, RefreshDatabase, SeedsOperationalFleet;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRbac();
        $this->seed(SiteContentSeeder::class);
        $this->seedOperationalFleet();
    }

    private function partnerPayload(array $over = []): array
    {
        return $over + [
            'property_type' => 'Hotel or resort',
            'property_name' => 'Bayside Grand Hotel',
            'brand' => 'Independent',
            'address' => '1 Harbor Way',
            'city' => 'Long Branch, NJ 07740',
            'phone' => '(732) 555-0120',
            'desk_email' => 'concierge@baysidegrand.example',
            'desk_hours' => '6am to midnight',
            'airports' => 'MMU, EWR, TEB',
            'staging_notes' => 'Pull under the porte-cochere.',
            'first_name' => 'Jordan',
            'last_name' => 'Ellis',
            'role' => 'Chief Concierge',
            'mobile' => '(732) 555-0121',
            'email' => 'jordan@baysidegrand.example',
            'preferred_contact' => 'Text',
            'people' => [
                [
                    'name' => 'Priya Shah',
                    'role' => 'Concierge',
                    'mobile' => '(732) 555-0122',
                    'email' => 'priya@baysidegrand.example',
                    'notify' => 'Rides they book',
                    'shift' => 'Evening',
                ],
            ],
            'standards' => [
                'sign' => 'Always',
                'bags' => 'Always',
                'vehicle' => 'Cadillac Escalade · 1st Class',
                'tier' => 'Tier 2',
                'amenities' => 'Bottled water, phone chargers',
            ],
            'billing' => [
                'payer' => 'Our house account',
                'method' => 'Monthly invoice',
                'contact' => 'Accounts Payable',
                'email' => 'ap@baysidegrand.example',
                'address' => '1 Harbor Way, Long Branch, NJ 07740',
            ],
            'terms_accepted' => true,
        ];
    }

    public function test_public_can_register_partner_profile_with_idempotency_and_team_members(): void
    {
        $res = $this->withHeader('Idempotency-Key', 'ptr-key-1')
            ->postJson('/api/v1/partner-profiles', $this->partnerPayload())
            ->assertCreated();

        $ref = $res->json('data.reference');
        $this->assertStringStartsWith('PTR-', $ref);

        // Idempotent replay returns 200 with same reference
        $this->withHeader('Idempotency-Key', 'ptr-key-1')
            ->postJson('/api/v1/partner-profiles', $this->partnerPayload())
            ->assertOk()
            ->assertJsonPath('data.reference', $ref);

        $partner = PartnerProfile::where('reference', $ref)->firstOrFail();
        $this->assertSame('Bayside Grand Hotel', $partner->property_name);
        $this->assertFalse($partner->house_account_approved);
        $this->assertSame(1, $partner->teamMembers()->count());
        $this->assertTrue(AdminNotification::where('type', 'partner_profile')->exists());
    }

    public function test_team_member_can_fetch_and_update_partner_profile(): void
    {
        $ref = $this->postJson('/api/v1/partner-profiles', $this->partnerPayload())
            ->assertCreated()
            ->json('data.reference');

        $priya = User::where('email', 'priya@baysidegrand.example')->firstOrFail();
        [$plain] = ApiToken::issueFor($priya);
        $headers = ['Authorization' => 'Bearer '.$plain];

        $this->withHeaders($headers)
            ->getJson('/api/v1/customer/partner-profiles')
            ->assertOk()
            ->assertJsonPath('data.profiles.0.reference', $ref)
            ->assertJsonPath('data.profiles.0.property_name', 'Bayside Grand Hotel');

        $this->withHeaders($headers)
            ->putJson("/api/v1/customer/partner-profiles/{$ref}", [
                'staging_notes' => 'Valet lane 1 reserved for Archer.',
                'standards' => ['sign' => 'Only at airports and FBOs'],
            ])->assertOk()
            ->assertJsonPath('data.profiles.0.staging_notes', 'Valet lane 1 reserved for Archer.')
            ->assertJsonPath('data.profiles.0.data.standards.sign', 'Only at airports and FBOs');
    }

    public function test_fbo_hotel_booking_applies_service_charge_and_admin_configured_commissions(): void
    {
        $ref = $this->postJson('/api/v1/partner-profiles', $this->partnerPayload())
            ->assertCreated()
            ->json('data.reference');

        $partner = PartnerProfile::where('reference', $ref)->firstOrFail();

        // Admin configures house account approval & commission rates (10% hotel = 1000 bp, $15 driver flat = 1500 cents)
        [, $adminHeaders] = $this->actingAsRole('operations_manager');

        $this->withHeaders($adminHeaders)
            ->patchJson("/api/v1/admin/partner-profiles/{$partner->id}", [
                'house_account_approved' => true,
                'hotel_commission_bp' => 1000,
                'driver_commission_flat_cents' => 1500,
            ])->assertOk()
            ->assertJsonPath('data.partner.house_account_approved', true);

        // Book a guest ride linked to the partner
        $bookRes = $this->postJson('/api/v1/booking-requests', [
            'request_type' => 'fbo_hotel',
            'partner_reference' => $ref,
            'guest_name' => 'Mr. and Mrs. Alvarez',
            'guest_phone' => '(732) 555-0199',
            'vehicle' => 'exec|suv',
            'passengers' => 2,
            'bags' => 2,
            'tier' => 1,
            'tail_number' => 'N123AB',
            'room_or_ref' => 'Suite 1204',
            'rides' => [
                [
                    'type' => 'fbo_in',
                    'date' => now()->addDay()->format('Y-m-d'),
                    'time' => '14:30',
                    'from' => 'Signature TEB · N123AB',
                    'to' => '1 Harbor Way, Long Branch, NJ',
                ],
            ],
            'notify' => 'both',
            'billing' => 'house',
            'first_name' => 'Jordan',
            'last_name' => 'Ellis',
            'phone' => '(732) 555-0121',
            'email' => 'jordan@baysidegrand.example',
            'terms_accepted' => true,
        ])->assertCreated();

        $gstRef = $bookRes->json('data.reference');
        $this->assertStringStartsWith('GST-', $gstRef);

        $ride = RideRequest::where('reference', $gstRef)->firstOrFail();
        $this->assertTrue($ride->is_fbo_hotel);
        $this->assertSame($partner->id, $ride->partner_profile_id);
        $this->assertSame(2495, $ride->service_charge_cents);
        $this->assertSame('house_account', $ride->payer_type);
        $this->assertSame(1500, $ride->driver_commission_cents);
        $this->assertGreaterThan(0, $ride->hotel_commission_cents);

        // Admin can view partner summary & update commission status
        $this->withHeaders($adminHeaders)
            ->getJson('/api/v1/admin/partner-profiles')
            ->assertOk()
            ->assertJsonPath('data.partners.0.rides_count', 1);

        $this->withHeaders($adminHeaders)
            ->patchJson("/api/v1/admin/partner-rides/{$ride->id}/commission-status", [
                'commission_status' => 'earned',
            ])->assertOk()
            ->assertJsonPath('data.ride.commission_status', 'earned');
    }
}
