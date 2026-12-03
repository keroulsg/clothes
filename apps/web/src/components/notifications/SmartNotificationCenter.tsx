import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Bell,
  Package,
  CreditCard,
  ShoppingBag,
  Building2,
  CheckCircle,
  Check,
  Volume2,
  VolumeX,
  ExternalLink,
  Clock,
  Sparkles,
  Layers,
} from 'lucide-react';
import { api } from '../../api/client';
import type { InventoryItem, ProductionOrder } from '../../types';

export type NotificationCategory = 'all' | 'inventory' | 'storefront' | 'wholesale' | 'subscription' | 'production';

export interface SmartNotification {
  id: string;
  category: 'inventory' | 'storefront' | 'wholesale' | 'subscription' | 'production';
  severity: 'danger' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  targetTab: string;
  actionLabel?: string;
  badge?: string;
}

interface SmartNotificationCenterProps {
  isAr?: boolean;
  inventoryItems?: InventoryItem[];
  productionOrders?: ProductionOrder[];
  tenantProfile?: any;
  onTabChange: (tabId: string) => void;
}

export const SmartNotificationCenter: React.FC<SmartNotificationCenterProps> = ({
  isAr = true,
  inventoryItems = [],
  productionOrders = [],
  tenantProfile,
  onTabChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('all');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garmentos_notification_sound') !== 'false';
    } catch {
      return true;
    }
  });

  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('garmentos_read_notifications');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  // Dynamic Storefront & Wholesale fetched data
  const [storeOrders, setStoreOrders] = useState<any[]>([]);
  const [wholesaleApplications, setWholesaleApplications] = useState<any[]>([]);
  const [realtimeAlerts, setRealtimeAlerts] = useState<SmartNotification[]>([]);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Play synthesized notification chime using Web Audio API
  const playChime = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(880, now + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.3); // D6

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now + 0.1);
      osc1.stop(now + 0.45);
      osc2.stop(now + 0.45);
    } catch {}
  };

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    try {
      localStorage.setItem('garmentos_notification_sound', String(nextVal));
    } catch {}
    if (nextVal) playChime();
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  // Load orders and wholesale applications for notification alerts
  const loadStoreData = async () => {
    try {
      const [ordersRes, wholesaleRes] = await Promise.allSettled([
        api.storefront.getOrders(1),
        api.storefront.getWholesaleApplications('pending'),
      ]);

      if (ordersRes.status === 'fulfilled' && ordersRes.value) {
        const rawOrders = ordersRes.value.data || (ordersRes.value as any).orders || [];
        setStoreOrders(Array.isArray(rawOrders) ? rawOrders : []);
      }

      if (wholesaleRes.status === 'fulfilled' && wholesaleRes.value) {
        const rawApps = wholesaleRes.value.data || [];
        setWholesaleApplications(Array.isArray(rawApps) ? rawApps : []);
      }
    } catch {}
  };

  useEffect(() => {
    loadStoreData();
    const interval = setInterval(loadStoreData, 20000); // Check every 20s
    return () => clearInterval(interval);
  }, []);

  // Listen to cross-tab Real-Time events (e.g. from storefront or other tabs)
  useEffect(() => {
    const handleBroadcast = (event: MessageEvent) => {
      const data = event.data;
      if (!data) return;

      if (data.type === 'ORDER_STATUS_UPDATED') {
        loadStoreData();
      }

      if (data.type === 'NEW_STORE_ORDER') {
        const newNotif: SmartNotification = {
          id: `realtime_order_${data.order?.id || Date.now()}`,
          category: 'storefront',
          severity: 'info',
          title: isAr ? `طلب متجر جديد: #${data.order?.order_number}` : `New Store Order #${data.order?.order_number}`,
          message: isAr
            ? `العميل: ${data.order?.customer_name} • القيمة: ${Number(data.order?.total_amount).toLocaleString()} ج.م`
            : `Customer: ${data.order?.customer_name} • Total: ${data.order?.total_amount} EGP`,
          timestamp: Date.now(),
          read: false,
          targetTab: 'storefront',
          actionLabel: isAr ? 'معاينة الطلب' : 'View Order',
          badge: isAr ? 'جديد' : 'New',
        };
        setRealtimeAlerts((prev) => [newNotif, ...prev]);
        playChime();
      }

      if (data.type === 'NEW_WHOLESALE_APPLICATION') {
        const newNotif: SmartNotification = {
          id: `realtime_wholesale_${Date.now()}`,
          category: 'wholesale',
          severity: 'info',
          title: isAr ? 'طلب اعتماد تاجر جملة جديد' : 'New Wholesale Account Application',
          message: isAr
            ? `انضم التاجر: ${data.company_name} بانتظار المراجعة والاعتماد`
            : `Merchant: ${data.company_name} submitted trade application`,
          timestamp: Date.now(),
          read: false,
          targetTab: 'storefront',
          actionLabel: isAr ? 'اعتماد التاجر' : 'Review Account',
          badge: 'B2B',
        };
        setRealtimeAlerts((prev) => [newNotif, ...prev]);
        playChime();
      }
    };

    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      bc = new BroadcastChannel('garmentos_notifications_channel');
      bc.addEventListener('message', handleBroadcast);
    }

    return () => {
      if (bc) {
        bc.removeEventListener('message', handleBroadcast);
        bc.close();
      }
    };
  }, [isAr, soundEnabled]);

  // Compute all system notifications dynamically
  const computedNotifications = useMemo<SmartNotification[]>(() => {
    const list: SmartNotification[] = [...realtimeAlerts];

    // 1. INVENTORY ALERTS (Low Stock & Out of Stock)
    inventoryItems.forEach((item) => {
      const balance = Number(item.current_balance) || 0;
      const reorder = Number((item as any).reorder_point || (item as any).reorder_threshold) || 20;
      const unit = item.unit_of_measure || (item as any).unit || (isAr ? 'قطعة' : 'pcs');

      if (balance <= 0) {
        list.push({
          id: `stock_zero_${item.id}`,
          category: 'inventory',
          severity: 'danger',
          title: isAr ? `نفاد مخزون تام: ${item.name}` : `Out of Stock: ${item.name}`,
          message: isAr
            ? `الرصيد 0 ${unit}. يرجى إصدار أمر شراء أو أمر تشغيل فوري لتفادي توقف الإنتاج.`
            : `Stock is 0 ${unit}. Please issue purchasing or cutting order.`,
          timestamp: Date.now() - 3600000,
          read: readIds.has(`stock_zero_${item.id}`),
          targetTab: 'warehouse',
          actionLabel: isAr ? 'إدارة المخزن' : 'Manage Stock',
          badge: isAr ? 'حرج' : 'Critical',
        });
      } else if (balance <= reorder) {
        list.push({
          id: `stock_low_${item.id}`,
          category: 'inventory',
          severity: 'warning',
          title: isAr ? `تنبيه قرب نفاد المخزون: ${item.name}` : `Low Stock Alert: ${item.name}`,
          message: isAr
            ? `الرصيد المتبقي ${balance} ${unit} فقط (أقل من حد إعادة الطلب ${reorder}).`
            : `Only ${balance} ${unit} left (below reorder threshold ${reorder}).`,
          timestamp: Date.now() - 7200000,
          read: readIds.has(`stock_low_${item.id}`),
          targetTab: 'warehouse',
          actionLabel: isAr ? 'فحص الرصيد' : 'Check Stock',
          badge: isAr ? 'منخفض' : 'Low',
        });
      }
    });

    // 2. SUBSCRIPTION & BILLING ALERTS (Monthly Renewal)
    const planTier = tenantProfile?.plan_tier || 'enterprise';
    const createdAt = tenantProfile?.created_at ? new Date(tenantProfile.created_at).getTime() : Date.now() - 25 * 86400000;
    const daysSince = Math.floor((Date.now() - createdAt) / (1000 * 60 * 60 * 24));
    const cycleDay = (daysSince % 30);
    const daysLeft = Math.max(1, 30 - cycleDay);

    if (daysLeft <= 10) {
      list.push({
        id: `subscription_renewal_${planTier}`,
        category: 'subscription',
        severity: daysLeft <= 3 ? 'danger' : 'warning',
        title: isAr ? `ميعاد تجديد الباقة الشهرية (باقة ${planTier.toUpperCase()})` : `Monthly Subscription Renewal (${planTier.toUpperCase()})`,
        message: isAr
          ? `متبقي ${daysLeft} أيام على استحقاق التجديد الشهري لاشتراك المصنع. سدد الفاتورة لضمان استمرار عمل المتجر والسحابة.`
          : `${daysLeft} days remaining before monthly subscription renewal.`,
        timestamp: Date.now() - 1800000,
        read: readIds.has(`subscription_renewal_${planTier}`),
        targetTab: 'subscription',
        actionLabel: isAr ? 'سداد وتجديد الباقة' : 'Renew Plan',
        badge: `${daysLeft} ${isAr ? 'أيام' : 'days'}`,
      });
    } else {
      list.push({
        id: `subscription_active_${planTier}`,
        category: 'subscription',
        severity: 'success',
        title: isAr ? `اشتراك المصنع نشط ومنتظم` : `Factory Subscription Active`,
        message: isAr
          ? `باقة ${planTier.toUpperCase()} مفعلة مع كافة الصلاحيات السحابية وسعة الإنتاج الكاملة.`
          : `Enterprise plan active with full cloud and ERP access.`,
        timestamp: Date.now() - 86400000,
        read: readIds.has(`subscription_active_${planTier}`),
        targetTab: 'subscription',
        actionLabel: isAr ? 'تفاصيل السعة' : 'View Capacity',
      });
    }

    // 3. STOREFRONT ORDERS & PAYMENTS
    storeOrders.forEach((o) => {
      if (o.status === 'new') {
        list.push({
          id: `order_new_${o.id}`,
          category: 'storefront',
          severity: 'info',
          title: isAr ? `طلب شراء جديد من المتجر: #${o.order_number}` : `New Store Order #${o.order_number}`,
          message: isAr
            ? `العميل: ${o.customer_name} • الإجمالي: ${Number(o.total_amount).toLocaleString()} ج.م • ${o.payment_method === 'instapay' ? 'InstaPay' : 'COD'}`
            : `Customer: ${o.customer_name} • Total: ${o.total_amount} EGP`,
          timestamp: new Date(o.created_at || Date.now()).getTime(),
          read: readIds.has(`order_new_${o.id}`),
          targetTab: 'storefront',
          actionLabel: isAr ? 'تجهيز الشحن' : 'Process Order',
          badge: isAr ? 'طلب جديد' : 'New',
        });
      }

      if (o.payment_method === 'instapay' && o.payment_status === 'pending_review') {
        list.push({
          id: `instapay_pending_${o.id}`,
          category: 'storefront',
          severity: 'warning',
          title: isAr ? `إيصال InstaPay بانتظار الاعتماد` : `Pending InstaPay Verification`,
          message: isAr
            ? `طلب #${o.order_number} (${o.customer_name}) يتطلب مطابقة رقم العملية وإيداع المبلغ (${Number(o.total_amount).toLocaleString()} ج.م).`
            : `Order #${o.order_number} requires InstaPay receipt verification.`,
          timestamp: new Date(o.updated_at || Date.now()).getTime(),
          read: readIds.has(`instapay_pending_${o.id}`),
          targetTab: 'storefront',
          actionLabel: isAr ? 'تدقيق الإيصال' : 'Audit Receipt',
          badge: 'InstaPay',
        });
      }
    });

    // 4. WHOLESALE MERCHANT APPLICATIONS
    wholesaleApplications.forEach((app) => {
      if (app.status === 'pending') {
        list.push({
          id: `wholesale_app_${app.id}`,
          category: 'wholesale',
          severity: 'info',
          title: isAr ? `طلب اعتماد تاجر جملة جديد: ${app.company_name}` : `New Wholesale Trade Application: ${app.company_name}`,
          message: isAr
            ? `مسؤول التواصل: ${app.contact_person} (${app.city || 'القاهرة'}) • بانتظار اعتماد التاجر وتفعيل أسعار الجملة له.`
            : `Contact: ${app.contact_person} (${app.city}) • Pending verification for B2B pricing.`,
          timestamp: new Date(app.created_at || Date.now()).getTime(),
          read: readIds.has(`wholesale_app_${app.id}`),
          targetTab: 'storefront',
          actionLabel: isAr ? 'اعتماد التاجر' : 'Approve Merchant',
          badge: 'B2B',
        });
      }
    });

    // 5. PRODUCTION STATUS ALERTS
    productionOrders.forEach((po) => {
      if (po.status === 'in_progress') {
        const completed = Number((po as any).completed_quantity || (po as any).completed_pieces || (po as any).cut_quantity) || 0;
        const total = Number(po.target_quantity || (po as any).planned_pieces || (po as any).planned_quantity) || 1;
        const pct = Math.round((completed / total) * 100);
        const orderCode = po.order_number || (po as any).code || po.id;
        if (pct >= 85 && pct < 100) {
          list.push({
            id: `prod_finishing_${po.id}`,
            category: 'production',
            severity: 'info',
            title: isAr ? `أمر إنتاج قارب على الانتهاء: #${orderCode}` : `Production Nearing Finish #${orderCode}`,
            message: isAr
              ? `تم إنجاز ${pct}% من أمر إنتاج ${po.model_name || 'الموديل'} (${completed}/${total} قطعة جاهزة للتغليف).`
              : `${pct}% completed for order #${orderCode}`,
            timestamp: Date.now() - 5400000,
            read: readIds.has(`prod_finishing_${po.id}`),
            targetTab: 'production',
            actionLabel: isAr ? 'استعراض خط الإنتاج' : 'View Line',
          });
        }
      }
    });

    // Sort by timestamp descending
    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [realtimeAlerts, inventoryItems, productionOrders, tenantProfile, storeOrders, wholesaleApplications, readIds, isAr]);

  const filteredNotifications = useMemo(() => {
    if (activeCategory === 'all') return computedNotifications;
    return computedNotifications.filter((n) => n.category === activeCategory);
  }, [computedNotifications, activeCategory]);

  const unreadCount = useMemo(() => {
    return computedNotifications.filter((n) => !n.read).length;
  }, [computedNotifications]);

  const markAllAsRead = () => {
    const newRead = new Set(readIds);
    computedNotifications.forEach((n) => newRead.add(n.id));
    setReadIds(newRead);
    try {
      localStorage.setItem('garmentos_read_notifications', JSON.stringify(Array.from(newRead)));
    } catch {}
  };

  const handleNotificationClick = (n: SmartNotification) => {
    const newRead = new Set(readIds);
    newRead.add(n.id);
    setReadIds(newRead);
    try {
      localStorage.setItem('garmentos_read_notifications', JSON.stringify(Array.from(newRead)));
    } catch {}

    setIsOpen(false);
    if (n.targetTab) {
      onTabChange(n.targetTab);
    }
  };

  const getCategoryIcon = (cat: SmartNotification['category']) => {
    switch (cat) {
      case 'inventory':
        return <Package className="w-3.5 h-3.5 text-amber-500" />;
      case 'subscription':
        return <CreditCard className="w-3.5 h-3.5 text-purple-500" />;
      case 'storefront':
        return <ShoppingBag className="w-3.5 h-3.5 text-emerald-500" />;
      case 'wholesale':
        return <Building2 className="w-3.5 h-3.5 text-blue-500" />;
      case 'production':
        return <Layers className="w-3.5 h-3.5 text-indigo-500" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* 1. Header Notification Bell Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={`relative h-9 w-9 rounded-xl transition-all duration-150 flex items-center justify-center cursor-pointer ${
          unreadCount > 0
            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-xs hover:bg-amber-500/20'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-transparent hover:border-slate-200 dark:hover:border-slate-700'
        }`}
        title={isAr ? `مركز الإشعارات الذكي (${unreadCount} غير مقروء)` : `Smart Notification Center (${unreadCount} unread)`}
        aria-label="Smart In-App Notifications"
      >
        <Bell className="w-4 h-4" />
        
        {/* Pulsing Counter Badge */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-sm ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* 2. Floating Luxury Notification Dropdown Panel */}
      {isOpen && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-full mt-2 rtl:left-0 ltr:right-0 w-[360px] sm:w-[420px] max-w-[calc(100vw-24px)] max-h-[82vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0c0d12] backdrop-blur-2xl border border-slate-200/90 dark:border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.35)] p-4 z-[100] animate-in fade-in zoom-in-95 duration-150 space-y-3"
        >
          {/* Top Bar: Title, Count, Sound Toggle, Mark All */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-400 text-white flex items-center justify-center shadow-md shadow-indigo-600/30">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{isAr ? 'مركز الإشعارات الذكي' : 'Smart Notifications'}</span>
                </h4>
                <p className="text-[10px] text-slate-400 font-medium">
                  {unreadCount > 0
                    ? isAr
                      ? `لديك ${unreadCount} تنبيهات بحاجة لمتابعتك`
                      : `You have ${unreadCount} alerts requiring action`
                    : isAr
                    ? 'كافة مؤشرات المصنع منتظمة ومستقرة ✓'
                    : 'All factory indicators healthy ✓'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Sound Toggle */}
              <button
                type="button"
                onClick={toggleSound}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                title={soundEnabled ? (isAr ? 'كتم نغمة التنبيهات' : 'Mute Sounds') : (isAr ? 'تفعيل نغمة التنبيهات' : 'Unmute Sounds')}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-indigo-500" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              </button>

              {/* Mark All As Read */}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="px-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  title={isAr ? 'تحديد كل التنبيهات كمقروء' : 'Mark all as read'}
                >
                  <Check className="w-3 h-3 inline me-1" />
                  <span>{isAr ? 'قراءة الكل' : 'Mark all'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px] font-bold scrollbar-none">
            {[
              { id: 'all', label: isAr ? 'الكل' : 'All', count: computedNotifications.length },
              { id: 'storefront', label: isAr ? 'المتجر والطلبات' : 'Store', count: computedNotifications.filter(n => n.category === 'storefront').length },
              { id: 'inventory', label: isAr ? 'نقص المخزون' : 'Stock', count: computedNotifications.filter(n => n.category === 'inventory').length },
              { id: 'wholesale', label: isAr ? 'تجار الجملة' : 'B2B', count: computedNotifications.filter(n => n.category === 'wholesale').length },
              { id: 'subscription', label: isAr ? 'الاشتراك والباقة' : 'Billing', count: computedNotifications.filter(n => n.category === 'subscription').length },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id as NotificationCategory)}
                className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                  activeCategory === tab.id
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                    : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className={`text-[9px] px-1 rounded-md font-mono ${activeCategory === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Notifications Scroll List */}
          <div className="max-h-[380px] overflow-y-auto space-y-2 pe-1">
            {filteredNotifications.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <CheckCircle className="w-8 h-8 mx-auto text-emerald-500/60" />
                <p className="text-xs font-semibold">{isAr ? 'لا توجد تنبيهات جديدة في هذا القسم' : 'No notifications in this category'}</p>
                <p className="text-[10px] text-slate-500">{isAr ? 'المصنع يعمل بكفاءة وكافة الأرصدة والطلبات منتظمة' : 'Everything is running smoothly'}</p>
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3 rounded-2xl transition-all border cursor-pointer group relative overflow-hidden ${
                    !notif.read
                      ? 'bg-white dark:bg-slate-900/90 border-indigo-200 dark:border-indigo-900/50 shadow-sm hover:shadow-md'
                      : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-100 dark:border-white/5 opacity-80 hover:opacity-100'
                  }`}
                >
                  {/* Unread Accent Bar */}
                  {!notif.read && (
                    <span className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-indigo-500 via-rose-500 to-amber-500" />
                  )}

                  <div className="flex items-start gap-2.5">
                    {/* Category Icon Badge */}
                    <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                      {getCategoryIcon(notif.category)}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {notif.title}
                        </h5>
                        {notif.badge && (
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-black shrink-0 ${
                            notif.severity === 'danger'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : notif.severity === 'warning'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}>
                            {notif.badge}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {notif.message}
                      </p>

                      <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{new Date(notif.timestamp).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                        </span>

                        {notif.actionLabel && (
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 group-hover:underline flex items-center gap-0.5">
                            <span>{notif.actionLabel}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
