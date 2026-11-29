<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('platform_settings') && ! Schema::hasColumn('platform_settings', 'auth_emails_enabled')) {
            Schema::table('platform_settings', function (Blueprint $table) {
                $table->boolean('auth_emails_enabled')->default(true)->after('email_notifications_enabled');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('platform_settings') && Schema::hasColumn('platform_settings', 'auth_emails_enabled')) {
            Schema::table('platform_settings', function (Blueprint $table) {
                $table->dropColumn('auth_emails_enabled');
            });
        }
    }
};
