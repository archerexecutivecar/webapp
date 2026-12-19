<?php

namespace App\Support;

use Illuminate\Validation\Rule;

/**
 * Shared validation for FBO & Hotel Partner Profiles between public signup
 * (POST /v1/partner-profiles) and returning partner edits (PUT /v1/customer/partner-profiles/{reference}).
 */
class PartnerProfileRules
{
    public const SECTIONS = ['standards', 'billing', 'people'];

    public const PROPERTY_TYPES = [
        'Private FBO',
        'Hotel or resort',
        'Private club or residence',
        'Other',
    ];

    public static function propertyFields(bool $required = true): array
    {
        $req = $required ? ['required', 'string', 'max:150'] : ['sometimes', 'required', 'string', 'max:150'];
        $reqAddr = $required ? ['required', 'string', 'max:255'] : ['sometimes', 'required', 'string', 'max:255'];
        $reqPhone = $required ? ['required', 'string', 'max:50'] : ['sometimes', 'required', 'string', 'max:50'];
        $short = ['nullable', 'string', 'max:150'];

        return [
            'property_type' => $required
                ? ['required', 'string', Rule::in(self::PROPERTY_TYPES)]
                : ['sometimes', 'required', 'string', Rule::in(self::PROPERTY_TYPES)],
            'property_name' => $req,
            'brand' => $short,
            'address' => $reqAddr,
            'city' => $req,
            'phone' => $reqPhone,
            'desk_email' => ['nullable', 'email', 'max:150'],
            'desk_hours' => $short,
            'airports' => $short,
            'staging_notes' => ['nullable', 'string', 'max:2000'],
            'role' => ['nullable', 'string', 'max:100'],
            'preferred_contact' => ['nullable', 'string', Rule::in(['Text', 'Call', 'Email'])],
        ];
    }

    public static function sections(): array
    {
        $short = ['nullable', 'string', 'max:150'];
        $long = ['nullable', 'string', 'max:2000'];

        return [
            'standards' => ['nullable', 'array'],
            'standards.sign' => $short,
            'standards.bags' => $short,
            'standards.vehicle' => $short,
            'standards.tier' => $short,
            'standards.amenities' => $long,
            'standards.ramp' => $long,
            'standards.vip' => $long,

            'people' => ['nullable', 'array', 'max:20'],
            'people.*.name' => ['required', 'string', 'max:150'],
            'people.*.role' => $short,
            'people.*.mobile' => ['nullable', 'string', 'max:50'],
            'people.*.email' => ['nullable', 'email', 'max:150'],
            'people.*.notify' => $short,
            'people.*.shift' => $short,

            'billing' => ['nullable', 'array'],
            'billing.payer' => $short,
            'billing.method' => $short,
            'billing.contact' => $short,
            'billing.email' => ['nullable', 'email', 'max:150'],
            'billing.phone' => ['nullable', 'string', 'max:50'],
            'billing.address' => ['nullable', 'string', 'max:255'],
            'billing.po' => $short,
            'billing.receipts' => ['nullable', 'string', 'max:500'],
        ];
    }
}
