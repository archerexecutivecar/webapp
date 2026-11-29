<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class EmailTemplate extends Model
{
    protected $fillable = [
        'key',
        'name',
        'category',
        'description',
        'subject',
        'body',
        'placeholders',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'placeholders' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Canonical default templates for all outgoing system emails.
     */
    public static function defaults(): array
    {
        return [
            'customer_welcome' => [
                'key' => 'customer_welcome',
                'name' => 'Customer Welcome Email',
                'category' => 'customer',
                'description' => 'Sent when a new customer account is created or registered.',
                'subject' => 'Welcome to Archer Executive Transportation',
                'body' => "Hello {{customer_name}},\n\n"
                    . "Welcome to Archer Executive Transportation. Your customer account is now active.\n\n"
                    . "With your Archer account, you can access our private client portal anytime to:\n"
                    . "  • View upcoming reservations and itinerary details\n"
                    . "  • Track your assigned chauffeur and vehicle live\n"
                    . "  • Access past ride history and receipts\n\n"
                    . "Sign in to your portal here:\n"
                    . "{{login_url}}\n\n"
                    . "Our dispatch team is available 24/7 if you need any assistance: {{dispatch_phone}} or {{dispatch_email}}.\n\n"
                    . "Thank you for choosing Archer Executive Transportation.\n\n"
                    . "Warm regards,\n"
                    . "The Archer Executive Team",
                'placeholders' => ['customer_name', 'login_url', 'dispatch_phone', 'dispatch_email'],
                'is_active' => true,
            ],
            'booking_confirmation' => [
                'key' => 'booking_confirmation',
                'name' => 'Ride Booking Confirmation',
                'category' => 'rides',
                'description' => 'Sent to the client immediately after a reservation is submitted.',
                'subject' => 'Booking Confirmed: {{reference}} - Archer Executive Transportation',
                'body' => "Hello {{customer_name}},\n\n"
                    . "Thank you for booking with Archer Executive Transportation. Your reservation has been registered with dispatch.\n\n"
                    . "Reservation Details:\n"
                    . "  • Confirmation Reference: {{reference}}\n"
                    . "  • Service: {{service}}\n"
                    . "  • Date & Time: {{date_time}}\n"
                    . "  • Pickup Location: {{pickup}}\n"
                    . "  • Destination: {{dropoff}}\n"
                    . "  • Vehicle: {{vehicle}}\n\n"
                    . "Manage & Track Your Ride:\n"
                    . "You can view your itinerary, chauffeur assignment, and live status at:\n"
                    . "{{portal_url}}\n\n"
                    . "Need to adjust your reservation? Our dispatch desk is at your service 24/7 at {{dispatch_phone}} or {{dispatch_email}}.\n\n"
                    . "Best regards,\n"
                    . "Archer Executive Transportation Dispatch",
                'placeholders' => ['customer_name', 'reference', 'service', 'date_time', 'pickup', 'dropoff', 'vehicle', 'portal_url', 'dispatch_phone', 'dispatch_email'],
                'is_active' => true,
            ],
            'ride_status_changed' => [
                'key' => 'ride_status_changed',
                'name' => 'Ride Status Update',
                'category' => 'rides',
                'description' => 'Sent when a ride moves to dispatched, in progress, completed, or cancelled.',
                'subject' => 'Ride Update ({{reference}}): {{status_label}} - Archer Executive',
                'body' => "Hello {{customer_name}},\n\n"
                    . "Your Archer Executive reservation ({{reference}}) has an update.\n\n"
                    . "Current Status: {{status_label}}\n"
                    . "{{cancellation_line}}"
                    . "Date & Time: {{date_time}}\n"
                    . "Pickup: {{pickup}}\n"
                    . "Destination: {{dropoff}}\n"
                    . "{{driver_block}}\n"
                    . "View live tracking and updates in your Archer portal:\n"
                    . "{{portal_url}}\n\n"
                    . "If you need immediate assistance, call dispatch at {{dispatch_phone}}.\n\n"
                    . "Best regards,\n"
                    . "Archer Executive Transportation",
                'placeholders' => ['customer_name', 'reference', 'status_label', 'old_status', 'new_status', 'cancellation_reason', 'cancellation_line', 'date_time', 'pickup', 'dropoff', 'driver_name', 'driver_block', 'portal_url', 'dispatch_phone'],
                'is_active' => true,
            ],
            'career_application_confirmation' => [
                'key' => 'career_application_confirmation',
                'name' => 'Career Application Confirmation',
                'category' => 'careers',
                'description' => 'Sent to applicants when they submit a career application.',
                'subject' => 'Application Received: {{job_title}} [Ref: {{reference_code}}]',
                'body' => "Dear {{applicant_name}},\n\n"
                    . "Thank you for applying to Archer Executive Services.\n\n"
                    . "We have received your application for:\n"
                    . "  Position: {{job_title}}\n"
                    . "  Department: {{department}}\n"
                    . "  Location: {{location}}{{tier_line}}\n"
                    . "  Application Reference Code: {{reference_code}}\n\n"
                    . "You can track your application status anytime at:\n"
                    . "{{track_url}}\n\n"
                    . "Our talent operations team is currently reviewing your documentation, licenses, and background qualifications. If your profile matches our criteria, a recruiter will reach out regarding an interview and road evaluation.\n\n"
                    . "For inquiries, contact us at {{dispatch_email}}.\n\n"
                    . "On time ~ In style ~ Every time.\n\n"
                    . "Warm regards,\n"
                    . "Archer Executive Talent Operations",
                'placeholders' => ['applicant_name', 'job_title', 'department', 'location', 'selected_tier', 'tier_line', 'reference_code', 'track_url', 'dispatch_email'],
                'is_active' => true,
            ],
            'customer_sign_in_code' => [
                'key' => 'customer_sign_in_code',
                'name' => 'Customer Sign-In Code (OTP)',
                'category' => 'auth',
                'description' => 'Sent when a customer requests a one-time 6-digit sign-in code.',
                'subject' => 'Your Archer sign-in code',
                'body' => "Your Archer sign-in code is {{code}}.\n\n"
                    . "It expires in {{ttl_minutes}} minutes. If you didn't ask for it, you can ignore this email.",
                'placeholders' => ['code', 'ttl_minutes', 'email'],
                'is_active' => true,
            ],
            'customer_credentials_reset' => [
                'key' => 'customer_credentials_reset',
                'name' => 'Customer Credentials Reset',
                'category' => 'auth',
                'description' => 'Sent when an admin resets a customer account password and sessions.',
                'subject' => 'Your Archer sign-in has been reset',
                'body' => "Hello {{customer_name}},\n\n"
                    . "Archer has reset your sign-in details at your request. Any previous password has been removed and you have been signed out of all devices.\n\n"
                    . "To sign in, open the Archer customer portal, enter your email address and use the one-time code we email you. You can then set a new password from your account.\n\n"
                    . "If you did not ask for this, please call Archer dispatch.",
                'placeholders' => ['customer_name', 'email', 'dispatch_phone'],
                'is_active' => true,
            ],
        ];
    }

    /**
     * Resolve a template (DB override if present, otherwise default) and substitute {{placeholder}} tokens.
     *
     * @return array{subject: string, body: string, is_active: bool}
     */
    public static function render(string $key, array $vars = []): array
    {
        $defaults = self::defaults();
        $base = $defaults[$key] ?? [
            'subject' => '',
            'body' => '',
            'is_active' => true,
        ];

        $subject = $base['subject'];
        $body = $base['body'];
        $isActive = (bool) ($base['is_active'] ?? true);

        try {
            if (Schema::hasTable('email_templates')) {
                $row = self::where('key', $key)->first();
                if ($row) {
                    $subject = $row->subject;
                    $body = $row->body;
                    $isActive = (bool) $row->is_active;
                }
            }
        } catch (\Throwable) {
            // Fall back to defaults if DB is unavailable
        }

        $replacements = [];
        foreach ($vars as $k => $v) {
            $replacements['{{' . $k . '}}'] = (string) ($v ?? '');
        }

        $renderedSubject = strtr($subject, $replacements);
        $renderedBody = strtr($body, $replacements);
        $renderedBody = (string) preg_replace("/\n{3,}/", "\n\n", trim($renderedBody));

        return [
            'subject' => $renderedSubject,
            'body' => $renderedBody,
            'is_active' => $isActive,
        ];
    }
}
