<?php

namespace App\Mail;

use App\Models\StoreOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * تأكيد استلام طلب المتجر للعميل (رقم الطلب والإجمالي وطريقة الدفع).
 */
class OrderConfirmationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly StoreOrder $order, public readonly string $storeName = '') {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'تأكيد استلام طلبك رقم ' . $this->order->order_number);
    }

    public function content(): Content
    {
        return new Content(htmlString: $this->buildHtml());
    }

    private function buildHtml(): string
    {
        $store = e($this->storeName !== '' ? $this->storeName : config('app.name'));
        $name = e($this->order->customer_name);
        $number = e($this->order->order_number);
        $total = e(number_format((float) $this->order->total_amount, 2));
        $payment = $this->order->payment_method === 'instapay' ? 'تحويل إنستاباي' : 'الدفع نقداً عند الاستلام';

        $rows = '';
        foreach ($this->order->items as $item) {
            $label = e($item->product_name ?? $item->sku ?? 'صنف');
            $qty = (int) $item->quantity;
            $rows .= "<li>{$label} × {$qty}</li>";
        }

        $note = $this->order->payment_method === 'instapay'
            ? '<p style="color:#3f3f46;">بعد التحويل، ارفع الإيصال من صفحة تتبع الطلب باستخدام رقم الطلب ورقم هاتفك.</p>'
            : '';

        return <<<HTML
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="utf-8"></head>
        <body style="font-family: Tahoma, Arial, sans-serif; background: #f4f4f5; padding: 24px;">
          <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 32px;">
            <h2 style="margin: 0 0 16px; color: #18181b;">{$store}</h2>
            <p style="color: #3f3f46;">أهلاً {$name}، استلمنا طلبك وسنتواصل معك للتأكيد والشحن.</p>
            <p style="color: #18181b;"><strong>رقم الطلب:</strong> {$number}</p>
            <ul style="color: #3f3f46;">{$rows}</ul>
            <p style="color: #18181b;"><strong>الإجمالي:</strong> {$total}</p>
            <p style="color: #18181b;"><strong>طريقة الدفع:</strong> {$payment}</p>
            {$note}
          </div>
        </body>
        </html>
        HTML;
    }
}
