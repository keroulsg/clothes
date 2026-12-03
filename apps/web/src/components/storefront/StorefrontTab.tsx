import React, { useState, useEffect } from 'react';
import {
  Store,
  ShoppingBag,
  Truck,
  ExternalLink,
  CheckCircle,
  Package,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Palette,
  Settings,
  QrCode,
  Eye,
  Check,
  X,
  Sparkles,
  Baby,
  Crown,
  Layers,
  Building2,
  Ban,
  MessageCircle,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { api } from '../../api/client';
import type { Language, StoreOrder, ProductVariant, TenantStoreSetting, StorefrontThemeId } from '../../types';
import { StorefrontDesignStudio } from './StorefrontDesignStudio';

interface StorefrontTabProps {
  lang?: Language;
  isAr?: boolean;
  variants: ProductVariant[];
}

const THEME_OPTIONS: Array<{
  id: StorefrontThemeId;
  name_ar: string;
  name_en: string;
  desc_ar: string;
  desc_en: string;
  icon: any;
  color: string;
  accent: string;
  badge_ar: string;
  badge_en: string;
}> = [
  {
    id: 'modern_fashion',
    name_ar: 'الموضة العصرية (Modern Fashion)',
    name_en: 'Modern Fashion',
    desc_ar: 'تصميم عصري جذاب للملابس الكاجوال والأزياء مع شبكة منتجات أنيقة وكروت ديناميكية.',
    desc_en: 'Clean, vibrant contemporary fashion with sleek aspect ratios and dynamic badges.',
    icon: Sparkles,
    color: '#0284c7',
    accent: '#f43f5e',
    badge_ar: 'الأكثر شعبية',
    badge_en: 'Most Popular',
  },
  {
    id: 'kids_baby',
    name_ar: 'أطفال ومواليد (Kids & Baby)',
    name_en: 'Kids & Baby',
    desc_ar: 'ألوان دافئة مبهجة، حواف دائرية ناعمة، ووسوم الفئات العمرية ومقاسات الأطفال وشهادات الأمان.',
    desc_en: 'Playful, pastel warm tones, soft rounded borders, friendly age badges and pure cotton tags.',
    icon: Baby,
    color: '#f97316',
    accent: '#10b981',
    badge_ar: 'ملابس قطنية للأطفال',
    badge_en: 'Cotton Kids Apparel',
  },
  {
    id: 'premium_brand',
    name_ar: 'علامة فاخرة (Premium Brand)',
    name_en: 'Premium Brand',
    desc_ar: 'طابع فاخر داكن، لمسات ذهبية وبرونزية راقية، وتنسيق أنيق للملابس الرسمية وفساتين السهرة.',
    desc_en: 'Luxury dark/editorial feel, gold/bronze accents, refined serif typography and high fashion.',
    icon: Crown,
    color: '#d97706',
    accent: '#18181b',
    badge_ar: 'فخامة وتصدير',
    badge_en: 'Luxury & Export',
  },
  {
    id: 'wholesale_uniform',
    name_ar: 'الجملة والزي الموحد (Wholesale & Uniform)',
    name_en: 'Wholesale & Uniform',
    desc_ar: 'مخصص لتجارة الجملة واليونيفورم والشركات، مع عرض كميات الحد الأدنى للطلب (MOQ) وجداول الأسعار.',
    desc_en: 'B2B oriented, dense catalog tables, MOQ badges, bulk tier breakdown and procurement quotation.',
    icon: Layers,
    color: '#2563eb',
    accent: '#059669',
    badge_ar: 'توريدات B2B بالجملة',
    badge_en: 'B2B Wholesale & MOQ',
  },
];

export const StorefrontTab: React.FC<StorefrontTabProps> = ({ lang = 'ar', isAr: propIsAr, variants }) => {
  const isAr = propIsAr !== undefined ? propIsAr : lang === 'ar';
  const [activeSubTab, setActiveSubTab] = useState<'orders' | 'themes' | 'design_studio' | 'preview' | 'settings' | 'pending_payments' | 'wholesale_applications'>(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const sub = searchParams.get('subtab');
      if (sub && ['orders', 'themes', 'design_studio', 'preview', 'settings', 'pending_payments', 'wholesale_applications'].includes(sub)) {
        return sub as any;
      }
      const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const hashSub = hashParams.get('subtab');
      if (hashSub && ['orders', 'themes', 'design_studio', 'preview', 'settings', 'pending_payments', 'wholesale_applications'].includes(hashSub)) {
        return hashSub as any;
      }
    } catch {}
    return 'orders';
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [selectedSubmissionForReview, setSelectedSubmissionForReview] = useState<any | null>(null);
  const [submissionRejectReason, setSubmissionRejectReason] = useState('');

  // Wholesale Applications State
  const [wholesaleApplications, setWholesaleApplications] = useState<any[]>([]);
  const [wholesaleFilter, setWholesaleFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'suspended'>('all');
  const [selectedAppForAction, setSelectedAppForAction] = useState<any | null>(null);
  const [actionType, setActionType] = useState<'reject' | 'suspend'>('reject');
  const [appActionReason, setAppActionReason] = useState('');
  const [selectedAppDetails, setSelectedAppDetails] = useState<any | null>(null);

  const [storeSettings, setStoreSettings] = useState<TenantStoreSetting>({
    id: '',
    store_name: isAr ? 'متجر المصنع المباشر' : 'Factory Direct Store',
    theme_id: 'modern_fashion',
    theme_config: {
      primary_color: '#0284c7',
      direction: 'rtl',
    },
    is_store_enabled: true,
    allow_cod: true,
    allow_card_payment: false,
    allow_instapay: true,
    instapay_account_name: 'Alpha Factory Operations',
    instapay_handle: 'factory@instapay',
    instapay_instructions: 'يرجى التحويل عبر تطبيق InstaPay إلى المعرف أعلاه وإدخال رقم العملية المرجعي.',
    currency: 'EGP',
    direction: 'rtl',
    banner_title: isAr ? 'أرقى منتجات الملابس من خط الإنتاج مباشرة' : 'Premium Garments Direct From Production Lines',
    banner_subtitle: isAr ? 'خامات قطنية 100%، خياطة تصدير، وأسعار جملة وتجزئة مباشرة بدون وسيط.' : '100% Egyptian Cotton, Export Quality, Factory Direct Wholesale & Retail Pricing.',
  });

  const [previewThemeId, setPreviewThemeId] = useState<StorefrontThemeId>('modern_fashion');

  // InstaPay Review Modal
  const [selectedOrderForReview, setSelectedOrderForReview] = useState<StoreOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);

  // Storefront preview cart state
  const [storeCart, setStoreCart] = useState<{ variant: ProductVariant; qty: number }[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custCity, setCustCity] = useState(isAr ? 'القاهرة' : 'Cairo');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'instapay'>('cod');
  const [instapayRef, setInstapayRef] = useState('');

  const loadData = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [ordersRes, settingsRes, pendingRes, wholesaleRes] = await Promise.allSettled([
        api.storefront.getOrders(1),
        api.storefront.getSettings(),
        api.storefront.getPendingPayments(1),
        api.storefront.getWholesaleApplications(),
      ]);

      if (ordersRes.status === 'fulfilled') {
        const oVal = ordersRes.value as any;
        const oList = oVal?.data || oVal?.orders || (Array.isArray(oVal) ? oVal : []);
        setOrders(oList);
      }
      if (settingsRes.status === 'fulfilled' && (settingsRes.value as any)?.store_settings) {
        const val = settingsRes.value as any;
        const tenantData = val.tenant || {};
        const mergedSettings = {
          ...val.store_settings,
          slug: val.store_settings.slug || tenantData.slug || tenantData.subdomain || tenantData.code,
          subdomain: val.store_settings.subdomain || tenantData.subdomain,
          code: val.store_settings.code || tenantData.code,
        };
        setStoreSettings(mergedSettings);
        setPreviewThemeId(mergedSettings.theme_id || 'modern_fashion');
      }
      if (pendingRes.status === 'fulfilled') {
        const pVal = pendingRes.value as any;
        const pList = pVal?.submissions || pVal?.data || (Array.isArray(pVal) ? pVal : []);
        setPendingPayments(pList);
      }
      if (wholesaleRes.status === 'fulfilled') {
        const wVal = wholesaleRes.value as any;
        const wList = wVal?.data || wVal?.applications || (Array.isArray(wVal) ? wVal : []);
        setWholesaleApplications(wList);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر جلب بيانات المتجر' : 'Failed to load storefront data'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApproveWholesale = async (id: string) => {
    try {
      setIsLoading(true);
      await api.storefront.approveWholesaleApplication(id);
      setSuccessMsg(isAr ? 'تم اعتماد حساب تاجر الجملة وتفعيل صلاحيات الأسعار المباشرة.' : 'Wholesale account approved successfully.');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل اعتماد الحساب' : 'Failed to approve account'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleActionWholesale = async () => {
    if (!selectedAppForAction || !appActionReason.trim()) {
      setErrorMsg(isAr ? 'يرجى إدخال سبب الإجراء' : 'Please provide reason');
      return;
    }
    try {
      setIsLoading(true);
      if (actionType === 'reject') {
        await api.storefront.rejectWholesaleApplication(selectedAppForAction.id, appActionReason.trim());
        setSuccessMsg(isAr ? 'تم رفض طلب حساب الجملة وتسجيل السبب.' : 'Application rejected.');
      } else {
        await api.storefront.suspendWholesaleApplication(selectedAppForAction.id, appActionReason.trim());
        setSuccessMsg(isAr ? 'تم إيقاف حساب تاجر الجملة مؤقتاً.' : 'Account suspended.');
      }
      setSelectedAppForAction(null);
      setAppActionReason('');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل تنفيذ الإجراء' : 'Failed to execute action'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleReactivateWholesale = async (id: string) => {
    try {
      setIsLoading(true);
      await api.storefront.reactivateWholesaleApplication(id);
      setSuccessMsg(isAr ? 'تمت إعادة تفعيل حساب تاجر الجملة بنجاح.' : 'Account reactivated.');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل إعادة التفعيل' : 'Failed to reactivate account'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: StoreOrder['status']) => {
    try {
      const res = await api.storefront.updateOrderStatus(orderId, nextStatus);
      const targetOrder = orders.find((o) => o.id === orderId);
      if (res?.order) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      } else {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
      }

      // بث التحديث اللحظي الفوري لصفحات تتبع العميل بدون الحاجة لإعادة تحميل الصفحة
      try {
        const orderNumber = res?.order?.order_number || targetOrder?.order_number;
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel('garmentos_order_tracking_channel');
          bc.postMessage({
            type: 'ORDER_STATUS_UPDATED',
            orderId,
            orderNumber,
            status: nextStatus,
            timestamp: Date.now(),
          });
          bc.close();
        }
        localStorage.setItem('garmentos_last_order_update', JSON.stringify({
          orderId,
          orderNumber,
          status: nextStatus,
          timestamp: Date.now(),
        }));
      } catch {}

      const statusLabels: Record<string, string> = {
        confirmed: isAr ? 'مؤكد وموافق عليه' : 'Confirmed',
        preparing: isAr ? 'جاري التجهيز والتعبئة' : 'Preparing',
        shipped: isAr ? 'تم الشحن مع مندوب التوصيل' : 'Shipped',
        delivered: isAr ? 'تم التسليم بنجاح للعميل' : 'Delivered',
        cancelled: isAr ? 'ملغي' : 'Cancelled',
      };
      setSuccessMsg(isAr ? `تم تحديث حالة الطلب إلى: ${statusLabels[nextStatus] || nextStatus}` : `Order status updated to: ${nextStatus}`);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل تحديث حالة الطلب' : 'Failed to update order status'));
    }
  };

  const handleSendOrderWhatsApp = (order: StoreOrder) => {
    const cleanPhone = (order.customer_phone || '').replace(/[^0-9]/g, '');
    const intlPhone = cleanPhone.startsWith('0') ? `20${cleanPhone.slice(1)}` : cleanPhone;
    const currentHost = window.location.origin;
    const tenantSlug = (storeSettings as any)?.tenant_id || (order as any)?.tenant_id || '';
    const trackingUrl = `${currentHost}/#/store/${tenantSlug}/track?order_number=${encodeURIComponent(order.order_number)}&customer_phone=${encodeURIComponent(order.customer_phone)}`;

    const text = isAr
      ? `مرحباً بك يا ${order.customer_name} 🌸\n\nنود إعلامك بتفاصيل طلبك من متجر مصنعنا:\n📦 رقم الطلب: ${order.order_number}\n📱 رقم الهاتف المسجل: ${order.customer_phone}\n💰 إجمالي الطلب: ${Number(order.total_amount).toLocaleString()} ج.م\n💳 طريقة الدفع: ${order.payment_method === 'instapay' ? 'إنستاباي (InstaPay)' : 'الدفع عند الاستلام (COD)'}\n\n🔍 يمكنك تتبع خط سير الشحنة ومراحل التجهيز لحظة بلحظة عبر الرابط التالي:\n${trackingUrl}\n\nشكراً لثقتكم بمصنعنا!`
      : `Hello ${order.customer_name},\n\nYour order details:\n📦 Order #: ${order.order_number}\n📱 Phone: ${order.customer_phone}\n💰 Total: ${order.total_amount} EGP\n\n🔍 Track order status:\n${trackingUrl}`;

    window.open(`https://wa.me/${intlPhone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleVerifyPayment = async (approved: boolean) => {
    if (!selectedOrderForReview) return;
    setIsReviewing(true);
    try {
      const res = await api.storefront.verifyPayment(
        selectedOrderForReview.id,
        approved,
        !approved ? rejectionReason : undefined
      );

      if (res?.order) {
        setOrders((prev) => prev.map((o) => (o.id === selectedOrderForReview.id ? res.order : o)));
      }

      setSuccessMsg(
        approved
          ? (isAr ? 'تم اعتماد تحويل InstaPay بنجاح!' : 'InstaPay transfer verified successfully!')
          : (isAr ? 'تم رفض التحويل وتسجيل السبب بنجاح!' : 'InstaPay transfer rejected.')
      );
      setSelectedOrderForReview(null);
      setRejectionReason('');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل التحقق من التحويل' : 'Failed to verify payment'));
    } finally {
      setIsReviewing(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...storeSettings,
        instapay_identifier: storeSettings.instapay_identifier || storeSettings.instapay_handle,
        instapay_display_name: storeSettings.instapay_display_name || storeSettings.instapay_account_name,
      };
      const res = await api.storefront.updateSettings(payload);
      if (res?.store_settings) {
        setStoreSettings(res.store_settings);
      }
      if (payload.instapay_identifier) {
        await api.storefront.updateInstaPaySettings({
          instapay_identifier: payload.instapay_identifier,
          instapay_display_name: payload.instapay_display_name || '',
          instapay_enabled: storeSettings.allow_instapay,
          instapay_instructions: storeSettings.instapay_instructions,
        });
      }
      setSuccessMsg(isAr ? 'تم حفظ إعدادات وثيم المتجر وحساب InstaPay بنجاح!' : 'Store settings & InstaPay account updated successfully!');
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل حفظ الإعدادات' : 'Failed to save settings'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveSubmission = async (submission: any) => {
    try {
      setIsLoading(true);
      await api.storefront.approveSubmissionPayment(submission.id);
      setSuccessMsg(isAr ? 'تم اعتماد تحويل InstaPay وإصدار سند القبض المحاسبي وقيد اليومية بنجاح!' : 'InstaPay transfer approved & payment voucher created successfully!');
      setSelectedSubmissionForReview(null);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل اعتماد الدفعة' : 'Failed to approve payment'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectSubmission = async () => {
    if (!selectedSubmissionForReview || !submissionRejectReason.trim()) {
      alert(isAr ? 'يرجى إدخال سبب الرفض.' : 'Please enter rejection reason.');
      return;
    }
    try {
      setIsLoading(true);
      await api.storefront.rejectSubmissionPayment(selectedSubmissionForReview.id, submissionRejectReason);
      setSuccessMsg(isAr ? 'تم رفض التحويل وتسجيل السبب.' : 'Transfer rejected.');
      setSelectedSubmissionForReview(null);
      setSubmissionRejectReason('');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل رفض التحويل' : 'Failed to reject payment'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleActivateTheme = async (themeId: StorefrontThemeId) => {
    setIsLoading(true);
    try {
      const updated = { ...storeSettings, theme_id: themeId, is_store_enabled: true };
      const res = await api.storefront.updateSettings(updated);
      if (res?.store_settings) {
        setStoreSettings(res.store_settings);
      }
      setPreviewThemeId(themeId);
      setSuccessMsg(isAr ? `تم تفعيل ثيم ${THEME_OPTIONS.find(t => t.id === themeId)?.name_ar} ونشر المتجر بنجاح!` : `Theme ${themeId} activated & store published!`);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل تفعيل الثيم' : 'Failed to activate theme'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddToCart = (v: ProductVariant) => {
    setStoreCart((prev) => {
      const exist = prev.find((i) => i.variant.id === v.id);
      if (exist) {
        return prev.map((i) => (i.variant.id === v.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { variant: v, qty: 1 }];
    });
  };

  const handlePlaceStoreOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (storeCart.length === 0) return;

    try {
      const items = storeCart.map((i) => ({
        variant_id: i.variant.id,
        quantity: i.qty,
      }));

      const payload: any = {
        customer_name: custName || (isAr ? 'عميل المتجر' : 'Store Customer'),
        customer_phone: custPhone || '01000000000',
        shipping_address: custAddress || (isAr ? 'عنوان التوصيل' : 'Delivery Address'),
        city: custCity,
        payment_method: paymentMethod,
        items,
      };

      if (paymentMethod === 'instapay' && instapayRef) {
        payload.instapay_reference = instapayRef;
      }

      const res = await (api as any).request('/storefront/order', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res?.order) {
        setOrders((prev) => [res.order, ...prev]);
        setSuccessMsg(
          isAr
            ? `تم تسجيل طلب الشراء بنجاح برقم: ${res.order.order_number} ${paymentMethod === 'instapay' ? '(بانتظار مراجعة تحويل InstaPay)' : '(الدفع عند الاستلام)'}`
            : `Order placed successfully! Ref: ${res.order.order_number}`
        );
      }

      setStoreCart([]);
      setIsCheckoutOpen(false);
      setCustName('');
      setCustPhone('');
      setCustAddress('');
      setInstapayRef('');
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'فشل تسجيل الطلب بالمتجر' : 'Failed to place store order'));
    }
  };

  const cartSubtotal = storeCart.reduce((sum, item) => {
    const price = Number(item.variant.retail_price) > 0 ? Number(item.variant.retail_price) : 250;
    return sum + price * item.qty;
  }, 0);

  const activeThemeMeta = THEME_OPTIONS.find((t) => t.id === (activeSubTab === 'preview' ? previewThemeId : storeSettings.theme_id)) || THEME_OPTIONS[0];

  return (
    <div className="space-y-6">
      {/* ─── Ultra-Modern Hero Header & Control Center (#7F1625 & #000000) ─── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#000000] via-[#180508] to-[#000000] border border-[#7F1625]/40 p-6 md:p-8 text-white shadow-2xl">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#7F1625]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-[#9E2A3B]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7F1625]/30 border border-[#7F1625]/50 text-[#ff8ba0] text-xs font-bold tracking-wide backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-[#ff4d6d] animate-pulse" />
              {isAr ? 'المتجر الإلكتروني وهوية المصنع • ثيمات واستوديو التصميم' : 'Digital Storefront & Themes • Live'}
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#7F1625] flex items-center justify-center shadow-lg shadow-[#7F1625]/50">
                <Store className="w-5 h-5 text-white" />
              </div>
              {isAr ? 'المتجر الإلكتروني ومحرر ثيمات المصنع' : 'Storefront & Theme Studio'}
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
              {isAr
                ? 'إدارة المتجر الإلكتروني، 4 عائلات ثيمات احترافية، استوديو التخصيص، شحن وتتبع الطلبات، ومراجعة تحويلات InstaPay.'
                : 'Manage branded factory storefront, 4 theme families, COD & InstaPay payment audit, and real-time inventory sync.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                const targetSlug =
                  (storeSettings as any)?.slug ||
                  (storeSettings as any)?.subdomain ||
                  (storeSettings as any)?.code ||
                  api.auth.getStoredTenant()?.subdomain ||
                  api.auth.getStoredTenant()?.code ||
                  'qa-delta';
                window.open(`#/store/${targetSlug}`, '_blank');
              }}
              className="px-4 py-2.5 rounded-xl bg-[#7F1625] hover:bg-[#961b2c] text-white text-xs font-black shadow-lg shadow-[#7F1625]/40 transition-all flex items-center gap-2 active:scale-95 border border-[#ff4d6d]/30"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{isAr ? 'فتح المتجر الإلكتروني للعملاء' : 'Open Public Store'}</span>
            </button>

            <button
              onClick={() => window.open('#/store/track', '_blank')}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition-all flex items-center gap-1.5 backdrop-blur-md"
            >
              <Truck className="w-4 h-4 text-[#ff8ba0]" />
              <span>{isAr ? 'تتبع طلبات العملاء' : 'Track Orders'}</span>
            </button>

            <button
              onClick={loadData}
              disabled={isLoading}
              title={isAr ? 'تحديث البيانات' : 'Refresh'}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-all backdrop-blur-md"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#ff8ba0]' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic KPI Cards Bento-Grid (#7F1625 & #000000) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0a0204]/90 border border-slate-200/80 dark:border-[#2d080e] shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#7F1625] rounded-r" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {isAr ? 'إجمالي طلبات المتجر' : 'Total Store Orders'}
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tracking-tight">{orders.length}</p>
              <span className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-1 inline-block">
                {orders.filter((o) => o.payment_status === 'pending_review').length} {isAr ? 'تحويل InstaPay بانتظار الاعتماد' : 'InstaPay pending review'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#7F1625]/10 border border-[#7F1625]/20 flex items-center justify-center text-[#7F1625] dark:text-[#ff8ba0] group-hover:scale-110 transition-transform">
              <Store className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0a0204]/90 border border-slate-200/80 dark:border-[#2d080e] shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-emerald-500 rounded-r" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {isAr ? 'مبيعات المتجر المحققة' : 'Verified Online Sales'}
              </p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tracking-tight">
                {orders
                  .filter((o) => o.status !== 'cancelled')
                  .reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0)
                  .toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-bold mt-1 inline-block">
                {orders.filter((o) => o.status === 'delivered').length} {isAr ? 'طلب مكتمل ومسلّم' : 'delivered orders'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0a0204]/90 border border-slate-200/80 dark:border-[#2d080e] shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#7F1625] rounded-r" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {isAr ? 'الثيم المعتمد حالياً' : 'Active Store Theme'}
              </p>
              <p className="text-lg font-black text-[#7F1625] dark:text-[#ff8ba0] mt-1 flex items-center gap-1.5 tracking-tight">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: activeThemeMeta.color }} />
                {isAr ? activeThemeMeta.name_ar.split('(')[0] : activeThemeMeta.name_en}
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-bold mt-1 inline-block">
                {isAr ? '4 عائلات تصميم متاحة' : '4 theme families ready'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#7F1625]/10 border border-[#7F1625]/20 flex items-center justify-center text-[#7F1625] dark:text-[#ff8ba0] group-hover:scale-110 transition-transform">
              <Palette className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0a0204]/90 border border-slate-200/80 dark:border-[#2d080e] shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-blue-500 rounded-r" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {isAr ? 'حسابات وتجار الجملة (B2B)' : 'Wholesale Trade Accounts'}
              </p>
              <p className="text-base font-black text-blue-600 dark:text-blue-400 mt-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                {wholesaleApplications.filter((a) => a.status === 'approved').length} {isAr ? 'تاجر معتمد' : 'Approved Merchants'}
              </p>
              <span className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-1 inline-block">
                {wholesaleApplications.filter((a) => a.status === 'pending').length} {isAr ? 'طلب اعتماد قيد المراجعة' : 'Pending review'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Luxury Segmented Pill Tab Bar (#7F1625 & #000000) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 bg-slate-100 dark:bg-[#0a0204] rounded-2xl border border-slate-200/80 dark:border-[#2d080e]">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'orders', icon: Truck, labelAr: 'إدارة الطلبات والشحن', labelEn: 'Store Orders', count: orders.length },
            { id: 'wholesale_applications', icon: Building2, labelAr: 'اعتمادات تجار الجملة', labelEn: 'Wholesale Trade Accounts', count: wholesaleApplications.length, highlight: wholesaleApplications.filter((a) => a.status === 'pending').length },
            { id: 'design_studio', icon: Sparkles, labelAr: 'استوديو التصميم ومحرر المتجر', labelEn: 'Design Studio & Themes', count: null, badge: 'STUDIO' },
            { id: 'themes', icon: Palette, labelAr: 'ثيمات وهوية المتجر (4 ثيمات)', labelEn: 'Theme Architecture (4 Themes)', count: 4 },
            { id: 'preview', icon: Eye, labelAr: 'معاينة متجر المصنع المباشر', labelEn: 'Live Storefront Preview', count: null },
            { id: 'pending_payments', icon: ShieldCheck, labelAr: 'مراجعة تحويلات إنستاباي', labelEn: 'Audit InstaPay Payments', count: pendingPayments.length, highlight: pendingPayments.length },
            { id: 'settings', icon: Settings, labelAr: 'إعدادات InstaPay والدفع', labelEn: 'InstaPay & Settings', count: null },
          ].map((tab) => {
            const isActive = activeSubTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                {tab.badge && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-[#ff4d6d]/20 text-[#ff4d6d]">
                    {tab.badge}
                  </span>
                )}
                {tab.highlight && tab.highlight > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#ff4d6d] text-white animate-pulse">
                    {tab.highlight}
                  </span>
                ) : tab.count !== null ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
          <RefreshCw className={`w-3.5 h-3.5 me-1.5 ${isLoading ? 'animate-spin' : ''}`} />
          {isAr ? 'تحديث' : 'Refresh'}
        </Button>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-lg text-rose-800 dark:text-rose-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-lg text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 0. DESIGN STUDIO (BATCH 9) */}
      {activeSubTab === 'design_studio' && (
        <StorefrontDesignStudio
          lang={lang}
          onNavigateToLiveStore={(preview) => {
            const targetSlug =
              (storeSettings as any)?.slug ||
              (storeSettings as any)?.subdomain ||
              (storeSettings as any)?.code ||
              api.auth.getStoredTenant()?.subdomain ||
              api.auth.getStoredTenant()?.code ||
              'qa-delta';
            window.open(`#/store/${targetSlug}${preview ? '?preview=1' : ''}`, '_blank');
          }}
          onBackToOrders={() => setActiveSubTab('orders')}
        />
      )}

      {/* 1. ORDERS VIEW */}
      {activeSubTab === 'orders' && (
        <Card className="bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">
                {isAr ? 'طلبات المتجر الإلكتروني ومسار مراجعة المدفوعات' : 'Incoming E-Commerce Store Orders'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr ? 'دعم الدفع عند الاستلام (COD) وتحويلات InstaPay مع تدقيق بشري صارم بدون أي اعتماد تلقائي من الصور' : 'COD and InstaPay manual review with strict financial audit trail'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                {orders.length} {isAr ? 'طلب إجمالي' : 'Orders'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-start text-sm min-w-[1150px]">
              <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3 text-start whitespace-nowrap min-w-[130px]">{isAr ? 'رقم الطلب' : 'Order #'}</th>
                  <th className="p-3 text-start whitespace-nowrap min-w-[160px]">{isAr ? 'العميل' : 'Customer'}</th>
                  <th className="p-3 text-start min-w-[200px]">{isAr ? 'العنوان' : 'Address'}</th>
                  <th className="p-3 text-start whitespace-nowrap min-w-[100px]">{isAr ? 'طريقة الدفع' : 'Payment'}</th>
                  <th className="p-3 text-start whitespace-nowrap min-w-[150px]">{isAr ? 'حالة الدفع' : 'Payment Status'}</th>
                  <th className="p-3 text-start whitespace-nowrap min-w-[110px]">{isAr ? 'الإجمالي' : 'Total'}</th>
                  <th className="p-3 text-start whitespace-nowrap min-w-[140px]">{isAr ? 'حالة الشحن' : 'Shipping Status'}</th>
                  <th className="p-3 text-center whitespace-nowrap min-w-[260px]">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400 text-sm">
                      {isAr ? 'لا توجد طلبات متجر إلكتروني حالياً' : 'No store orders found'}
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white font-mono whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{o.order_number}</span>
                          {o.order_type === 'wholesale' ? (
                            <span className="bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 text-[10px] font-bold px-1.5 py-0.5 rounded">
                              {isAr ? 'جملة' : 'B2B'}
                            </span>
                          ) : (
                            <span className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px] px-1.5 py-0.5 rounded">
                              {isAr ? 'قطاعي' : 'Retail'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 min-w-[160px]">
                        <p className="font-medium text-slate-900 dark:text-white">{o.customer_name}</p>
                        <p className="text-xs text-slate-400 font-mono">{o.customer_phone}</p>
                      </td>
                      <td className="p-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                        {o.city} - {o.shipping_address}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {o.payment_method === 'instapay' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                            <QrCode className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                            InstaPay
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            COD
                          </span>
                        )}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {o.payment_method === 'instapay' ? (
                          o.payment_status === 'verified_paid' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                              {isAr ? 'معتمد ومؤكد ✓' : 'Verified Paid'}
                            </span>
                          ) : o.payment_status === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300" title={o.payment_rejection_reason}>
                              <Ban className="w-3.5 h-3.5 text-rose-600" />
                              {isAr ? 'مرفوض ✗' : 'Rejected'}
                            </span>
                          ) : (
                            <div className="flex flex-col gap-1 items-start">
                              <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 animate-pulse border border-amber-200 dark:border-amber-800/60">
                                {o.payment_status === 'pending_review' ? (isAr ? 'بانتظار المراجعة' : 'Pending Review') : (isAr ? 'بانتظار التحويل' : 'Pending Payment')}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedOrderForReview(o)}
                                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-0.5"
                              >
                                <span>{isAr ? 'تدقيق واعتماد التحويل' : 'Audit & Approve'}</span>
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {isAr ? 'تحصيل عند التسليم' : 'Collect on Delivery'}
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {Number(o.total_amount).toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {o.status === 'new' && <Badge variant="warning">{isAr ? 'طلب جديد' : 'New'}</Badge>}
                        {o.status === 'confirmed' && <Badge variant="info">{isAr ? 'مؤكد وموافق عليه' : 'Confirmed'}</Badge>}
                        {o.status === 'preparing' && <Badge variant="brand">{isAr ? 'جاري التجهيز بالمصنع' : 'Preparing'}</Badge>}
                        {o.status === 'shipped' && <Badge variant="brand">{isAr ? 'تم الشحن' : 'Shipped'}</Badge>}
                        {o.status === 'delivered' && <Badge variant="success">{isAr ? 'مسلّم للعميل ✓' : 'Delivered'}</Badge>}
                        {o.status === 'cancelled' && <Badge variant="danger">{isAr ? 'ملغي' : 'Cancelled'}</Badge>}
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-2">
                          {/* 1. Quick WhatsApp Communication Button */}
                          <button
                            type="button"
                            onClick={() => handleSendOrderWhatsApp(o)}
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 transition shrink-0"
                            title={isAr ? 'إرسال رقم الطلب ورابط التتبع للعميل عبر واتساب' : 'Send Order & Tracking Link via WhatsApp'}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>

                          {/* 2. Direct InstaPay Audit Action (only when not yet verified) */}
                          {o.payment_method === 'instapay' && o.payment_status !== 'verified_paid' && (
                            <button
                              type="button"
                              onClick={() => setSelectedOrderForReview(o)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900 border border-amber-300 dark:border-amber-700/60 transition shadow-xs shrink-0"
                              title={isAr ? 'تدقيق إيصال التحويل واعتماد الدفع' : 'Review Receipt & Verify Payment'}
                            >
                              <CheckCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              <span>{isAr ? 'اعتماد الدفع' : 'Verify'}</span>
                            </button>
                          )}

                          {/* 3. Sequential Status Progression Buttons - Clean Single Step */}
                          {o.status === 'new' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateOrderStatus(o.id, 'confirmed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 transition shadow-xs shrink-0"
                              title={isAr ? 'الموافقة على الطلب وتأكيده للعميل' : 'Confirm Order'}
                            >
                              <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                              <span>{isAr ? 'موافقة وتأكيد' : 'Confirm'}</span>
                            </button>
                          )}

                          {o.status === 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateOrderStatus(o.id, 'preparing')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 dark:hover:bg-purple-900 border border-purple-200 dark:border-purple-800 transition shadow-xs shrink-0"
                              title={isAr ? 'بدء سحب وتجهيز الطلب بالمستودع' : 'Prepare Order'}
                            >
                              <Package className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                              <span>{isAr ? 'بدء التجهيز' : 'Prepare'}</span>
                            </button>
                          )}

                          {o.status === 'preparing' && (
                            <button
                              type="button"
                              disabled={o.payment_method === 'instapay' && o.payment_status !== 'verified_paid'}
                              title={o.payment_method === 'instapay' && o.payment_status !== 'verified_paid' ? (isAr ? 'يجب اعتماد تحويل إنستاباي أولاً قبل الشحن' : 'Must verify InstaPay before shipping') : (isAr ? 'تسليم الشحنة لشركة الشحن والتوزيع' : 'Handover to Shipping')}
                              onClick={() => handleUpdateOrderStatus(o.id, 'shipped')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition shadow-xs shrink-0 ${
                                o.payment_method === 'instapay' && o.payment_status !== 'verified_paid'
                                  ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-60'
                                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20'
                              }`}
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>{isAr ? 'خروج للشحن' : 'Ship'}</span>
                            </button>
                          )}

                          {o.status === 'shipped' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateOrderStatus(o.id, 'delivered')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 transition shadow-xs shrink-0"
                              title={isAr ? 'تأكيد استلام العميل للشحنة بنجاح' : 'Confirm Delivered'}
                            >
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{isAr ? 'تأكيد التسليم' : 'Deliver'}</span>
                            </button>
                          )}

                          {/* 4. Order Cancellation Button */}
                          {o.status !== 'cancelled' && o.status !== 'delivered' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateOrderStatus(o.id, 'cancelled')}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition shrink-0"
                              title={isAr ? 'إلغاء الطلب' : 'Cancel Order'}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 1.5. WHOLESALE TRADE APPLICATIONS VIEW */}
      {activeSubTab === 'wholesale_applications' && (
        <Card className="bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-primary" />
                <span>{isAr ? 'طلبات اعتمادات حسابات تجار الجملة والشركات (B2B)' : 'Wholesale Merchant Trade Applications'}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'مراجعة وتدقيق بيانات الشركات والمحلات لمنحهم صلاحيات شراء الجملة والأسعار التفضيلية وجداول الخصم حسب الكميات.'
                  : 'Review commercial registrations, tax IDs, and approve trade accounts for volume-tiered pricing.'}
              </p>
            </div>

            {/* Filter pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
              {[
                { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                { id: 'pending', labelAr: 'قيد المراجعة', labelEn: 'Pending' },
                { id: 'approved', labelAr: 'معتمد', labelEn: 'Approved' },
                { id: 'rejected', labelAr: 'مرفوض', labelEn: 'Rejected' },
                { id: 'suspended', labelAr: 'موقوف', labelEn: 'Suspended' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setWholesaleFilter(f.id as any)}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    wholesaleFilter === f.id
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isAr ? f.labelAr : f.labelEn}
                  {f.id === 'pending' && wholesaleApplications.filter((a) => a.status === 'pending').length > 0 && (
                    <span className="ms-1 px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px]">
                      {wholesaleApplications.filter((a) => a.status === 'pending').length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3 text-start">{isAr ? 'الشركة / المحل' : 'Company Name'}</th>
                  <th className="p-3 text-start">{isAr ? 'المسؤول والتواصل' : 'Contact Person'}</th>
                  <th className="p-3 text-start">{isAr ? 'نوع النشاط' : 'Business Type'}</th>
                  <th className="p-3 text-start">{isAr ? 'المدينة / العنوان' : 'Location'}</th>
                  <th className="p-3 text-start">{isAr ? 'السجل / الضريبي' : 'CR / Tax ID'}</th>
                  <th className="p-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="p-3 text-start">{isAr ? 'تاريخ التقديم' : 'Date'}</th>
                  <th className="p-3 text-center">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {(() => {
                  const filtered = wholesaleApplications.filter(
                    (app) => wholesaleFilter === 'all' || app.status === wholesaleFilter
                  );
                  if (filtered.length === 0) {
                    return (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400 text-sm">
                          {isAr ? 'لا توجد طلبات اعتماد مطابقة لهذا الفلتر' : 'No wholesale applications match'}
                        </td>
                      </tr>
                    );
                  }
                  return filtered.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-4 h-4 text-primary shrink-0" />
                          <span>{app.company_name}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{app.contact_person}</div>
                        <div className="text-slate-400 font-mono text-[11px]">{app.customer?.phone || app.phone}</div>
                        <div className="text-slate-400 text-[11px]">{app.customer?.email || app.email}</div>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-medium text-[11px]">
                          {app.business_type === 'retail_store'
                            ? (isAr ? 'محل تجزئة' : 'Retail')
                            : app.business_type === 'chain_stores'
                            ? (isAr ? 'سلسلة متاجر' : 'Chain')
                            : app.business_type === 'wholesale_distributor'
                            ? (isAr ? 'موزع جملة' : 'Distributor')
                            : app.business_type === 'corporate_buyer'
                            ? (isAr ? 'توريدات / يونيفورم' : 'Corporate')
                            : app.business_type === 'online_store'
                            ? (isAr ? 'متجر إلكتروني' : 'Online Store')
                            : app.business_type}
                        </span>
                      </td>
                      <td className="p-3 text-[11px] max-w-xs truncate">
                        <span className="font-bold">{app.city || '---'}</span>
                        {app.address && <span className="text-slate-400 block truncate">{app.address}</span>}
                      </td>
                      <td className="p-3 font-mono text-[11px]">
                        <div>CR: {app.commercial_register || '---'}</div>
                        <div>TAX: {app.tax_id || '---'}</div>
                      </td>
                      <td className="p-3">
                        {app.status === 'pending' && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 animate-pulse">
                            {isAr ? 'قيد المراجعة' : 'Pending'}
                          </span>
                        )}
                        {app.status === 'approved' && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                            {isAr ? 'معتمد ✓' : 'Approved'}
                          </span>
                        )}
                        {app.status === 'rejected' && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300" title={app.rejection_reason}>
                            {isAr ? 'مرفوض ✗' : 'Rejected'}
                          </span>
                        )}
                        {app.status === 'suspended' && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300" title={app.suspension_reason}>
                            {isAr ? 'موقوف مؤقتاً' : 'Suspended'}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-slate-400 font-mono text-[11px]">
                        {app.created_at ? new Date(app.created_at).toLocaleDateString() : '---'}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-2"
                            onClick={() => setSelectedAppDetails(app)}
                          >
                            <Eye className="w-3.5 h-3.5 me-1" />
                            {isAr ? 'تفاصيل' : 'Details'}
                          </Button>

                          {app.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                variant="primary"
                                className="text-xs h-7 bg-emerald-600 hover:bg-emerald-700 px-2"
                                onClick={() => handleApproveWholesale(app.id)}
                              >
                                <Check className="w-3.5 h-3.5 me-1" />
                                {isAr ? 'اعتماد' : 'Approve'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs h-7 text-rose-600 border-rose-300 px-2"
                                onClick={() => {
                                  setSelectedAppForAction(app);
                                  setActionType('reject');
                                  setAppActionReason('');
                                }}
                              >
                                <X className="w-3.5 h-3.5 me-1" />
                                {isAr ? 'رفض' : 'Reject'}
                              </Button>
                            </>
                          )}

                          {app.status === 'approved' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 text-amber-600 border-amber-300 px-2"
                              onClick={() => {
                                setSelectedAppForAction(app);
                                setActionType('suspend');
                                setAppActionReason('');
                              }}
                            >
                              <Ban className="w-3.5 h-3.5 me-1" />
                              {isAr ? 'إيقاف' : 'Suspend'}
                            </Button>
                          )}

                          {(app.status === 'suspended' || app.status === 'rejected') && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 text-emerald-600 border-emerald-300 px-2"
                              onClick={() => handleReactivateWholesale(app.id)}
                            >
                              <RefreshCw className="w-3.5 h-3.5 me-1" />
                              {isAr ? 'تفعيل' : 'Reactivate'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 2. THEMES & BRANDING VIEW */}
      {activeSubTab === 'themes' && (
        <div className="space-y-6">
          <div className="p-4 bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl text-white shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/20 text-white">
                {isAr ? 'معمارية الثيمات المتقدمة (Theme Architecture)' : 'Storefront Theme Families'}
              </span>
              <h2 className="text-xl font-bold mt-1.5">
                {isAr ? '4 عائلات تصميم مخصصة للمصانع والماركات التجارية' : '4 Branded Theme Families Over Shared Catalog'}
              </h2>
              <p className="text-xs text-white/80 mt-1 max-w-2xl">
                {isAr
                  ? 'ثيمات عرض منفصلة تماماً مع مشاركة البيانات والمخزون وحسابات التكاليف والرواتب بدون أي تكرار لقواعد البيانات.'
                  : 'Independent presentation templates over shared tenant inventory, orders, and costing logic.'}
              </p>
            </div>
            <Button
              variant="outline"
              className="bg-white/10 hover:bg-white/20 text-white border-white/30"
              onClick={() => setActiveSubTab('preview')}
            >
              <Eye className="w-4 h-4 me-1.5" />
              {isAr ? 'معاينة حية للمتجر' : 'Live Preview'}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {THEME_OPTIONS.map((theme) => {
              const IconComp = theme.icon;
              const isCurrent = storeSettings.theme_id === theme.id;

              return (
                <Card
                  key={theme.id}
                  className={`p-5 transition-all border-2 relative overflow-hidden ${
                    isCurrent
                      ? 'border-primary ring-2 ring-primary/20 bg-primary/5 dark:bg-primary/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {isCurrent && (
                    <div className="absolute top-3 end-3 px-2.5 py-0.5 rounded-full bg-primary text-white text-xs font-bold flex items-center gap-1 shadow-sm">
                      <Check className="w-3.5 h-3.5" />
                      {isAr ? 'الثيم المعتمد حالياً' : 'Active Theme'}
                    </div>
                  )}

                  <div className="flex items-start gap-4">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md flex-shrink-0"
                      style={{ backgroundColor: theme.color }}
                    >
                      <IconComp className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 dark:text-white text-base">
                          {isAr ? theme.name_ar : theme.name_en}
                        </h4>
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                          {isAr ? theme.badge_ar : theme.badge_en}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                        {isAr ? theme.desc_ar : theme.desc_en}
                      </p>

                      {/* Palette Preview */}
                      <div className="flex items-center gap-2 mt-4">
                        <span className="text-xs text-slate-400">{isAr ? 'اللوحة اللونية:' : 'Palette:'}</span>
                        <div className="flex items-center gap-1">
                          <span className="w-4 h-4 rounded-full border border-white/40 shadow-xs" style={{ backgroundColor: theme.color }} />
                          <span className="w-4 h-4 rounded-full border border-white/40 shadow-xs" style={{ backgroundColor: theme.accent }} />
                          <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 shadow-xs bg-slate-100 dark:bg-slate-800" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPreviewThemeId(theme.id);
                        setActiveSubTab('preview');
                      }}
                    >
                      <Eye className="w-3.5 h-3.5 me-1" />
                      {isAr ? 'معاينة الثيم أولاً' : 'Preview First'}
                    </Button>

                    <Button
                      size="sm"
                      variant={isCurrent ? 'outline' : 'primary'}
                      disabled={isCurrent || isLoading}
                      onClick={() => handleActivateTheme(theme.id)}
                    >
                      {isCurrent ? (isAr ? 'مفعّل بالفعل' : 'Active') : (isAr ? 'تفعيل واعتماد الثيم' : 'Activate Theme')}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. LIVE PREVIEW VIEW */}
      {activeSubTab === 'preview' && (
        <div className="space-y-6">
          {/* Preview Controls Bar */}
          <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {isAr ? 'تبديل المعاينة الحية:' : 'Previewing Theme:'}
              </span>
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setPreviewThemeId(t.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                    previewThemeId === t.id
                      ? 'bg-primary text-white shadow-xs font-bold'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {isAr ? t.name_ar.split('(')[0] : t.name_en}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => handleActivateTheme(previewThemeId)}
                disabled={storeSettings.theme_id === previewThemeId}
              >
                <Check className="w-3.5 h-3.5 me-1" />
                {storeSettings.theme_id === previewThemeId
                  ? (isAr ? 'معتمد رسمياً' : 'Current Theme')
                  : (isAr ? `تفعيل ثيم ${THEME_OPTIONS.find(t => t.id === previewThemeId)?.name_ar.split('(')[0]}` : 'Activate This Theme')}
              </Button>
            </div>
          </div>

          {/* DYNAMIC STOREFRONT PREVIEW CONTAINER ACCORDING TO PREVIEW THEME */}
          <div
            className={`rounded-2xl p-6 transition-all shadow-md ${
              previewThemeId === 'modern_fashion'
                ? 'bg-gradient-to-r from-sky-600 to-blue-700 text-white'
                : previewThemeId === 'kids_baby'
                ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-400 text-white'
                : previewThemeId === 'premium_brand'
                ? 'bg-gradient-to-r from-zinc-950 via-neutral-900 to-zinc-900 text-amber-400 border border-amber-500/30'
                : 'bg-gradient-to-r from-blue-900 via-slate-900 to-indigo-950 text-white'
            }`}
          >
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/20 text-white">
                  {isAr ? storeSettings.store_name : 'Factory Direct Store'}
                </span>
                <h2 className="text-2xl font-black mt-2">
                  {storeSettings.banner_title || (isAr ? 'أرقى منتجات الملابس مباشرة من المصنع' : 'Premium Garments Direct From Factory')}
                </h2>
                <p className="text-sm opacity-90 mt-1 max-w-2xl">
                  {storeSettings.banner_subtitle || (isAr ? 'خامات قطنية 100% وأسعار الجملة والتجزئة.' : 'Export quality, pure Egyptian cotton.')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="bg-white/10 hover:bg-white/20 text-white border-white/30"
                  onClick={() => setIsCheckoutOpen(true)}
                >
                  <ShoppingBag className="w-4 h-4 me-1.5" />
                  {isAr ? `سلة الشراء (${storeCart.length})` : `Cart (${storeCart.length})`}
                </Button>
              </div>
            </div>
          </div>

          {/* Dynamic Product Grid with Theme-Specific Card Styling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {variants.map((v) => {
              const price = Number(v.retail_price) > 0 ? Number(v.retail_price) : 250;

              return (
                <Card
                  key={v.id}
                  className={`p-4 shadow-sm transition-all flex flex-col justify-between ${
                    previewThemeId === 'modern_fashion'
                      ? 'bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 hover:shadow-lg rounded-xl'
                      : previewThemeId === 'kids_baby'
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 border-2 border-amber-200 dark:border-amber-900/60 rounded-3xl hover:scale-[1.02]'
                      : previewThemeId === 'premium_brand'
                      ? 'bg-zinc-900 border border-amber-500/20 text-zinc-100 hover:border-amber-500/50 rounded-lg shadow-md'
                      : 'bg-white dark:bg-[#0f1523]/90 border border-blue-200 dark:border-blue-900 rounded-md'
                  }`}
                >
                  <div>
                    <div
                      className={`h-36 flex items-center justify-center mb-3 relative overflow-hidden ${
                        previewThemeId === 'kids_baby'
                          ? 'rounded-2xl bg-amber-100/70 dark:bg-amber-900/30 text-amber-500'
                          : previewThemeId === 'premium_brand'
                          ? 'rounded-md bg-zinc-800 text-amber-400'
                          : 'rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      <Package className="w-12 h-12 stroke-[1.2]" />
                      {previewThemeId === 'wholesale_uniform' && (
                        <span className="absolute top-2 start-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white">
                          MOQ: 24 pcs
                        </span>
                      )}
                      {previewThemeId === 'kids_baby' && (
                        <span className="absolute top-2 start-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                          {isAr ? '100% قطن آمن' : '100% Safe Cotton'}
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-sm line-clamp-1">
                      {v.garment_model?.name || v.sku}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <span>{v.size?.name || v.size_name || 'L'}</span>
                      <span>•</span>
                      <span>{v.color?.name || v.color_name || 'Navy'}</span>
                    </div>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">SKU: {v.sku}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'السعر' : 'Price'}</span>
                      <span className="font-bold text-base text-primary">
                        {price.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                      </span>
                    </div>
                    <Button size="sm" onClick={() => handleAddToCart(v)}>
                      <ShoppingBag className="w-3.5 h-3.5 me-1" />
                      {isAr ? 'أضف للسلة' : 'Add'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Checkout Modal */}
          <Modal
            isOpen={isCheckoutOpen}
            onClose={() => setIsCheckoutOpen(false)}
            title={isAr ? 'إتمام طلب الشراء من متجر المصنع' : 'Storefront Order Checkout'}
          >
            <form onSubmit={handlePlaceStoreOrder} className="space-y-4">
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {storeCart.length === 0 ? (
                  <p className="text-center py-6 text-sm text-slate-400">
                    {isAr ? 'سلة الشراء فارغة' : 'Your cart is empty'}
                  </p>
                ) : (
                  storeCart.map((i, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {i.variant.garment_model?.name || i.variant.sku}
                        </p>
                        <p className="text-slate-400">{i.variant.size?.name || 'L'} - {i.variant.color?.name || 'Color'} × {i.qty}</p>
                      </div>
                      <span className="font-bold text-primary">
                        {((Number(i.variant.retail_price) || 250) * i.qty).toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {storeCart.length > 0 && (
                <>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span>{isAr ? 'المجموع الفرعي:' : 'Subtotal:'}</span>
                      <span>{cartSubtotal.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>{isAr ? 'رسوم الشحن والتوصيل:' : 'Shipping:'}</span>
                      <span>{isAr ? '50 ج.م' : '50 EGP'}</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-800">
                      <span>{isAr ? 'الإجمالي النهائي:' : 'Total:'}</span>
                      <span className="text-primary">{(cartSubtotal + 50).toLocaleString()} {isAr ? 'ج.م' : 'EGP'}</span>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isAr ? 'اسم المستلم' : 'Full Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        placeholder={isAr ? 'سارة أحمد' : 'Sara Ahmed'}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {isAr ? 'رقم الهاتف' : 'Phone'}
                        </label>
                        <input
                          type="tel"
                          required
                          value={custPhone}
                          onChange={(e) => setCustPhone(e.target.value)}
                          placeholder="01012345678"
                          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {isAr ? 'المدينة' : 'City'}
                        </label>
                        <input
                          type="text"
                          required
                          value={custCity}
                          onChange={(e) => setCustCity(e.target.value)}
                          placeholder={isAr ? 'القاهرة' : 'Cairo'}
                          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isAr ? 'عنوان التوصيل بالتفصيل' : 'Delivery Address'}
                      </label>
                      <input
                        type="text"
                        required
                        value={custAddress}
                        onChange={(e) => setCustAddress(e.target.value)}
                        placeholder={isAr ? 'شارع عباس العقاد، عمارة 14، الدور 3' : 'Street, Building #'}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* Payment Method Selector */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        {isAr ? 'طريقة الدفع' : 'Payment Method'}
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label
                          className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-xs transition-all ${
                            paymentMethod === 'cod'
                              ? 'border-primary bg-primary/10 text-primary font-bold'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <input
                            type="radio"
                            name="pay_method"
                            value="cod"
                            checked={paymentMethod === 'cod'}
                            onChange={() => setPaymentMethod('cod')}
                            className="text-primary"
                          />
                          <span>{isAr ? 'الدفع عند الاستلام (COD)' : 'Cash on Delivery (COD)'}</span>
                        </label>

                        <label
                          className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-xs transition-all ${
                            paymentMethod === 'instapay'
                              ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-bold'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <input
                            type="radio"
                            name="pay_method"
                            value="instapay"
                            checked={paymentMethod === 'instapay'}
                            onChange={() => setPaymentMethod('instapay')}
                            className="text-purple-600"
                          />
                          <span>{isAr ? 'تحويل InstaPay' : 'InstaPay Transfer'}</span>
                        </label>
                      </div>
                    </div>

                    {/* InstaPay Info Box in Checkout */}
                    {paymentMethod === 'instapay' && (
                      <div className="p-3 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-lg text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-purple-900 dark:text-purple-200">
                            {isAr ? 'معرف InstaPay الخاص بالمصنع:' : 'Factory InstaPay IPA:'}
                          </span>
                          <span className="font-mono bg-purple-200 dark:bg-purple-900 px-2 py-0.5 rounded text-purple-950 dark:text-purple-100 font-bold">
                            {storeSettings.instapay_handle || 'factory@instapay'}
                          </span>
                        </div>
                        <p className="text-purple-700 dark:text-purple-300 text-[11px]">
                          {storeSettings.instapay_instructions || (isAr ? 'حول المبلغ عبر InstaPay ثم اكتب رقم المعاملة المرجعي هنا:' : 'Transfer via InstaPay and enter reference number:')}
                        </p>
                        <input
                          type="text"
                          required
                          value={instapayRef}
                          onChange={(e) => setInstapayRef(e.target.value)}
                          placeholder={isAr ? 'رقم العملية المرجعي (مثال: IP-987654321)' : 'Transaction Reference (e.g. IP-987654321)'}
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 rounded text-slate-900 dark:text-white"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setIsCheckoutOpen(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button type="submit" disabled={storeCart.length === 0}>
                  {isAr ? 'تأكيد وإرسال الطلب' : 'Place Order'}
                </Button>
              </div>
            </form>
          </Modal>

      {/* SUBMISSION REJECTION MODAL */}
      <Modal
        isOpen={Boolean(selectedSubmissionForReview)}
        onClose={() => setSelectedSubmissionForReview(null)}
        title={isAr ? 'رفض تحويل إنستاباي' : 'Reject InstaPay Transfer'}
      >
        <div className="space-y-4">
          <p className="text-xs text-rose-600 dark:text-rose-400">
            {isAr
              ? 'سبب الرفض إلزامي وسيتم إخطار العميل به عبر شاشة تتبع الطلب.'
              : 'Rejection reason is mandatory and will be displayed on order tracking.'}
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'سبب الرفض *' : 'Rejection Reason *'}
            </label>
            <textarea
              rows={3}
              value={submissionRejectReason}
              onChange={(e) => setSubmissionRejectReason(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              placeholder={isAr ? 'مثال: رقم العملية غير مطابق لكشف حساب البنك أو المبلغ ناقص' : 'e.g. Reference number not found in bank statement or incorrect amount'}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedSubmissionForReview(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={handleRejectSubmission}>
              {isAr ? 'تأكيد الرفض' : 'Confirm Rejection'}
            </Button>
          </div>
        </div>
      </Modal>
        </div>
      )}

      {/* 5. AUDIT INSTAPAY PAYMENTS VIEW (Batch 6) */}
      {activeSubTab === 'pending_payments' && (
        <div className="space-y-4">
          <Card className="p-4 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-purple-600" />
                  {isAr ? 'مراجعة وتدقيق تحويلات إنستاباي المعلقة' : 'Pending InstaPay Submissions Audit'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isAr
                    ? 'فحص إيصالات وتحويلات العملاء المباشرة لحساب إنستاباي الخاص بالمصنع، والاعتماد لإصدار سند قبض وقيد يومية متوازن.'
                    : 'Verify customer direct InstaPay transfers to factory account, approve to issue receipt voucher and balanced journal entry.'}
                </p>
              </div>
              <Badge variant="warning">
                {pendingPayments.length} {isAr ? 'بانتظار المراجعة' : 'pending review'}
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="py-3 px-4">{isAr ? 'العميل' : 'Customer'}</th>
                    <th className="py-3 px-4">{isAr ? 'الهاتف' : 'Phone'}</th>
                    <th className="py-3 px-4">{isAr ? 'المبلغ' : 'Amount'}</th>
                    <th className="py-3 px-4">{isAr ? 'المرجع / المعرف' : 'Reference / IPA'}</th>
                    <th className="py-3 px-4">{isAr ? 'تاريخ التحويل' : 'Transfer Time'}</th>
                    <th className="py-3 px-4">{isAr ? 'الإيصال' : 'Receipt'}</th>
                    <th className="py-3 px-4 text-center">{isAr ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {pendingPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        {isAr ? 'لا توجد تحويلات إنستاباي معلقة بانتظار المراجعة حالياً.' : 'No pending InstaPay submissions to review.'}
                      </td>
                    </tr>
                  ) : (
                    pendingPayments.map((sub: any) => (
                      <tr key={sub.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                          {sub.customer_name || sub.store_order?.customer_name || sub.storeOrder?.customer_name || (isAr ? 'عميل متجر' : 'Store Customer')}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                          {sub.customer_phone || sub.store_order?.customer_phone || sub.storeOrder?.customer_phone || '-'}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {(Number(sub.submitted_amount || sub.expected_amount || sub.amount) || 0).toLocaleString()} {sub.currency || 'EGP'}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          <span className="font-semibold text-purple-700 dark:text-purple-300">
                            {sub.transfer_reference || sub.sender_instapay_identifier || (isAr ? 'لم يحدد بعد' : 'Pending')}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {sub.transfer_time || sub.created_at?.slice(0, 16) || '-'}
                        </td>
                        <td className="py-3 px-4">
                          {sub.receipt_file_path || sub.receipt_path ? (
                            <a
                              href={sub.receipt_file_path || sub.receipt_path}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              {isAr ? 'عرض الإيصال' : 'View Receipt'}
                            </a>
                          ) : (
                            <span className="text-slate-400">{isAr ? 'لا يوجد ملف' : 'No file'}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              size="sm"
                              variant="primary"
                              className="text-xs h-7 bg-emerald-600 hover:bg-emerald-700"
                              onClick={() => handleApproveSubmission(sub)}
                              icon={<Check className="w-3.5 h-3.5" />}
                            >
                              {isAr ? 'اعتماد وسداد' : 'Approve'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 text-rose-600 border-rose-300"
                              onClick={() => {
                                setSelectedSubmissionForReview(sub);
                                setSubmissionRejectReason('');
                              }}
                              icon={<X className="w-3.5 h-3.5" />}
                            >
                              {isAr ? 'رفض' : 'Reject'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 4. SETTINGS & INSTAPAY VIEW */}
      {activeSubTab === 'settings' && (
        <Card className="p-6 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 shadow-sm max-w-3xl">
          <form onSubmit={handleSaveSettings} className="space-y-6">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                {isAr ? 'إعدادات متجر المصنع وبوابات الدفع' : 'Store Settings & Payment Gateways'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {isAr ? 'التحكم في إتاحة المتجر، بوابات الدفع المعتمدة، ومعلومات تحويل InstaPay.' : 'Configure store activation, supported gateways, and InstaPay instructions.'}
              </p>
            </div>

            {/* Online Store Status Card */}
            <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-sm font-black text-emerald-800 dark:text-emerald-300 block">
                  {isAr ? 'حالة إتاحة المتجر الإلكتروني للجمهور (Store Online Status)' : 'Online Store Public Availability'}
                </span>
                <span className="text-xs text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 block">
                  {storeSettings.is_store_enabled !== false
                    ? (isAr ? 'المتجر الإلكتروني متاح ومفعل للجمهور والعملاء لاستقبال طلبات الشراء.' : 'Store is currently ACTIVE and accessible to public shoppers.')
                    : (isAr ? 'المتجر مغلق حالياً أمام الجمهور (يمكن معاينته فقط من قبل إدارة المصنع).' : 'Store is currently CLOSED to the public (only factory preview active).')}
                </span>
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={storeSettings.is_store_enabled !== false}
                  onChange={(e) => setStoreSettings({ ...storeSettings, is_store_enabled: e.target.checked })}
                  className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {storeSettings.is_store_enabled !== false ? (isAr ? 'المتجر متاح (نشط)' : 'Store Enabled') : (isAr ? 'المتجر مغلق مؤقتاً' : 'Store Disabled')}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'اسم المتجر' : 'Store Name'}
                </label>
                <input
                  type="text"
                  value={storeSettings.store_name}
                  onChange={(e) => setStoreSettings({ ...storeSettings, store_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'اتجاه المتجر' : 'Layout Direction'}
                </label>
                <select
                  value={storeSettings.direction || 'rtl'}
                  onChange={(e) => setStoreSettings({ ...storeSettings, direction: e.target.value as 'rtl' | 'ltr' })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  <option value="rtl">{isAr ? 'من اليمين لليسار (RTL - عربي)' : 'RTL (Arabic)'}</option>
                  <option value="ltr">{isAr ? 'من اليسار لليمين (LTR - إنجليزي)' : 'LTR (English)'}</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                {isAr ? 'بوابات الدفع المقبولة' : 'Accepted Payment Methods'}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeSettings.allow_cod}
                    onChange={(e) => setStoreSettings({ ...storeSettings, allow_cod: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {isAr ? 'الدفع عند الاستلام (COD)' : 'Cash on Delivery (COD)'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {isAr ? 'تحصيل قيمة الطلب نقداً عند تسليم بضاعة المصنع للعميل' : 'Customer pays upon delivery'}
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-950/20 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeSettings.allow_instapay}
                    onChange={(e) => setStoreSettings({ ...storeSettings, allow_instapay: e.target.checked })}
                    className="rounded text-purple-600 focus:ring-purple-600 w-4 h-4"
                  />
                  <div>
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-200 block">
                      {isAr ? 'التحويل عبر InstaPay' : 'InstaPay Direct Transfer'}
                    </span>
                    <span className="text-[11px] text-purple-700 dark:text-purple-400">
                      {isAr ? 'تحويل بنكي فوري مع مراجعة بشرية قبل الشحن' : 'Instant bank transfer with manual review'}
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* InstaPay Configuration Fields */}
            {storeSettings.allow_instapay && (
              <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 space-y-4">
                <h5 className="font-bold text-purple-950 dark:text-purple-200 text-xs flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-purple-600" />
                  {isAr ? 'بيانات حساب InstaPay الخاص بالمصنع' : 'Factory InstaPay Account Details'}
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAr ? 'اسم صاحب الحساب البنكي' : 'Account Beneficiary Name'}
                    </label>
                    <input
                      type="text"
                      value={storeSettings.instapay_account_name || ''}
                      onChange={(e) => setStoreSettings({ ...storeSettings, instapay_account_name: e.target.value })}
                      placeholder={isAr ? "شركة الفا للملابس الجاهزة" : "Alpha Apparel Co."}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAr ? 'عنوان الدفع اللحظي (IPA) أو رقم الموبايل' : 'InstaPay Address (IPA) or Mobile'}
                    </label>
                    <input
                      type="text"
                      value={storeSettings.instapay_handle || ''}
                      onChange={(e) => setStoreSettings({ ...storeSettings, instapay_handle: e.target.value })}
                      placeholder="alpha@instapay"
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'تعليمات التحويل للعميل' : 'Customer Transfer Instructions'}
                  </label>
                  <textarea
                    rows={2}
                    value={storeSettings.instapay_instructions || ''}
                    onChange={(e) => setStoreSettings({ ...storeSettings, instapay_instructions: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end pt-3">
              <Button type="submit" disabled={isLoading}>
                {isAr ? 'حفظ التعديلات' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* INSTAPAY PAYMENT REVIEW MODAL */}
      <Modal
        isOpen={Boolean(selectedOrderForReview)}
        onClose={() => setSelectedOrderForReview(null)}
        title={isAr ? 'مراجعة وتدقيق تحويل InstaPay' : 'Audit InstaPay Transfer'}
      >
        {selectedOrderForReview && (
          <div className="space-y-4 text-xs">
            {/* Safety Warning Alert */}
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <ShieldCheck className="w-5 h-5 flex-shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-bold">
                  {isAr ? 'قاعدة الأمان المالي P0:' : 'Financial Audit Rule P0:'}
                </p>
                <p className="mt-0.5 text-[11px]">
                  {isAr
                    ? 'يمنع منعاً باتاً اعتماد التحويل بناء على صورة الإيصال فقط. يجب على المدير أو المحاسب فتح تطبيق البنك أو InstaPay والتأكد من استلام المبلغ الفعلي ومطابقة الرقم المرجعي.'
                    : 'Never approve transfer based solely on screenshot. Manually verify bank account balance and transaction reference match.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
              <div>
                <span className="text-slate-400 block">{isAr ? 'رقم الطلب:' : 'Order #:'}</span>
                <span className="font-bold text-slate-900 dark:text-white font-mono">{selectedOrderForReview.order_number}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'العميل:' : 'Customer:'}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedOrderForReview.customer_name} ({selectedOrderForReview.customer_phone})</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'المبلغ المستحق:' : 'Amount Due:'}</span>
                <span className="font-bold text-primary text-sm">{Number(selectedOrderForReview.total_amount).toLocaleString()} {isAr ? 'ج.م' : 'EGP'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'الرقم المرجعي (Reference):' : 'InstaPay Ref:'}</span>
                <span className="font-bold text-purple-700 dark:text-purple-300 font-mono bg-purple-100 dark:bg-purple-900/50 px-2 py-0.5 rounded">
                  {selectedOrderForReview.instapay_reference || (isAr ? 'لم يرفق' : 'N/A')}
                </span>
              </div>
            </div>

            {selectedOrderForReview.instapay_receipt_url && (
              <div className="p-3 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">
                  {isAr ? 'إيصال التحويل المرفق من العميل:' : 'Customer Uploaded Receipt:'}
                </span>
                <a
                  href={selectedOrderForReview.instapay_receipt_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline flex items-center gap-1 font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {isAr ? 'فتح صورة الإيصال' : 'View Receipt'}
                </a>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'سبب الرفض (في حال عدم مطابقة التحويل):' : 'Rejection Reason (if rejected):'}
              </label>
              <input
                type="text"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={isAr ? 'مثال: لم يتم العثور على المبلغ في الكشف البنكي اليومي' : 'e.g. Transaction reference not found in bank statement'}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                className="text-rose-600 border-rose-200 hover:bg-rose-50"
                disabled={isReviewing}
                onClick={() => handleVerifyPayment(false)}
              >
                <X className="w-3.5 h-3.5 me-1" />
                {isAr ? 'رفض التحويل' : 'Reject Payment'}
              </Button>

              <Button
                type="button"
                variant="primary"
                disabled={isReviewing}
                onClick={() => handleVerifyPayment(true)}
              >
                <Check className="w-3.5 h-3.5 me-1" />
                {isAr ? 'اعتماد التحويل وتأكيد الدفع' : 'Approve & Mark Paid'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* SUBMISSION REJECTION MODAL */}
      <Modal
        isOpen={Boolean(selectedSubmissionForReview)}
        onClose={() => setSelectedSubmissionForReview(null)}
        title={isAr ? 'رفض تحويل إنستاباي' : 'Reject InstaPay Transfer'}
      >
        <div className="space-y-4">
          <p className="text-xs text-rose-600 dark:text-rose-400">
            {isAr
              ? 'سبب الرفض إلزامي وسيتم إخطار العميل به عبر شاشة تتبع الطلب.'
              : 'Rejection reason is mandatory and will be displayed on order tracking.'}
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'سبب الرفض *' : 'Rejection Reason *'}
            </label>
            <textarea
              rows={3}
              value={submissionRejectReason}
              onChange={(e) => setSubmissionRejectReason(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              placeholder={isAr ? 'مثال: رقم العملية غير مطابق لكشف حساب البنك أو المبلغ ناقص' : 'e.g. Reference number not found in bank statement or incorrect amount'}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedSubmissionForReview(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={handleRejectSubmission}>
              {isAr ? 'تأكيد الرفض' : 'Confirm Rejection'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* WHOLESALE APP DETAILS MODAL */}
      <Modal
        isOpen={Boolean(selectedAppDetails)}
        onClose={() => setSelectedAppDetails(null)}
        title={isAr ? 'بيانات طلب اعتماد تاجر الجملة' : 'Trade Application Details'}
      >
        {selectedAppDetails && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
              <div>
                <span className="text-slate-400 block">{isAr ? 'اسم الشركة / المعرض:' : 'Company:'}</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedAppDetails.company_name}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'نوع النشاط:' : 'Business Type:'}</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedAppDetails.business_type}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'المسؤول / المفوض:' : 'Contact Person:'}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedAppDetails.contact_person}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'الهاتف:' : 'Phone:'}</span>
                <span className="font-mono text-slate-900 dark:text-white">{selectedAppDetails.customer?.phone || selectedAppDetails.phone}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'البريد الإلكتروني:' : 'Email:'}</span>
                <span className="font-mono text-slate-900 dark:text-white">{selectedAppDetails.customer?.email || selectedAppDetails.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'المدينة / المحافظة:' : 'City:'}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedAppDetails.city || '---'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'السجل التجاري:' : 'CR:'}</span>
                <span className="font-mono text-slate-900 dark:text-white">{selectedAppDetails.commercial_register || '---'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isAr ? 'الرقم الضريبي:' : 'Tax ID:'}</span>
                <span className="font-mono text-slate-900 dark:text-white">{selectedAppDetails.tax_id || '---'}</span>
              </div>
            </div>

            <div>
              <span className="text-slate-400 block mb-0.5">{isAr ? 'العنوان بالتفصيل:' : 'Full Address:'}</span>
              <p className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {selectedAppDetails.address || (isAr ? 'غير محدد' : 'N/A')}
              </p>
            </div>

            {selectedAppDetails.notes && (
              <div>
                <span className="text-slate-400 block mb-0.5">{isAr ? 'ملاحظات التاجر وحجم التوريد المتوقع:' : 'Notes / Expected Volume:'}</span>
                <p className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {selectedAppDetails.notes}
                </p>
              </div>
            )}

            {selectedAppDetails.rejection_reason && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-300">
                <span className="font-bold block">{isAr ? 'سبب الرفض المسجل:' : 'Recorded Rejection Reason:'}</span>
                <span>{selectedAppDetails.rejection_reason}</span>
              </div>
            )}

            {selectedAppDetails.suspension_reason && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-700 dark:text-amber-300">
                <span className="font-bold block">{isAr ? 'سبب الإيقاف المؤقت:' : 'Recorded Suspension Reason:'}</span>
                <span>{selectedAppDetails.suspension_reason}</span>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedAppDetails(null)}>
                {isAr ? 'إغلاق' : 'Close'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* WHOLESALE APP ACTION (REJECT/SUSPEND) MODAL */}
      <Modal
        isOpen={Boolean(selectedAppForAction)}
        onClose={() => setSelectedAppForAction(null)}
        title={
          actionType === 'reject'
            ? isAr
              ? 'رفض طلب اعتماد حساب الجملة'
              : 'Reject Wholesale Application'
            : isAr
            ? 'إيقاف حساب تاجر الجملة مؤقتاً'
            : 'Suspend Wholesale Account'
        }
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 dark:text-slate-400">
            {isAr
              ? `الرجاء تحديد سبب ${actionType === 'reject' ? 'رفض' : 'إيقاف'} حساب شركة (${selectedAppForAction?.company_name}):`
              : `Please specify the reason for ${actionType === 'reject' ? 'rejecting' : 'suspending'} (${selectedAppForAction?.company_name}):`}
          </p>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'السبب *' : 'Reason *'}
            </label>
            <textarea
              rows={3}
              value={appActionReason}
              onChange={(e) => setAppActionReason(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              placeholder={
                isAr
                  ? actionType === 'reject'
                    ? 'مثال: السجل التجاري غير ساري أو النشاط غير مطابق لتجارة الملابس'
                    : 'مثال: تعليق التعامل مؤقتاً لحين تسوية المستحقات المالية'
                  : 'Specify reason...'
              }
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedAppForAction(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant={actionType === 'reject' ? 'danger' : 'primary'}
              size="sm"
              onClick={handleActionWholesale}
            >
              {actionType === 'reject' ? (isAr ? 'تأكيد الرفض' : 'Confirm Reject') : (isAr ? 'تأكيد الإيقاف' : 'Confirm Suspend')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
