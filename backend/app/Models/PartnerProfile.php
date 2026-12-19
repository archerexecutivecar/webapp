<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PartnerProfile extends Model
{
    use HasUuids;

    protected $fillable = [
        'reference',
        'property_type',
        'property_name',
        'brand',
        'address',
        'city',
        'phone',
        'desk_email',
        'desk_hours',
        'airports',
        'staging_notes',
        'first_name',
        'last_name',
        'role',
        'mobile',
        'email',
        'preferred_contact',
        'data',
        'house_account_approved',
        'hotel_commission_bp',
        'hotel_commission_flat_cents',
        'driver_commission_bp',
        'driver_commission_flat_cents',
        'status',
        'terms_accepted_at',
        'idempotency_key',
    ];

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'house_account_approved' => 'boolean',
            'hotel_commission_bp' => 'integer',
            'hotel_commission_flat_cents' => 'integer',
            'driver_commission_bp' => 'integer',
            'driver_commission_flat_cents' => 'integer',
            'terms_accepted_at' => 'datetime',
        ];
    }

    public function teamMembers(): HasMany
    {
        return $this->hasMany(PartnerTeamMember::class, 'partner_profile_id');
    }

    public function rideRequests(): HasMany
    {
        return $this->hasMany(RideRequest::class, 'partner_profile_id');
    }
}
