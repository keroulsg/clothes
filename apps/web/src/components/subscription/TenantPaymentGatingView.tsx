import React, { useState, useEffect, useRef } from 'react';
import {
  CreditCard,
  Clock,
  CheckCircle2,
  AlertCircle,
  Upload,
  RefreshCw,
  LogOut,
  FileCheck2,
  Copy,
  Check,
  Phone,
  MessageCircle,
  Smartphone,
  Building2,
  Sparkles,
  Lock,
  FileText,
  X,
  ExternalLink,
} from 'lucide-react';
import { api } from '../../api/client';

interface TenantPaymentGatingViewProps {
  isAr?: boolean;
  tenant: any;
  user: any;
  onLogout: () => void;
  onActivated: () => void;
}

export const TenantPaymentGatingView: React.FC<TenantPaymentGatingViewProps> = ({
  isAr = true,
  tenant,
  user,
  onLogout,
  onActivated,
}) => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusData, setStatusData] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<'instapay' | 'vodafone_cash' | 'bank_transfer'>('instapay');
  const [transferRef, setTransferRef] = useState('');
  const [submittedAmount, setSubmittedAmount] = useState<number>(1850);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Phone number requested by owner
  const OWNER_PHONE = '01220821706';
  const OWNER_WHATSAPP = '201220821706';

  const planCode = tenant?.plan_tier || 'starter';
  const defaultPrice = planCode === 'enterprise' ? 8900 : (planCode === 'professional' || planCode === 'pro') ? 3800 : 1850;

  const planTitles: Record<string, { ar: string; en: string }> = {
    starter: { ar: 'باقة الورش والمصانع الناشئة (Starter)', en: 'Starter Factory Plan' },
    pro: { ar: 'باقة المصانع المتطورة (Pro)', en: 'Pro Factory Plan' },
    professional: { ar: 'باقة المصانع المتطورة (Pro)', en: 'Pro Factory Plan' },
    enterprise: { ar: 'باقة المجموعات الصناعية الكبرى (Enterprise)', en: 'Enterprise Apparel Group' },
  };

  const loadStatus = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.subscription.getMySubscriptionStatus();
      setStatusData(res);
      if (res?.tenant?.status === 'active' || res?.erp_subscription?.status === 'active') {
        onActivated();
      }
    } catch (err: any) {
      console.warn('Could not fetch subscription status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSubmittedAmount(defaultPrice);
    loadStatus();
  }, [defaultPrice]);

  useEffect(() => {
    if (!receiptFile) {
      setReceiptPreviewUrl(null);
      return;
    }
    if (receiptFile.type.startsWith('image/')) {
      const url = URL.createObjectURL(receiptFile);
      setReceiptPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setReceiptPreviewUrl(null);
    }
  }, [receiptFile]);

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2500);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setReceiptFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferRef.trim()) {
      setErrorMessage(isAr ? 'يرجى إدخال الرقم المرجعي للتحويل أو رقم المعاملة.' : 'Please enter the transaction reference.');
      return;
    }
    if (!receiptFile) {
      setErrorMessage(isAr ? 'يرجى إرفاق صورة إشعار أو إيصال التحويل.' : 'Please attach the transfer receipt image or PDF.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const formData = new FormData();
      formData.append('plan_code', planCode === 'professional' ? 'pro' : planCode);
      formData.append('payment_method', paymentMethod);
      formData.append('transfer_reference', transferRef.trim());
      formData.append('submitted_amount', String(submittedAmount || defaultPrice));
      formData.append('receipt', receiptFile);

      const res = await api.subscription.submitPaymentRequest(formData);
      setSuccessMessage(res.message || (isAr ? 'تم استلام إشعار السداد بنجاح وهو قيد المراجعة والتدقيق الإداري.' : 'Payment proof submitted successfully for review.'));
      setTransferRef('');
      setReceiptFile(null);
      await loadStatus();
    } catch (err: any) {
      setErrorMessage(err.message || (isAr ? 'فشل إرسال إشعار السداد. يرجى المحاولة مرة أخرى.' : 'Failed to submit payment proof.'));
    } finally {
      setSubmitting(false);
    }
  };

  const pendingRequest = statusData?.pending_payment_request || (statusData?.latest_payment_request?.status === 'pending' ? statusData?.latest_payment_request : null);

  const whatsappMessage = encodeURIComponent(
    isAr
      ? `السلام عليكم، قمت بسداد اشتراك مصنع (${tenant?.name || 'مصنعي'}) كود [${tenant?.code || ''}] في منظومة GarmentOS Cloud. يرجى تأكيد استلام الحوالة واعتماد الحساب.`
      : `Hello, I submitted payment for my factory (${tenant?.name || ''}) [${tenant?.code || ''}] on GarmentOS Cloud. Please verify and approve my account.`
  );

  return (
    <div className="min-h-screen bg-[#070b14] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.15),rgba(255,255,255,0))] text-slate-100 flex flex-col justify-between" dir={isAr ? 'rtl' : 'ltr'}>
      {/* 1. Header */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#0b1120]/80 border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-600 to-indigo-600 flex items-center justify-center text-white font-black shadow-lg shadow-rose-950/40 ring-1 ring-white/20">
              GO
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">GarmentOS Cloud</span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  <span>{isAr ? 'بيئة محمية بانتظار السداد' : 'Commercial Gating'}</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <span className="text-slate-200 font-semibold">{tenant?.name}</span>
                <span className="font-mono text-[11px] text-slate-400 bg-slate-800/80 px-1.5 py-0.2 rounded border border-slate-700/60">
                  {tenant?.code}
                </span>
                {user?.email && <span className="hidden sm:inline text-slate-500">• {user.email}</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={loadStatus}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/70 transition-all cursor-pointer shadow-sm hover:text-white"
              title={isAr ? 'تحديث حالة الاعتماد' : 'Refresh Status'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-400' : ''}`} />
              <span className="hidden sm:inline">{isAr ? 'تحديث الحالة' : 'Refresh'}</span>
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isAr ? 'خروج' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Content */}
      <main className="max-w-6xl mx-auto w-full flex-1 px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Welcome & Urgent Support Card (Featuring Owner Phone: 01220821706) */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#0e1628] to-slate-900 border border-slate-800/90 shadow-2xl p-6 sm:p-8">
          <div className="absolute -top-24 -left-24 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>{isAr ? 'خطوة واحدة تفصلك عن تشغيل مصنعك بالكامل' : 'One Final Step to Unlock Your Factory'}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-snug">
                {isAr
                  ? 'حساب المصنع بانتظار سداد وتأكيد الاشتراك'
                  : 'Factory Workspace Awaiting Payment Approval'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isAr
                  ? 'أهلاً بك في منظومة GarmentOS Cloud. بيئة العمل ومستودعات الأقمشة وصالة القص وتتبع الحزم بانتظار سداد الباقة من خلال إنستاباي أو فودافون كاش أو التحويل البنكي واعتماد الإيصال.'
                  : 'Welcome to GarmentOS Cloud. Your manufacturing workspace is protected until payment verification is approved.'}
              </p>
            </div>

            {/* Direct Owner Phone & WhatsApp Action Pill */}
            <div className="shrink-0 p-4 sm:p-5 rounded-2xl bg-[#090e1a]/90 border border-indigo-500/30 shadow-xl space-y-3 lg:w-80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    {isAr ? 'خدمة العملاء والدعم المباشر' : 'Direct Support & Verification'}
                  </span>
                  <span className="font-mono text-base font-extrabold text-emerald-400 tracking-wider">
                    {OWNER_PHONE}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(OWNER_PHONE, 'owner_phone')}
                  className="w-full py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-slate-700 cursor-pointer"
                >
                  {copiedField === 'owner_phone' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">{isAr ? 'تم النسخ!' : 'Copied!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>{isAr ? 'نسخ الرقم' : 'Copy'}</span>
                    </>
                  )}
                </button>

                <a
                  href={`https://wa.me/${OWNER_WHATSAPP}?text=${whatsappMessage}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-md cursor-pointer text-center"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'واتساب فوري' : 'WhatsApp'}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Global Error & Success Alerts */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-3 text-rose-400 text-xs sm:text-sm font-semibold animate-in fade-in duration-200">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-3 text-emerald-400 text-xs sm:text-sm font-semibold animate-in fade-in duration-200">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Active Pending Request Card */}
        {pendingRequest && (
          <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/10 via-slate-900 to-indigo-500/10 border border-amber-500/30 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                  <Clock className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <span>{isAr ? 'طلب السداد قيد المراجعة والتدقيق الإداري' : 'Payment Proof Under Active Review'}</span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-extrabold border border-amber-400/30">
                      {isAr ? 'قيد المراجعة' : 'Pending'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isAr
                      ? 'يقوم فريق الإدارة والحسابات بمطابقة التحويل لتفعيل حساب المصنع فوراً.'
                      : 'Our administration is matching the transfer to unlock your workspace immediately.'}
                  </p>
                </div>
              </div>

              <a
                href={`https://wa.me/${OWNER_WHATSAPP}?text=${whatsappMessage}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-all shadow-md cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{isAr ? 'تأكيد السداد عبر واتساب الآن' : 'Fast-Track on WhatsApp'}</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">{isAr ? 'الرقم المرجعي / الحوالة' : 'Reference'}</span>
                <span className="font-mono font-bold text-slate-100">{pendingRequest.transfer_reference}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">{isAr ? 'المبلغ المحول' : 'Submitted Amount'}</span>
                <span className="font-mono font-black text-emerald-400 text-sm">
                  {Number(pendingRequest.submitted_amount).toLocaleString()} ج.م
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">{isAr ? 'طريقة السداد' : 'Method'}</span>
                <span className="font-semibold text-slate-200 capitalize">{pendingRequest.payment_method}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">{isAr ? 'تاريخ التقديم' : 'Submitted At'}</span>
                <span className="text-slate-300">
                  {new Date(pendingRequest.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Two-Column Grid: Payment Channels vs Submission Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 Cols): Payment Channels & Plan Details */}
          <div className="lg:col-span-5 space-y-5">
            {/* Plan Summary Card */}
            <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-bold text-slate-400">{isAr ? 'تفاصيل الباقة والمستحقات' : 'Subscription Due'}</span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 font-black">
                  {isAr ? 'اشتراك شهري' : 'Monthly'}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="text-lg font-black text-white">
                  {planTitles[planCode]?.[isAr ? 'ar' : 'en'] || planCode}
                </h3>
                <p className="text-xs text-slate-400">
                  {isAr
                    ? 'تتضمن إدارة صالة القص، المخازن، أوامر التشغيل، وحسابات التكاليف'
                    : 'Includes Cutting floor, Warehouses, Production orders, and BOM costing'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-tr from-slate-950 to-slate-900 border border-slate-800 flex items-baseline justify-between">
                <span className="text-xs text-slate-400 font-semibold">{isAr ? 'المبلغ المطلوب سداده:' : 'Total Amount Due:'}</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
                    {defaultPrice.toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-400 font-bold">{isAr ? 'ج.م' : 'EGP'}</span>
                </div>
              </div>
            </div>

            {/* Approved Payment Channels */}
            <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                  <span>{isAr ? 'قنوات السداد الرسمية المعتمدة' : 'Official Payment Channels'}</span>
                </h3>
                <span className="text-[10px] text-slate-400 font-medium">{isAr ? 'انقر لنسخ البيانات' : 'Click to copy'}</span>
              </div>

              <div className="space-y-3 text-xs">
                {/* 1. InstaPay Mobile & IPA */}
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-indigo-500/40 transition-all space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-400 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إنستاباي برقم الموبايل (InstaPay Mobile):' : 'InstaPay Mobile:'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(OWNER_PHONE, 'instapay_phone')}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                      title={isAr ? 'نسخ رقم الموبايل' : 'Copy Phone'}
                    >
                      {copiedField === 'instapay_phone' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="font-mono text-sm font-black text-slate-100">{OWNER_PHONE}</div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'أو عنوان إنستاباي (IPA):' : 'Or InstaPay IPA:'}</span>
                      <span className="font-mono font-bold text-emerald-400 text-xs">garmentos@instapay</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('garmentos@instapay', 'instapay_ipa')}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                      title={isAr ? 'نسخ عنوان إنستاباي' : 'Copy IPA'}
                    >
                      {copiedField === 'instapay_ipa' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* 2. Vodafone Cash */}
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-rose-500/40 transition-all flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-bold text-rose-400 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{isAr ? 'فودافون كاش / محافظ إلكترونية:' : 'Vodafone Cash / E-Wallets:'}</span>
                    </span>
                    <div className="font-mono text-sm font-black text-slate-100">{OWNER_PHONE}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(OWNER_PHONE, 'vodafone_cash')}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                    title={isAr ? 'نسخ رقم المحفظة' : 'Copy Wallet'}
                  >
                    {copiedField === 'vodafone_cash' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* 3. Bank Account */}
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-emerald-500/40 transition-all space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'التحويل البنكي (NBE):' : 'Bank Transfer (NBE):'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('12345678901234', 'bank_account')}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                      title={isAr ? 'نسخ رقم الحساب' : 'Copy Account'}
                    >
                      {copiedField === 'bank_account' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-300">{isAr ? 'البنك الأهلي المصري - فرع الشركات' : 'National Bank of Egypt'}</div>
                  <div className="font-mono font-bold text-slate-100 text-xs tracking-wider">12345678901234</div>
                  <div className="text-[10px] text-slate-400 pt-0.5">{isAr ? 'اسم المستفيد: شركة GarmentOS للحلول الرقمية' : 'GarmentOS Digital Solutions'}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (7 Cols): Form & Receipt Upload */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 space-y-6 shadow-xl">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2.5">
                  <Upload className="w-5 h-5 text-indigo-400" />
                  <span>{isAr ? 'رفع إشعار وإثبات السداد للاعتماد' : 'Submit Transfer Proof for Approval'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isAr
                    ? 'بعد إتمام التحويل، يرجى ملء البيانات وإرفاق صورة الإشعار للمراجعة الفورية وتفعيل مساحة العمل.'
                    : 'After completing the transfer, fill in details and upload the receipt for immediate verification.'}
                </p>
              </div>

              <form onSubmit={handleSubmitProof} className="space-y-5 text-xs sm:text-sm">
                {/* Method Selector Tabs */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-2">
                    {isAr ? 'طريقة التحويل المستخدمة' : 'Payment Method Used'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('instapay')}
                      className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                        paymentMethod === 'instapay'
                          ? 'bg-indigo-600/20 border-indigo-500 text-white font-black shadow-lg shadow-indigo-950/40'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <div className="font-bold text-xs">{isAr ? 'InstaPay' : 'InstaPay'}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{isAr ? 'إنستاباي' : 'Instant'}</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('vodafone_cash')}
                      className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                        paymentMethod === 'vodafone_cash'
                          ? 'bg-rose-600/20 border-rose-500 text-white font-black shadow-lg shadow-rose-950/40'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <div className="font-bold text-xs">{isAr ? 'فودافون كاش' : 'Vodafone'}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{isAr ? 'محفظة كاش' : 'Cash Wallet'}</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank_transfer')}
                      className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                        paymentMethod === 'bank_transfer'
                          ? 'bg-emerald-600/20 border-emerald-500 text-white font-black shadow-lg shadow-emerald-950/40'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <div className="font-bold text-xs">{isAr ? 'تحويل بنكي' : 'Bank'}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{isAr ? 'الأهلي (NBE)' : 'NBE Transfer'}</div>
                    </button>
                  </div>
                </div>

                {/* Transfer Reference & Amount Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'رقم المعاملة / الرقم المرجعي *' : 'Transaction Reference *'}
                    </label>
                    <input
                      type="text"
                      value={transferRef}
                      onChange={(e) => setTransferRef(e.target.value)}
                      placeholder={isAr ? 'مثال: 948201938501' : 'e.g. 948201938501'}
                      required
                      className="w-full font-mono bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'المبلغ المحول فعلياً (ج.م) *' : 'Amount Paid (EGP) *'}
                    </label>
                    <input
                      type="number"
                      value={submittedAmount}
                      onChange={(e) => setSubmittedAmount(Number(e.target.value))}
                      min={1}
                      required
                      className="w-full font-mono font-bold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-emerald-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-xs"
                    />
                  </div>
                </div>

                {/* Receipt Upload Dropzone */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isAr ? 'صورة إشعار التحويل / الإيصال (JPG / PNG / PDF) *' : 'Transfer Screenshot / Receipt *'}
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />

                  {receiptFile ? (
                    <div className="p-4 rounded-2xl bg-slate-950 border border-indigo-500/40 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {receiptPreviewUrl ? (
                          <img
                            src={receiptPreviewUrl}
                            alt="Receipt Preview"
                            className="w-14 h-14 object-cover rounded-xl border border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-slate-800 flex items-center justify-center text-indigo-400 shrink-0">
                            <FileText className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-white block truncate">{receiptFile.name}</span>
                          <span className="text-[11px] text-slate-400 block mt-0.5">
                            {(receiptFile.size / 1024).toFixed(1)} KB
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setReceiptFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                        title={isAr ? 'إلغاء الملف' : 'Remove'}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={handleFileDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`p-6 rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center space-y-2 ${
                        isDragOver
                          ? 'border-indigo-500 bg-indigo-500/10'
                          : 'border-slate-700/80 hover:border-slate-600 bg-slate-950/60 hover:bg-slate-950'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-400 flex items-center justify-center mx-auto">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="text-xs font-bold text-white">
                        {isAr ? 'اضغط لاختيار صورة الإيصال أو اسحب الملف هنا' : 'Click to browse receipt or drag & drop'}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {isAr ? 'يدعم الصور JPG, PNG وملفات PDF حتى 10 ميجابايت' : 'Supports JPG, PNG, PDF up to 10MB'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Submit Action Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 rounded-2xl text-xs sm:text-sm font-black text-white bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 transition-all cursor-pointer shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isAr ? 'جارِ تشفير ورفع الإيصال...' : 'Submitting Proof...'}</span>
                    </>
                  ) : (
                    <>
                      <FileCheck2 className="w-4 h-4" />
                      <span>{isAr ? 'تأكيد وإرسال إشعار السداد للمراجعة' : 'Submit Transfer Proof for Approval'}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* 3. Footer */}
      <footer className="max-w-6xl mx-auto w-full border-t border-slate-800/80 py-6 px-4 sm:px-6 lg:px-8 text-center text-xs text-slate-500 space-y-1">
        <div>
          GarmentOS Cloud &copy; {new Date().getFullYear()} — {isAr ? 'المنظومة السحابية المتكاملة لإدارة مصانع الملابس' : 'Garment Manufacturing Cloud ERP'}
        </div>
        <div className="text-[11px] text-slate-600">
          {isAr ? `لأي استفسار أو دعم فوري يُرجى التواصل هاتفياً على الرقم: ${OWNER_PHONE}` : `For instant assistance, contact support at: ${OWNER_PHONE}`}
        </div>
      </footer>
    </div>
  );
};
