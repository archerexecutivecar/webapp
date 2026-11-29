<?php

namespace App\Support;

use App\Models\EmailTemplate;
use App\Models\RideRequest;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class CustomerMailer
{
    private static function portalUrl(string $path = ''): string
    {
        $base = rtrim((string) config('services.app_urls.client', 'https://app.archerexecutivecar.com'), '/');

        return $path !== '' ? "{$base}/" . ltrim($path, '/') : $base;
    }

    /**
     * Send welcome email when a new customer account is created.
     */
    public static function sendWelcome(User $user): void
    {
        if (empty($user->email)) {
            return;
        }

        try {
            $name = $user->name ?: 'Valued Customer';
            $loginUrl = self::portalUrl('login');

            $tpl = EmailTemplate::render('customer_welcome', [
                'customer_name' => $name,
                'login_url' => $loginUrl,
                'dispatch_phone' => '(848) 231-9997',
                'dispatch_email' => 'dispatch@archerexecutivecar.com',
            ]);
            if (! $tpl['is_active']) {
                return;
            }

            Mail::raw($tpl['body'], function ($m) use ($user, $tpl) {
                $m->to($user->email, $user->name)->subject($tpl['subject']);
            });
        } catch (\Throwable $e) {
            Log::warning('Failed sending welcome email to customer: ' . $e->getMessage(), ['user_id' => $user->id]);
        }
    }

    /**
     * Send ride booking confirmation email.
     */
    public static function sendBookingConfirmation(RideRequest $ride): void
    {
        if (empty($ride->email)) {
            return;
        }

        try {
            $name = trim($ride->first_name . ' ' . ($ride->last_name ?? '')) ?: 'Valued Customer';
            $portalUrl = self::portalUrl('rides/' . $ride->id);

            $date = $ride->ride_date ?: 'Pending confirmation';
            $time = $ride->ride_time ? " at {$ride->ride_time}" : '';
            $pickup = $ride->pickup_location ?: 'As requested';
            $dropoff = $ride->dropoff_location ?: 'As requested';
            $service = $ride->service_type ? ucfirst(str_replace('_', ' ', $ride->service_type)) : 'Executive Chauffeur';
            $vehicle = $ride->vehicle ?: 'Executive Fleet';

            $bodyVars = [
                'customer_name' => $name,
                'reference' => $ride->reference,
                'service' => $service,
                'date_time' => "{$date}{$time}",
                'pickup' => $pickup,
                'dropoff' => $dropoff,
                'vehicle' => $vehicle,
                'portal_url' => $portalUrl,
                'dispatch_phone' => '(848) 231-9997',
                'dispatch_email' => 'dispatch@archerexecutivecar.com',
            ];

            $tpl = EmailTemplate::render('booking_confirmation', $bodyVars);
            if (! $tpl['is_active']) {
                return;
            }

            Mail::raw($tpl['body'], function ($m) use ($ride, $name, $tpl) {
                $m->to($ride->email, $name)->subject($tpl['subject']);
            });
        } catch (\Throwable $e) {
            Log::warning('Failed sending booking confirmation email: ' . $e->getMessage(), ['ride_id' => $ride->id]);
        }
    }

    /**
     * Send notification when a ride's status changes.
     */
    public static function sendRideStatusChanged(RideRequest $ride, string $oldStatus, string $newStatus): void
    {
        if (empty($ride->email) || $oldStatus === $newStatus) {
            return;
        }

        try {
            $ride->loadMissing('assignedDriver');
            $name = trim($ride->first_name . ' ' . ($ride->last_name ?? '')) ?: 'Valued Customer';
            $statusLabels = [
                'pending' => 'Pending Dispatch',
                'dispatched' => 'Chauffeur Dispatched',
                'in_progress' => 'Ride in Progress',
                'completed' => 'Ride Completed',
                'cancelled' => 'Reservation Cancelled',
            ];
            $label = $statusLabels[$newStatus] ?? ucfirst(str_replace('_', ' ', $newStatus));
            $portalUrl = self::portalUrl('rides/' . $ride->id);

            $driverName = $ride->assignedDriver?->name ?? '';
            $driverBlock = ($driverName !== '' && in_array($newStatus, ['dispatched', 'in_progress'], true))
                ? "\nAssigned Chauffeur:\n  • Name: {$driverName}\n"
                : '';

            $date = $ride->ride_date ?: 'Scheduled date';
            $time = $ride->ride_time ? " at {$ride->ride_time}" : '';
            $pickup = $ride->pickup_location ?: 'As requested';
            $dropoff = $ride->dropoff_location ?: 'As requested';
            $cancelLine = ($newStatus === 'cancelled' && ! empty($ride->cancellation_reason))
                ? "Cancellation Reason: {$ride->cancellation_reason}\n"
                : '';

            $tpl = EmailTemplate::render('ride_status_changed', [
                'customer_name' => $name,
                'reference' => $ride->reference,
                'status_label' => $label,
                'old_status' => $oldStatus,
                'new_status' => $newStatus,
                'cancellation_reason' => (string) ($ride->cancellation_reason ?? ''),
                'cancellation_line' => $cancelLine,
                'date_time' => "{$date}{$time}",
                'pickup' => $pickup,
                'dropoff' => $dropoff,
                'driver_name' => $driverName,
                'driver_block' => $driverBlock,
                'portal_url' => $portalUrl,
                'dispatch_phone' => '(848) 231-9997',
            ]);
            if (! $tpl['is_active']) {
                return;
            }

            Mail::raw($tpl['body'], function ($m) use ($ride, $name, $tpl) {
                $m->to($ride->email, $name)->subject($tpl['subject']);
            });
        } catch (\Throwable $e) {
            Log::warning('Failed sending status change email: ' . $e->getMessage(), ['ride_id' => $ride->id, 'new_status' => $newStatus]);
        }
    }
}
