<?php

namespace Tests\Feature\Api;

use App\Models\EmailTemplate;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Support\CustomerMailer;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Tests\Support\CreatesStaff;
use Tests\TestCase;

class EmailTemplatesTest extends TestCase
{
    use CreatesStaff, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function sentMessages(): Collection
    {
        return app('mail.manager')->mailer()->getSymfonyTransport()->messages();
    }

    public function test_admin_can_list_update_and_reset_email_templates_with_placeholders(): void
    {
        [, $headers] = $this->actingAsRole('super_admin');
        PlatformSetting::current()->update(['email_notifications_enabled' => true]);

        // 1. List seeds all 6 default templates
        $listRes = $this->withHeaders($headers)->getJson('/api/v1/admin/email-templates');
        $listRes->assertOk();
        $templates = $listRes->json('data.templates');
        $this->assertCount(6, $templates);

        // 2. Customize customer_welcome with placeholders
        $updateRes = $this->withHeaders($headers)->putJson('/api/v1/admin/email-templates/customer_welcome', [
            'subject' => 'Hello {{customer_name}} — Welcome!',
            'body' => "Hi {{customer_name}},\nLogin: {{login_url}}\nCall: {{dispatch_phone}}",
            'is_active' => true,
        ]);
        $updateRes->assertOk();
        $this->assertDatabaseHas('audit_logs', ['event' => 'email_template.updated']);

        // 3. Send welcome email and verify placeholders were substituted
        $customer = User::factory()->create(['name' => 'Elena Rostova', 'email' => 'elena@example.com']);
        CustomerMailer::sendWelcome($customer);

        $messages = $this->sentMessages();
        $this->assertCount(1, $messages);
        $msg = $messages[0]->getOriginalMessage();
        $this->assertSame('Hello Elena Rostova — Welcome!', $msg->getSubject());
        $this->assertStringContainsString('Hi Elena Rostova,', $msg->getTextBody());
        $this->assertStringContainsString('(848) 231-9997', $msg->getTextBody());

        // 4. Reset back to default
        $resetRes = $this->withHeaders($headers)->postJson('/api/v1/admin/email-templates/customer_welcome/reset');
        $resetRes->assertOk();
        $this->assertSame(
            EmailTemplate::defaults()['customer_welcome']['subject'],
            $resetRes->json('data.template.subject')
        );
        $this->assertDatabaseHas('audit_logs', ['event' => 'email_template.reset']);
    }
}
