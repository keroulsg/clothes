<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * رسالة رمز استعادة كلمة المرور (6 أرقام، صالحة 60 دقيقة).
 */
class PasswordResetCodeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly string $code) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'رمز استعادة كلمة المرور',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: $this->buildHtml(),
        );
    }

    private function buildHtml(): string
    {
        $appName = e(config('app.name'));
        $code = e($this->code);

        return <<<HTML
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="utf-8"></head>
        <body style="font-family: Tahoma, Arial, sans-serif; background: #f4f4f5; padding: 24px;">
          <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 32px;">
            <h2 style="margin: 0 0 16px; color: #18181b;">{$appName}</h2>
            <p style="color: #3f3f46;">طلبت استعادة كلمة المرور لحسابك. رمز التحقق الخاص بك:</p>
            <p style="font-size: 32px; font-weight: bold; letter-spacing: 8px; text-align: center; color: #18181b; background: #f4f4f5; border-radius: 8px; padding: 16px; direction: ltr;">{$code}</p>
            <p style="color: #3f3f46;">الرمز صالح لمدة 60 دقيقة ويُستخدم مرة واحدة فقط.</p>
            <p style="color: #71717a; font-size: 13px;">إذا لم تطلب استعادة كلمة المرور، تجاهل هذه الرسالة؛ لن يتغير شيء في حسابك.</p>
          </div>
        </body>
        </html>
        HTML;
    }
}
