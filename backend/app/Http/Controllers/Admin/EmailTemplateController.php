<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\EmailTemplate;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmailTemplateController extends Controller
{
    public function index(): JsonResponse
    {
        $defaults = EmailTemplate::defaults();
        foreach ($defaults as $key => $tpl) {
            EmailTemplate::firstOrCreate(['key' => $key], $tpl);
        }

        $templates = EmailTemplate::orderBy('id')->get();

        return ApiResponse::data([
            'templates' => $templates,
        ]);
    }

    public function update(Request $request, string $key): JsonResponse
    {
        $defaults = EmailTemplate::defaults();
        if (! isset($defaults[$key])) {
            return ApiResponse::error('template_not_found', 'Email template not found.', 404);
        }

        $validated = $request->validate([
            'subject' => 'required|string|max:255',
            'body' => 'required|string|max:15000',
            'is_active' => 'sometimes|boolean',
        ]);

        $template = EmailTemplate::firstOrCreate(['key' => $key], $defaults[$key]);
        $template->update($validated);

        AuditLog::record(
            'email_template.updated',
            $request->user()?->id,
            [
                'key' => $key,
                'subject' => $template->subject,
                'is_active' => $template->is_active,
            ],
            $template
        );

        return ApiResponse::data([
            'message' => 'Email template saved.',
            'template' => $template->fresh(),
        ]);
    }

    public function reset(Request $request, string $key): JsonResponse
    {
        $defaults = EmailTemplate::defaults();
        if (! isset($defaults[$key])) {
            return ApiResponse::error('template_not_found', 'Email template not found.', 404);
        }

        $template = EmailTemplate::firstOrCreate(['key' => $key], $defaults[$key]);
        $template->update([
            'subject' => $defaults[$key]['subject'],
            'body' => $defaults[$key]['body'],
            'is_active' => $defaults[$key]['is_active'],
        ]);

        AuditLog::record(
            'email_template.reset',
            $request->user()?->id,
            ['key' => $key],
            $template
        );

        return ApiResponse::data([
            'message' => 'Email template reset to default.',
            'template' => $template->fresh(),
        ]);
    }
}
