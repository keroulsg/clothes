import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { api, type ApiUser, type ApiTenant } from '../../api/client';
import { Lock, Mail, AlertCircle, ShieldCheck, KeyRound, CheckCircle2 } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onSuccess: (user: ApiUser, tenant?: ApiTenant | null) => void;
  onClose?: () => void;
  isClosable?: boolean;
  onSwitchToRegister?: () => void;
  isAr?: boolean;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onSuccess,
  onClose,
  isClosable = false,
  onSwitchToRegister,
  isAr = true,
}) => {
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetState = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage(isAr ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' : 'Please enter your work email and password.');
      return;
    }

    setLoading(true);
    resetState();

    try {
      const res = await api.auth.login({
        email: email.trim(),
        password,
      });

      onSuccess(res.user, res.tenant);
      if (onClose) {
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || (isAr ? 'فشل تسجيل الدخول. يرجى التحقق من صحة البيانات.' : 'Login failed. Please verify your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMessage(isAr ? 'يرجى إدخال البريد الإلكتروني المسجل.' : 'Please enter your registered work email.');
      return;
    }

    setLoading(true);
    resetState();

    try {
      const res = await api.auth.forgotPassword(email.trim());
      setSuccessMessage(res.message);
      if (res.debug_token) {
        setToken(res.debug_token);
      }
      setMode('reset');
    } catch (err: any) {
      setErrorMessage(err.message || (isAr ? 'تعذر إرسال طلب استعادة كلمة المرور.' : 'Failed to send password recovery request.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !token.trim() || !newPassword) {
      setErrorMessage(isAr ? 'يرجى إكمال جميع الحقول المطلوبة.' : 'Please complete all required fields.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage(isAr ? 'يجب ألا تقل كلمة المرور عن 8 أحرف.' : 'Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }

    setLoading(true);
    resetState();

    try {
      const res = await api.auth.resetPassword({
        email: email.trim(),
        token: token.trim(),
        password: newPassword,
        password_confirmation: confirmPassword,
      });

      setSuccessMessage(res.message);
      setTimeout(() => {
        setMode('login');
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setToken('');
      }, 1500);
    } catch (err: any) {
      setErrorMessage(err.message || (isAr ? 'فشل إعادة تعيين كلمة المرور.' : 'Failed to reset password.'));
    } finally {
      setLoading(false);
    }
  };

  const modalTitle = mode === 'login'
    ? (isAr ? 'تسجيل الدخول إلى GarmentOS Cloud' : 'Sign In to GarmentOS Cloud')
    : mode === 'forgot'
    ? (isAr ? 'استعادة كلمة المرور' : 'Recover Your Password')
    : (isAr ? 'تعيين كلمة مرور جديدة' : 'Set New Password');

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (isClosable && onClose) {
          onClose();
        }
      }}
      title={modalTitle}
    >
      <div className="space-y-4">
        <div
          className="p-3 rounded-xl border flex items-start gap-3"
          style={{
            backgroundColor: 'rgba(70, 8, 9, 0.08)',
            borderColor: 'rgba(70, 8, 9, 0.25)',
          }}
        >
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
            {isAr
              ? 'منظومة إدارة مصانع الملابس المتكاملة مع عزل مستأجرين آمن (Tenant Isolation) وحماية معتمدة للعمليات والمخزون.'
              : 'Complete garment ERP with secure multi-tenant isolation and verified inventory safeguards.'}
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center gap-2 text-rose-700 dark:text-rose-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* MODE 1: LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleSubmitLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-200 mb-1.5">
                {isAr ? 'البريد الإلكتروني للعمل' : 'Work Email'}
              </label>
              <div className="relative">
                <Mail className={`w-4 h-4 text-slate-500 dark:text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@factory.com"
                  required
                  disabled={loading}
                  className={`w-full ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 bg-slate-50 dark:bg-[#111726] border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-50 transition-colors`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                  {isAr ? 'كلمة المرور' : 'Password'}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    resetState();
                    setMode('forgot');
                  }}
                  className="text-[11px] font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <Lock className={`w-4 h-4 text-slate-500 dark:text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className={`w-full ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 bg-slate-50 dark:bg-[#111726] border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-50 transition-colors`}
                />
              </div>
            </div>

            {onSwitchToRegister && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  className="text-xs text-[var(--brand-primary)] hover:underline font-semibold transition-colors cursor-pointer"
                  onClick={() => {
                    if (onClose) onClose();
                    onSwitchToRegister();
                  }}
                >
                  {isAr ? 'ليس لديك حساب مصنع؟ سجل مصنعك الآن وابدأ التجربة' : "Don't have an account? Register your factory now."}
                </button>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              {isClosable && onClose && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={loading}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
              )}
              <Button
                type="submit"
                disabled={loading}
                className="w-full justify-center"
              >
                {loading ? (isAr ? 'جارِ التحقق والمصادقة...' : 'Authenticating...') : (isAr ? 'دخول إلى النظام' : 'Sign In')}
              </Button>
            </div>
          </form>
        )}

        {/* MODE 2: FORGOT PASSWORD */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isAr
                ? 'أدخل البريد الإلكتروني للعمل المرتبط بحسابك، وسنرسل لك رمزاً آمناً لإعادة تعيين كلمة المرور.'
                : 'Enter your registered work email and we will send you a secure password reset token.'}
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-200 mb-1.5">
                {isAr ? 'البريد الإلكتروني للعمل' : 'Work Email'}
              </label>
              <div className="relative">
                <Mail className={`w-4 h-4 text-slate-500 dark:text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@factory.com"
                  required
                  disabled={loading}
                  className={`w-full ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 bg-slate-50 dark:bg-[#111726] border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-50 transition-colors`}
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  resetState();
                  setMode('login');
                }}
                disabled={loading}
              >
                {isAr ? 'العودة لتسجيل الدخول' : 'Back to Login'}
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="justify-center"
              >
                {loading ? (isAr ? 'جارِ الإرسال...' : 'Sending...') : (isAr ? 'إرسال رمز الاستعادة' : 'Send Reset Token')}
              </Button>
            </div>
          </form>
        )}

        {/* MODE 3: RESET PASSWORD FORM */}
        {mode === 'reset' && (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {token
                ? (isAr ? 'أدخل كلمة المرور الجديدة لتحديث حسابك والبدء في استخدامه فوراً.' : 'Enter your new password to update your account and sign in immediately.')
                : (isAr ? 'أدخل رمز التحقق المكون من 6 أرقام المرسل إلى بريدك متبوعاً بكلمة المرور الجديدة.' : 'Enter the 6-digit verification code sent to your email followed by your new password.')}
            </p>

            {token ? (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-bold">{isAr ? 'تم التحقق من هوية الحساب بنجاح' : 'Account Identity Verified'}</span>
                    <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 font-mono mt-0.5">{email}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setToken('')}
                  className="text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 underline cursor-pointer"
                >
                  {isAr ? 'إدخال رمز يدوي' : 'Enter manual code'}
                </button>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-900 dark:text-slate-200 mb-1.5">
                  {isAr ? 'رمز التحقق (مكون من 6 أرقام)' : 'Verification Code (6 Digits)'}
                </label>
                <div className="relative">
                  <KeyRound className={`w-4 h-4 text-slate-500 dark:text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                  <input
                    type="text"
                    value={token}
                    onChange={(e) => setToken(e.target.value.trim())}
                    placeholder="e.g. 123456"
                    maxLength={64}
                    required
                    disabled={loading}
                    className={`w-full font-mono text-center tracking-widest text-sm font-bold ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 bg-slate-50 dark:bg-[#111726] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-50 transition-colors`}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-200 mb-1.5">
                {isAr ? 'كلمة المرور الجديدة' : 'New Password'}
              </label>
              <div className="relative">
                <Lock className={`w-4 h-4 text-slate-500 dark:text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className={`w-full ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 bg-slate-50 dark:bg-[#111726] border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-50 transition-colors`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-200 mb-1.5">
                {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
              </label>
              <div className="relative">
                <Lock className={`w-4 h-4 text-slate-500 dark:text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className={`w-full ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 bg-slate-50 dark:bg-[#111726] border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:opacity-50 transition-colors`}
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  resetState();
                  setMode('login');
                }}
                disabled={loading}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="justify-center"
              >
                {loading ? (isAr ? 'جارِ الحفظ...' : 'Saving...') : (isAr ? 'تحديث كلمة المرور' : 'Update Password')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
