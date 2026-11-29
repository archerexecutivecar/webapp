<?php

namespace App\Support;

use App\Models\CareerApplication;
use App\Models\CareerJob;
use App\Models\EmailTemplate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class CareerMailer
{
    /**
     * Send instant confirmation email to applicant upon submitting credentials.
     */
    public static function sendApplicationConfirmation(CareerApplication $application, CareerJob $job): void
    {
        if (empty($application->email)) {
            return;
        }

        try {
            $name = $application->full_name ?: 'Applicant';
            $code = $application->reference_code;
            $siteUrl = rtrim((string) config('services.app_urls.site', 'https://archerexecutivecar.com'), '/');
            $trackUrl = "{$siteUrl}/careers?track={$code}";

            $tierInfo = $application->selected_tier ? "\n  Selected Tier: {$application->selected_tier}" : '';

            $tpl = EmailTemplate::render('career_application_confirmation', [
                'applicant_name' => $name,
                'job_title' => $job->title,
                'department' => $job->department,
                'location' => $job->location,
                'selected_tier' => (string) ($application->selected_tier ?? ''),
                'tier_line' => $tierInfo,
                'reference_code' => $code,
                'track_url' => $trackUrl,
                'dispatch_email' => 'dispatch@archerexecutivecar.com',
            ]);
            if (! $tpl['is_active']) {
                return;
            }

            Mail::raw($tpl['body'], function ($m) use ($application, $tpl) {
                $m->to($application->email, $application->full_name)
                    ->subject($tpl['subject']);
            });
        } catch (\Throwable $e) {
            Log::warning('Failed sending application confirmation email: ' . $e->getMessage(), [
                'application_id' => $application->id,
            ]);
        }
    }
}
