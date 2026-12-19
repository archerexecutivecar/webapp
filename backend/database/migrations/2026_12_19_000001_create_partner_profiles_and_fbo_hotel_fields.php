<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('partner_profiles', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('reference', 24)->unique();
            $table->string('property_type', 60);
            $table->string('property_name', 150);
            $table->string('brand', 150)->nullable();
            $table->string('address', 255);
            $table->string('city', 150);
            $table->string('phone', 50);
            $table->string('desk_email', 150)->nullable();
            $table->string('desk_hours', 150)->nullable();
            $table->string('airports', 150)->nullable();
            $table->text('staging_notes')->nullable();

            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->string('role', 100)->nullable();
            $table->string('mobile', 50);
            $table->string('email', 150)->index();
            $table->string('preferred_contact', 30)->default('Text');

            $table->json('data')->nullable();

            $table->boolean('house_account_approved')->default(false);
            $table->integer('hotel_commission_bp')->default(0);
            $table->integer('hotel_commission_flat_cents')->default(0);
            $table->integer('driver_commission_bp')->default(0);
            $table->integer('driver_commission_flat_cents')->default(0);

            $table->string('status', 30)->default('active');
            $table->timestamp('terms_accepted_at')->nullable();
            $table->string('idempotency_key', 120)->nullable()->unique();
            $table->timestamps();
        });

        Schema::create('partner_team_members', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('partner_profile_id');
            $table->uuid('user_id')->nullable();
            $table->string('name', 150);
            $table->string('role', 100)->nullable();
            $table->string('mobile', 50)->nullable();
            $table->string('email', 150)->nullable()->index();
            $table->string('notify', 50)->default('Rides they book');
            $table->string('shift', 30)->default('Day');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->foreign('partner_profile_id')->references('id')->on('partner_profiles')->cascadeOnDelete();
        });

        Schema::table('ride_requests', function (Blueprint $table): void {
            $table->uuid('partner_profile_id')->nullable()->after('customer_id')->index();
            $table->uuid('partner_team_member_id')->nullable()->after('partner_profile_id');
            $table->boolean('is_fbo_hotel')->default(false)->after('partner_team_member_id');
            $table->string('guest_name', 150)->nullable()->after('is_fbo_hotel');
            $table->string('guest_phone', 50)->nullable()->after('guest_name');
            $table->string('tail_number', 60)->nullable()->after('guest_phone');
            $table->string('flight_number', 60)->nullable()->after('tail_number');
            $table->string('room_or_ref', 120)->nullable()->after('flight_number');
            $table->string('payer_type', 30)->nullable()->after('room_or_ref');
            $table->integer('estimated_subtotal_cents')->nullable()->after('payer_type');
            $table->integer('service_charge_cents')->default(0)->after('estimated_subtotal_cents');
            $table->integer('hotel_commission_cents')->default(0)->after('service_charge_cents');
            $table->integer('driver_commission_cents')->default(0)->after('hotel_commission_cents');
            $table->string('commission_status', 30)->default('pending')->after('driver_commission_cents');
        });
    }

    public function down(): void
    {
        Schema::table('ride_requests', function (Blueprint $table): void {
            $table->dropColumn([
                'partner_profile_id',
                'partner_team_member_id',
                'is_fbo_hotel',
                'guest_name',
                'guest_phone',
                'tail_number',
                'flight_number',
                'room_or_ref',
                'payer_type',
                'estimated_subtotal_cents',
                'service_charge_cents',
                'hotel_commission_cents',
                'driver_commission_cents',
                'commission_status',
            ]);
        });

        Schema::dropIfExists('partner_team_members');
        Schema::dropIfExists('partner_profiles');
    }
};
