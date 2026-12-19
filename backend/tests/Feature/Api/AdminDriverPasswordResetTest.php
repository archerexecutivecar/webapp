<?php

namespace Tests\Feature\Api;

use App\Models\ApiToken;
use App\Models\AuditLog;
use App\Models\Driver;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\Support\CreatesStaff;
use Tests\TestCase;

class AdminDriverPasswordResetTest extends TestCase
{
    use CreatesStaff, RefreshDatabase;

    public function test_admin_can_reset_driver_password_and_revokes_active_tokens(): void
    {
        [, $h] = $this->actingAsRole('super_admin');

        $driverUser = User::create([
            'name' => 'Marcus Vance',
            'email' => 'marcus@example.com',
            'password' => Hash::make('OldPassword123'),
            'status' => 'active',
        ]);
        $driverRole = Role::firstOrCreate(['key' => 'driver'], ['name' => 'Driver / Chauffeur']);
        $driverUser->roles()->syncWithoutDetaching([$driverRole->id]);
        [$oldToken] = ApiToken::issueFor($driverUser);

        $driver = Driver::create([
            'user_id' => $driverUser->id,
            'name' => 'Marcus Vance',
            'email' => 'marcus@example.com',
            'is_active' => true,
        ]);

        $res = $this->postJson("/api/v1/admin/drivers/{$driver->id}/reset-password", [
            'password' => 'NewDriverPass99!',
        ], $h);

        $res->assertOk();
        $res->assertJsonPath('data.user_id', $driverUser->id);

        $this->assertSame(0, ApiToken::where('user_id', $driverUser->id)->count());

        // Old token is rejected
        $this->getJson('/api/v1/auth/me', ['Authorization' => "Bearer {$oldToken}"])->assertUnauthorized();

        // Driver can log in with the new password
        $this->postJson('/api/v1/auth/login', [
            'email' => 'marcus@example.com',
            'password' => 'NewDriverPass99!',
        ])->assertOk();

        $this->assertTrue(
            AuditLog::where('event', 'driver.password_reset')
                ->where('metadata->driver_id', $driver->id)
                ->exists()
        );
    }

    public function test_reset_password_creates_driver_user_when_missing(): void
    {
        [, $h] = $this->actingAsRole('super_admin');

        $driver = Driver::create([
            'name' => 'Elena Rostova',
            'email' => 'elena@example.com',
            'is_active' => true,
        ]);

        $res = $this->postJson("/api/v1/admin/drivers/{$driver->id}/reset-password", [
            'password' => 'DriverPortal2026!',
        ], $h);

        $res->assertOk();
        $driver->refresh();
        $this->assertNotNull($driver->user_id);
        $this->assertTrue(in_array('driver', $driver->user->roleKeys(), true));

        $this->postJson('/api/v1/auth/login', [
            'email' => 'elena@example.com',
            'password' => 'DriverPortal2026!',
        ])->assertOk();
    }

    public function test_reset_password_validates_minimum_length_and_permissions(): void
    {
        [, $adminHeaders] = $this->actingAsRole('super_admin');
        [, $driverHeaders] = $this->actingAsRole('driver');

        $driver = Driver::create([
            'name' => 'Paul Malesky',
            'email' => 'paul@example.com',
            'is_active' => true,
        ]);

        $this->postJson("/api/v1/admin/drivers/{$driver->id}/reset-password", [
            'password' => 'short',
        ], $adminHeaders)->assertStatus(422);

        $this->postJson("/api/v1/admin/drivers/{$driver->id}/reset-password", [
            'password' => 'ValidPass123!',
        ], $driverHeaders)->assertForbidden();
    }
}
