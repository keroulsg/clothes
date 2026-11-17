import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  ShieldAlert,
  Clock,
  CheckCircle2,
  AlertCircle,
  Upload,
  RefreshCw,
  LogOut,
  FileCheck2,
  Copy,
  Check,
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
  const [paymentMethod, setPaymentMethod] = useState<'instapay' | 'bank_transfer' | 'vodafone_cash'>('instapay');
  const [transferRef, setTransferRef] = useState('');
  const [submittedAmount, setSubmittedAmount] = useState<number>(1850);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const planCode = tenant?.plan_tier || 'starter';
  const defaultPrice = planCode === 'enterprise' ? 8900 : planCode === 'professional' ? 3800 : 1850;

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
  }, []);

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferRef.trim()) {
      setErrorMessage(isAr ? 'يرجى إدخال الرقم المرجعي للتحويل أو رقم المعاملة.' : 'Please enter the transfer reference number.');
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
      formData.append('plan_code', planCode);
      formData.append('payment_method', paymentMethod);
      formData.append('transfer_reference', transferRef.trim());
      formData.append('submitted_amount', String(submittedAmount || defaultPrice));
      formData.append('receipt', receiptFile);

      const res = await api.subscription.submitPaymentRequest(formData);
      setSuccessMessage(res.message || (isAr ? 'تم إرسال إشعار السداد بنجاح وهو قيد المراجعة والتدقيق الإداري.' : 'Payment proof submitted successfully for review.'));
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

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Top Header */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-primary)] flex items-center justify-center text-white font-black shadow-lg">
            GO
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <span>GarmentOS Cloud</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {isAr ? 'تأكيد السداد والاشتراك' : 'Commercial Gating'}
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              {tenant?.name} ({tenant?.code}) {user?.email ? `• ${user.email}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadStatus}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث الحالة' : 'Refresh'}</span>
          </button>
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isAr ? 'خروج' : 'Logout'}</span>
          </button>
        </div>
      </header>

      {/* Main Gating Container */}
      <main className="max-w-4xl mx-auto w-full flex-1 space-y-6">
        {/* Warning Banner */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3.5 text-amber-300 text-xs sm:text-sm">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              {isAr ? 'حساب المصنع بانتظار تأكيد واعتماد سداد الاشتراك' : 'Factory Workspace Pending Payment Approval'}
            </div>
            <div className="text-xs text-slate-300 leading-relaxed">
              {isAr
                ? 'أهلاً بك في منظومة GarmentOS Cloud. بيئة العمل التشغيلية محمية ومغلقة لحين تأكيد سداد الباقة من خلال إنستاباي أو التحويل البنكي واعتماد الإيصال من إدارة المنصة.'
                : 'Welcome to GarmentOS Cloud. The production workspace is protected until payment is verified and approved by the platform administration.'}
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-2 text-rose-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2 text-emerald-400 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Existing Pending Request Status Banner */}
        {pendingRequest ? (
          <div className="p-5 rounded-2xl bg-slate-800/80 border border-indigo-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-300">
                <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                <span>{isAr ? 'تم استلام طلب السداد وهو قيد المراجعة والتدقيق الإداري' : 'Payment Proof Received — Under Review'}</span>
              </div>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-bold">
                {isAr ? 'قيد المراجعة (Pending)' : 'Pending Review'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-900/60 p-3 rounded-xl border border-slate-700/50">
              <div>
                <span className="text-slate-400 block text-[10px]">{isAr ? 'الرقم المرجعي' : 'Ref Number'}</span>
                <span className="font-mono font-bold text-slate-200">{pendingRequest.transfer_reference}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">{isAr ? 'المبلغ المحول' : 'Amount'}</span>
                <span className="font-mono font-bold text-emerald-400">{Number(pendingRequest.submitted_amount).toLocaleString()} ج.م</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">{isAr ? 'طريقة السداد' : 'Method'}</span>
                <span className="font-semibold text-slate-200">{pendingRequest.payment_method}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">{isAr ? 'تاريخ التقديم' : 'Date'}</span>
                <span className="text-slate-300">{new Date(pendingRequest.created_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isAr
                ? 'يقوم فريق الحسابات بمطابقة التحويل في الحساب البنكي / إنستاباي. بمجرد الاعتماد سيتم تفعيل حسابك تلقائياً والوصول للوحة التحكم.'
                : 'Our finance team is verifying the transfer. Your workspace will unlock immediately upon approval.'}
            </p>
          </div>
        ) : null}

        {/* Two-Column Grid: Instructions + Proof Submission */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Box 1: InstaPay & Bank Instructions */}
          <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>{isAr ? 'بيانات التحويل الرسمي المعتمدة' : 'Official Payment Instructions'}</span>
            </h2>

            <div className="space-y-3 text-xs">
              {/* InstaPay */}
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-700 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">{isAr ? 'عنوان إنستاباي (InstaPay IPA):' : 'InstaPay Address:'}</span>
                  <span className="font-mono font-bold text-emerald-400 text-sm">garmentos@instapay</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('garmentos@instapay', 'instapay')}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                  title={isAr ? 'نسخ' : 'Copy'}
                >
                  {copiedField === 'instapay' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              {/* Bank Account */}
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-700 space-y-1">
                <span className="text-[10px] text-slate-400 block">{isAr ? 'التحويل البنكي (NBE):' : 'Bank Transfer (NBE):'}</span>
                <div className="font-semibold text-slate-200">{isAr ? 'البنك الأهلي المصري - فرع الشركات' : 'National Bank of Egypt'}</div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-slate-300 text-xs">12345678901234</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('12345678901234', 'bank')}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                    title={isAr ? 'نسخ' : 'Copy'}
                  >
                    {copiedField === 'bank' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="text-[11px] text-slate-400">{isAr ? 'اسم المستفيد: شركة GarmentOS للحلول الرقمية' : 'Beneficiary: GarmentOS Digital Solutions'}</div>
              </div>

              {/* Plan Pricing Summary */}
              <div className="p-3 rounded-xl bg-[var(--brand-primary)]/10 border border-[var(--brand-primary)]/20 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">{isAr ? 'الباقة المختارة' : 'Selected Plan'}</span>
                  <span className="font-bold text-white capitalize">{planCode}</span>
                </div>
                <div className="text-right rtl:text-left">
                  <span className="text-[10px] text-slate-400 block">{isAr ? 'المبلغ المطلوب شهرياً' : 'Amount Due'}</span>
                  <span className="font-mono font-extrabold text-sm text-[var(--brand-primary)]">{defaultPrice.toLocaleString()} ج.م</span>
                </div>
              </div>
            </div>
          </div>

          {/* Box 2: Submit Proof Form */}
          <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-400" />
              <span>{isAr ? 'رفع إشعار وإثبات السداد' : 'Submit Transfer Proof'}</span>
            </h2>

            <form onSubmit={handleSubmitProof} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {isAr ? 'طريقة التحويل' : 'Payment Method'}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="instapay">InstaPay (إنستاباي)</option>
                  <option value="bank_transfer">{isAr ? 'تحويل بنكي (Bank Transfer)' : 'Bank Transfer'}</option>
                  <option value="vodafone_cash">{isAr ? 'محفظة إلكترونية / فودافون كاش' : 'E-Wallet / Cash'}</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {isAr ? 'الرقم المرجعي للتحويل / رقم المعاملة *' : 'Transaction Reference / Transfer ID *'}
                </label>
                <input
                  type="text"
                  value={transferRef}
                  onChange={(e) => setTransferRef(e.target.value)}
                  placeholder={isAr ? 'مثال: 948201938501' : 'e.g. 948201938501'}
                  required
                  className="w-full font-mono bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {isAr ? 'المبلغ المحول فعلياً (ج.م)' : 'Submitted Amount (EGP)'}
                </label>
                <input
                  type="number"
                  value={submittedAmount}
                  onChange={(e) => setSubmittedAmount(Number(e.target.value))}
                  min={1}
                  required
                  className="w-full font-mono bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {isAr ? 'صورة إشعار التحويل / الإيصال (JPG/PNG/PDF) *' : 'Receipt / Transfer Screenshot *'}
                </label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  required
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-700 file:text-slate-200 hover:file:bg-slate-600 cursor-pointer"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isAr ? 'جارِ رفع الإيصال...' : 'Submitting Proof...'}</span>
                  </>
                ) : (
                  <>
                    <FileCheck2 className="w-4 h-4" />
                    <span>{isAr ? 'تأكيد وإرسال إشعار السداد' : 'Submit Transfer Proof'}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto w-full border-t border-slate-800 pt-4 mt-6 text-center text-xs text-slate-500">
        GarmentOS Cloud &copy; {new Date().getFullYear()} — {isAr ? 'منظومة إدارة مصانع الملابس المتكاملة' : 'Garment Manufacturing Cloud ERP'}
      </footer>
    </div>
  );
};
