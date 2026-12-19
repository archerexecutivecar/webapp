<?php

namespace App\Support;

use App\Models\PartnerProfile;

/**
 * Authoritative server-side commission calculator for FBO & Hotel Concierge rides.
 * Uses admin-configured rates on PartnerProfile (defaults to 0 until Admin configures approved rates).
 */
class PartnerCommissionCalculator
{
    /**
     * @return array{hotel_commission_cents: int, driver_commission_cents: int}
     */
    public static function calculate(?PartnerProfile $partner, int $subtotalCents): array
    {
        if (! $partner || $subtotalCents <= 0) {
            return [
                'hotel_commission_cents' => 0,
                'driver_commission_cents' => 0,
            ];
        }

        $hotelFromBp = (int) round(($subtotalCents * max(0, (int) $partner->hotel_commission_bp)) / 10000);
        $driverFromBp = (int) round(($subtotalCents * max(0, (int) $partner->driver_commission_bp)) / 10000);

        return [
            'hotel_commission_cents' => $hotelFromBp + max(0, (int) $partner->hotel_commission_flat_cents),
            'driver_commission_cents' => $driverFromBp + max(0, (int) $partner->driver_commission_flat_cents),
        ];
    }
}
