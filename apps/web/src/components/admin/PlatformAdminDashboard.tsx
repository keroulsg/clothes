import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  CRow,
  CCol,
  CCard,
  CCardBody,
  CCardHeader,
  CButton,
  CBadge,
  CAlert,
  CSpinner,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormSelect,
  CFormTextarea,
  CFormSwitch,
} from '@coreui/react';
import {
  ShieldAlert,
  Building2,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  RefreshCw,
  LogOut,
  Globe,
  Key,
  XCircle,
  Edit,
  ShieldCheck,
  CreditCard,
  Eye,
  Menu,
  X,
  Package,
  Layers,
  Plus,
  ToggleLeft,
  ToggleRight,
  LayoutDashboard,
  Copy,
  Archive,
  DollarSign,
  Bell,
  Volume2,
  VolumeX,
  Receipt,
  MessageCircle,
  Printer,
  Sliders,
  ChevronLeft,
  Sparkles,
  LogIn,
} from 'lucide-react';
import { api, type ApiUser } from '../../api/client';
import type { Language } from '../../types';

interface PlatformAdminDashboardProps {
  currentUser: ApiUser;
  onLogout: () => void;
  lang?: Language;
  isAr?: boolean;
  onToggleLang: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
  onSwitchToTenantApp?: () => void;
  onImpersonateTenant?: (tenant: any, token: string, user: any) => void;
}

export const PlatformAdminDashboard: React.FC<PlatformAdminDashboardProps> = ({
  currentUser,
  onLogout,
  lang = 'ar',
  isAr: propIsAr,
  onToggleLang,
  isDark = true,
  onSwitchToTenantApp,
  onImpersonateTenant,
}) => {
  const isAr = propIsAr !== undefined ? propIsAr : lang === 'ar';

  // Navigation tab (P6: Sidebar Navigation Sections)
  const [activeTab, setActiveTab] = useState<
    'overview' | 'ww_packages' | 'ww_payments' | 'ww_commissions' | 'ww_rfqs' | 'ww_workshops' | 'tenants' | 'erp_subscriptions' | 'domains' | 'audit' | 'subscriptions' | 'saas_features' | 'invoices' | 'payment_settings'
  >('overview');
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  // Waslat Worsh Marketplace Commissions Admin State
  const [adminCommissions, setAdminCommissions] = useState<any[]>([]);
  const [isAdminCommissionsLoading, setIsAdminCommissionsLoading] = useState(false);
  const [adminCommStatusFilter, setAdminCommStatusFilter] = useState<'all' | 'provisional' | 'payment_submitted' | 'pending' | 'paid' | 'rejected' | 'waived'>('all');
  const [adminCommPayerFilter, setAdminCommPayerFilter] = useState<'all' | 'requester' | 'provider'>('all');
  const [adminCommSearch, setAdminCommSearch] = useState('');
  const [adminCommPagination, setAdminCommPagination] = useState<{ total: number; current_page: number; last_page: number }>({ total: 0, current_page: 1, last_page: 1 });
  const [selectedCommForReview, setSelectedCommForReview] = useState<any | null>(null);
  const [isApproveCommModalOpen, setIsApproveCommModalOpen] = useState(false);
  const [isRejectCommModalOpen, setIsRejectCommModalOpen] = useState(false);
  const [isWaiveCommModalOpen, setIsWaiveCommModalOpen] = useState(false);
  const [commAdminNotes, setCommAdminNotes] = useState('');
  const [commRejectionReason, setCommRejectionReason] = useState('');
  const [isProcessingCommAction, setIsProcessingCommAction] = useState(false);
  const [commActionMsg, setCommActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Unified SaaS Packages State (P2 / Unified SaaS)
  const [packages, setPackages] = useState<any[]>([]);
  const [isPackagesLoading, setIsPackagesLoading] = useState(false);
  const [pkgCategoryFilter, setPkgCategoryFilter] = useState<'all' | 'erp' | 'waslat_worsh'>('all');
  const [isCreatePkgModalOpen, setIsCreatePkgModalOpen] = useState(false);
  const [isEditPkgModalOpen, setIsEditPkgModalOpen] = useState(false);
  const [selectedPkgForEdit, setSelectedPkgForEdit] = useState<any | null>(null);
  const [isSubmittingPkg, setIsSubmittingPkg] = useState(false);

  // Package Subscribers Modal
  const [subscribersModalOpen, setSubscribersModalOpen] = useState(false);
  const [subscribersList, setSubscribersList] = useState<any[]>([]);
  const [selectedPkgForSubscribers, setSelectedPkgForSubscribers] = useState<any | null>(null);
  const [isSubscribersLoading, setIsSubscribersLoading] = useState(false);

  // SaaS Features Catalog State
  const [saasFeatures, setSaasFeatures] = useState<any[]>([]);
  const [isFeaturesLoading, setIsFeaturesLoading] = useState(false);
  const [featureCategoryFilter, setFeatureCategoryFilter] = useState<'all' | 'erp' | 'waslat_worsh'>('all');

  // Form states for Package CRUD
  const [pkgProductCategory, setPkgProductCategory] = useState<'erp' | 'waslat_worsh'>('waslat_worsh');
  const [pkgCode, setPkgCode] = useState('');
  const [pkgNameAr, setPkgNameAr] = useState('');
  const [pkgNameEn, setPkgNameEn] = useState('');
  const [pkgDescAr, setPkgDescAr] = useState('');
  const [pkgDescEn, setPkgDescEn] = useState('');
  const [pkgPrice, setPkgPrice] = useState(300);
  const [pkgAnnualPrice, setPkgAnnualPrice] = useState(3000);
  const [pkgQuota, setPkgQuota] = useState(5);
  const [pkgValidityDays, setPkgValidityDays] = useState(30);
  const [pkgSortOrder, setPkgSortOrder] = useState(10);
  const [pkgIsPublic, setPkgIsPublic] = useState(true);
  const [pkgIsPopular, setPkgIsPopular] = useState(false);
  const [pkgFeatures, setPkgFeatures] = useState<string[]>([]);

  // Metrics State
  const [metrics, setMetrics] = useState<any>(null);
  const [saasMetrics, setSaasMetrics] = useState<any>(null);
  const [recentAudits, setRecentAudits] = useState<any[]>([]);
  const [isOverviewLoading, setIsOverviewLoading] = useState(false);

  // Tenants State
  const [tenants, setTenants] = useState<any[]>([]);
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantStatusFilter, setTenantStatusFilter] = useState('all');
  const [tenantPlanFilter, setTenantPlanFilter] = useState('all');
  const [tenantPage, setTenantPage] = useState(1);
  const [tenantTotalPages, setTenantTotalPages] = useState(1);
  const [isTenantsLoading, setIsTenantsLoading] = useState(false);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [isAuditLoading, setIsAuditLoading] = useState(false);

  // Modals state
  const [selectedTenantForDetails, setSelectedTenantForDetails] = useState<any | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);

  // Manual Activation Modal
  const [selectedTenantForActivation, setSelectedTenantForActivation] = useState<any | null>(null);
  const DEFAULT_MASTER_KEY = 'garmentos-platform-super-admin-master-key-2026';
  const [isActivationModalOpen, setIsActivationModalOpen] = useState(false);
  const [authCode, setAuthCode] = useState(DEFAULT_MASTER_KEY);
  const [authorizedBy, setAuthorizedBy] = useState(currentUser.name || (isAr ? 'مدير المنصة العام' : 'Platform Superadmin'));
  const [activationReason, setActivationReason] = useState(isAr ? 'سداد يدوي معتمد أو اتفاقية تعاقد مباشر' : 'Approved manual payment / direct contract');
  const [activationPlanTier, setActivationPlanTier] = useState('professional');
  const [isSubmittingActivation, setIsSubmittingActivation] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);
  const [activationSuccess, setActivationSuccess] = useState<string | null>(null);

  // Suspend Tenant Modal
  const [selectedTenantForSuspend, setSelectedTenantForSuspend] = useState<any | null>(null);
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState(isAr ? 'انتهاء الفترة التجريبية وتأخر سداد الاشتراك' : 'Trial period expired / delayed subscription payment');
  const [isSubmittingSuspend, setIsSubmittingSuspend] = useState(false);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  // Domains State
  const [domains, setDomains] = useState<any[]>([]);
  const [baseDomain, setBaseDomain] = useState('garmentos.cloud');
  const [domainSearch, setDomainSearch] = useState('');
  const [domainPage, setDomainPage] = useState(1);
  const [domainTotalPages, setDomainTotalPages] = useState(1);
  const [isDomainsLoading, setIsDomainsLoading] = useState(false);

  // Subdomain Edit Modal
  const [selectedTenantForSubdomain, setSelectedTenantForSubdomain] = useState<any | null>(null);
  const [isSubdomainModalOpen, setIsSubdomainModalOpen] = useState(false);
  const [subdomainInput, setSubdomainInput] = useState('');
  const [isSubmittingSubdomain, setIsSubmittingSubdomain] = useState(false);
  const [subdomainError, setSubdomainError] = useState<string | null>(null);

  // Custom Domain Edit Modal
  const [selectedTenantForCustomDomain, setSelectedTenantForCustomDomain] = useState<any | null>(null);
  const [isCustomDomainModalOpen, setIsCustomDomainModalOpen] = useState(false);
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [isSubmittingCustomDomain, setIsSubmittingCustomDomain] = useState(false);
  const [customDomainError, setCustomDomainError] = useState<string | null>(null);

  // Domain Actions State
  const [verifyingDomainId, setVerifyingDomainId] = useState<string | null>(null);
  const [togglingDomainId, setTogglingDomainId] = useState<string | null>(null);

  // General Notification
  const [globalMessage, setGlobalMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Subscriptions & Usage Quotas State
  const [adminSubscriptions, setAdminSubscriptions] = useState<any[]>([]);
  const [isAdminSubsLoading, setIsAdminSubsLoading] = useState(false);
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [overrideTenant, setOverrideTenant] = useState<any | null>(null);
  const [overrideMeterKey, setOverrideMeterKey] = useState('cutting_lays');
  const [overrideLimit, setOverrideLimit] = useState(500);
  const [overrideReason, setOverrideReason] = useState(isAr ? 'استثناء تشغيلي طارئ لخطوط القص بمناسبة ضغط التصدير' : 'Emergency export season lay override');
  const [overrideDays, setOverrideDays] = useState(7);
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);

  // Stage C.4: Subscription Payment Requests State & Review Queue
  const [paymentRequestsSubTab, setPaymentRequestsSubTab] = useState<'queue' | 'factories'>('queue');
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [isPaymentRequestsLoading, setIsPaymentRequestsLoading] = useState(false);
  const [paymentRequestStatusFilter, setPaymentRequestStatusFilter] = useState<string>('pending');
  const [paymentRequestProductFilter, setPaymentRequestProductFilter] = useState<string>('all');
  const [paymentRequestsPage, setPaymentRequestsPage] = useState(1);
  const [paymentRequestsTotal, setPaymentRequestsTotal] = useState(0);

  // Modals for Payment Requests
  const [selectedReceiptUrl, setSelectedReceiptUrl] = useState<string | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedRequestForApprove, setSelectedRequestForApprove] = useState<any | null>(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isSubmittingApprove, setIsSubmittingApprove] = useState(false);
  const [justApprovedInvoice, setJustApprovedInvoice] = useState<any | null>(null);
  const [selectedRequestForReject, setSelectedRequestForReject] = useState<any | null>(null);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Real-Time Notification & Audio Alert System
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garmentos_admin_sound') !== 'false';
    } catch {
      return true;
    }
  });
  const [pendingNotificationCount, setPendingNotificationCount] = useState<number>(0);
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);
  const [latestIncomingRequests, setLatestIncomingRequests] = useState<any[]>([]);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const knownPendingIdsRef = useRef<Set<string>>(new Set());
  const isInitialPollRef = useRef<boolean>(true);

  const playAdminNotificationChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      // High-clarity double-tone bell chime
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now); // E5
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
      gain1.gain.setValueAtTime(0.4, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.55);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(880, now + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(1318.51, now + 0.28); // E6
      gain2.gain.setValueAtTime(0.3, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.7);
    } catch (err) {
      console.warn('Audio chime playback failed:', err);
    }
  };

  const toggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    try {
      localStorage.setItem('garmentos_admin_sound', String(nextVal));
    } catch {}
    if (nextVal) {
      playAdminNotificationChime();
    }
  };

  // Background real-time polling for incoming payment requests & sound alert
  useEffect(() => {
    let isMounted = true;
    const pollPendingPayments = async () => {
      try {
        const res = await api.adminSubscriptions.getRequests({
          status: 'pending',
          per_page: 25,
        });
        if (!isMounted) return;

        const currentRequests: any[] = res?.data || [];
        setPendingNotificationCount(res?.total ?? currentRequests.length);
        setLatestIncomingRequests(currentRequests);

        if (isInitialPollRef.current) {
          // Initial population
          currentRequests.forEach((req: any) => knownPendingIdsRef.current.add(req.id));
          isInitialPollRef.current = false;
        } else {
          // Check if any genuinely new requests arrived
          let hasNewRequest = false;
          let newestTenantName = '';
          for (const req of currentRequests) {
            if (!knownPendingIdsRef.current.has(req.id)) {
              hasNewRequest = true;
              newestTenantName = req.tenant?.name || req.plan_name || '';
              knownPendingIdsRef.current.add(req.id);
            }
          }

          if (hasNewRequest) {
            if (soundEnabled) {
              playAdminNotificationChime();
            }
            setGlobalMessage({
              type: 'success',
              text: isAr
                ? `🔔 إشعار سداد جديد: وصل طلب سداد ${newestTenantName ? `من (${newestTenantName})` : ''} بانتظار الاعتماد!`
                : `🔔 New payment notification: A new payment request arrived awaiting review!`,
            });
            if (activeTab === 'subscriptions') {
              loadPaymentRequests(paymentRequestsPage);
            }
          }
        }
      } catch (_err) {
        // Silently skip transient background failures
      }
    };

    pollPendingPayments();
    const timer = setInterval(pollPendingPayments, 25000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [soundEnabled, activeTab, paymentRequestsPage, isAr]);

  // Load Admin Subscriptions with Instant Cache Pattern
  const loadAdminSubscriptions = async (page = 1) => {
    if (adminSubscriptions.length === 0) setIsAdminSubsLoading(true);
    try {
      const res = await api.subscription.getAdminSubscriptions(page);
      setAdminSubscriptions(res.data || []);
    } catch (_err) {
      setAdminSubscriptions([]);
    } finally {
      setIsAdminSubsLoading(false);
    }
  };

  // Load Payment Requests Queue with Instant Cache Pattern
  const loadPaymentRequests = async (page = 1) => {
    if (paymentRequests.length === 0) setIsPaymentRequestsLoading(true);
    try {
      const res = await api.adminSubscriptions.getRequests({
        status: paymentRequestStatusFilter,
        product_type: paymentRequestProductFilter !== 'all' ? paymentRequestProductFilter : undefined,
        page,
      });
      setPaymentRequests(res.data || []);
      setPaymentRequestsTotal(res.total || 0);
      setPaymentRequestsPage(res.current_page || page);
    } catch (_err) {
      setPaymentRequests([]);
    } finally {
      setIsPaymentRequestsLoading(false);
    }
  };

  // Keyboard shortcut listener for Command Palette (Ctrl + K / Cmd + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isCommandPaletteOpen) {
        setIsCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCommandPaletteOpen]);

  const allCommandItems: Array<{
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    badge?: string;
    action: () => void;
    keywords: string[];
  }> = useMemo(
    () => [
      {
        title: isAr ? 'طابور السداد والاعتماد (طلبات إنستاباي والتحويلات)' : 'Payment Approvals Queue',
        subtitle: isAr ? 'مراجعة وتدقيق إيصالات السداد وتفعيل المصانع فورياً' : 'Audit transfer receipts and activate tenants',
        icon: <CreditCard className="w-4 h-4" />,
        badge: pendingNotificationCount > 0 ? `${pendingNotificationCount} ${isAr ? 'معلق' : 'pending'}` : undefined,
        action: () => {
          setActiveTab('subscriptions');
          setPaymentRequestsSubTab('queue');
        },
        keywords: ['سداد', 'دفع', 'انستاباي', 'تحويل', 'إيصال', 'payment', 'approval', 'instapay', 'receipt'],
      },
      {
        title: isAr ? 'لوحة المؤشرات العامة والعمليات السحابية' : 'Platform Operations & Metrics',
        subtitle: isAr ? 'نظرة شاملة على الإيرادات والمصانع والنشاط الحي' : 'Executive metrics, revenue and health',
        icon: <LayoutDashboard className="w-4 h-4" />,
        action: () => setActiveTab('overview'),
        keywords: ['رئيسية', 'مؤشرات', 'إحصائيات', 'إيرادات', 'overview', 'dashboard', 'metrics'],
      },
      {
        title: isAr ? 'دليل المصانع والمنشآت المسجلة' : 'Tenants & Factories Directory',
        subtitle: isAr ? 'إدارة حسابات المصانع وصلاحيات الباقات وتعديل البيانات' : 'Manage factory accounts and plan tiers',
        icon: <Building2 className="w-4 h-4" />,
        action: () => setActiveTab('tenants'),
        keywords: ['مصانع', 'شركات', 'مستأجرين', 'عملاء', 'tenants', 'factories'],
      },
      {
        title: isAr ? 'سجل الفواتير والإيصالات الرسمية' : 'Invoices & Receipts Archive',
        subtitle: isAr ? 'أرشيف الفواتير الضريبية وسندات القبض المعتمدة' : 'Tax invoices and verified receipts',
        icon: <Receipt className="w-4 h-4" />,
        action: () => setActiveTab('invoices'),
        keywords: ['فواتير', 'إيصالات', 'سندات', 'فاتورة', 'invoices', 'receipts'],
      },
      {
        title: isAr ? 'إدارة باقات ERP وبورصة وصلة ورش' : 'Packages & Pricing Manager',
        subtitle: isAr ? 'تعديل أسعار الباقات وصلاحياتها ونسب الخصم' : 'Edit pricing tiers and package features',
        icon: <Package className="w-4 h-4" />,
        action: () => setActiveTab('ww_packages'),
        keywords: ['باقات', 'تسعير', 'أسعار', 'packages', 'pricing', 'tiers'],
      },
      {
        title: isAr ? 'كتالوج الميزات والصلاحيات السحابية' : 'Features & Permissions Catalog',
        subtitle: isAr ? 'ضبط الصلاحيات المخصصة لكل باقة ومحددات الاستهلاك' : 'Configure SaaS feature flags and meters',
        icon: <Layers className="w-4 h-4" />,
        action: () => setActiveTab('saas_features'),
        keywords: ['ميزات', 'صلاحيات', 'كتالوج', 'features', 'permissions'],
      },
      {
        title: isAr ? 'إدارة النطاقات والمتاجر الإلكترونية' : 'Custom Domains & Routing',
        subtitle: isAr ? 'ربط وتفعيل الدومينات المخصصة لمتاجر المصانع' : 'Manage custom domain SSL and DNS',
        icon: <Globe className="w-4 h-4" />,
        action: () => setActiveTab('domains'),
        keywords: ['نطاقات', 'دومين', 'متاجر', 'domains', 'dns', 'ssl'],
      },
      {
        title: isAr ? 'سجل الرقابة والتدقيق والأمان' : 'Security & Audit Logs',
        subtitle: isAr ? 'تتبع العمليات الحساسة وعزل البيانات ومحاولات الدخول' : 'Security audit trail and tenant isolation',
        icon: <ShieldCheck className="w-4 h-4" />,
        action: () => setActiveTab('audit'),
        keywords: ['أمان', 'رقابة', 'تدقيق', 'سجل', 'audit', 'security', 'logs'],
      },
      {
        title: isAr ? 'إعدادات الدفع وإنستاباي والتحويلات' : 'Payment Gateways & InstaPay Settings',
        subtitle: isAr ? 'إدارة بيانات حساب إنستاباي والحسابات البنكية لاستقبال التحويلات' : 'Configure InstaPay address and bank accounts',
        icon: <Sliders className="w-4 h-4" />,
        action: () => setActiveTab('payment_settings'),
        keywords: ['إعدادات', 'انستاباي', 'بوابات', 'حسابات', 'gateways', 'instapay', 'bank'],
      },
    ],
    [isAr, pendingNotificationCount]
  );

  const filteredCommandItems = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return allCommandItems;
    return allCommandItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.some((kw: string) => kw.includes(q))
    );
  }, [allCommandItems, commandQuery]);

  const handleOpenReceipt = async (requestId: string) => {
    try {
      const blobUrl = await api.adminSubscriptions.getReceiptBlobUrl(requestId);
      setSelectedReceiptUrl(blobUrl);
      setIsReceiptModalOpen(true);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل تحميل ملف الإيصال' : 'Failed to load receipt') });
    }
  };

  const handleApproveSubmit = async () => {
    if (!selectedRequestForApprove) return;
    setIsSubmittingApprove(true);
    try {
      const res = await api.adminSubscriptions.approve(selectedRequestForApprove.id);
      const generatedInvoiceNumber = res.invoice_number || `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${selectedRequestForApprove.id.slice(0, 6).toUpperCase()}`;

      const clientPhone = selectedRequestForApprove.audit_metadata?.user_phone
        || selectedRequestForApprove.user?.phone
        || selectedRequestForApprove.tenant?.phone
        || '';
      const clientSubdomain = selectedRequestForApprove.tenant?.subdomain || '';

      const newInvoiceObj = {
        id: selectedRequestForApprove.id,
        invoice_number: generatedInvoiceNumber,
        tenant: selectedRequestForApprove.tenant,
        tenant_name: selectedRequestForApprove.tenant?.name || selectedRequestForApprove.tenant_name,
        tenant_code: selectedRequestForApprove.tenant?.code || selectedRequestForApprove.tenant_code,
        tenant_phone: clientPhone,
        tenant_subdomain: clientSubdomain,
        plan_code: selectedRequestForApprove.plan_code,
        plan_name: selectedRequestForApprove.plan_name,
        amount: Number(selectedRequestForApprove.submitted_amount || selectedRequestForApprove.amount || 0),
        amount_paid: Number(selectedRequestForApprove.submitted_amount || selectedRequestForApprove.amount || 0),
        currency: selectedRequestForApprove.currency || 'EGP',
        payment_method: selectedRequestForApprove.payment_method,
        transaction_reference: selectedRequestForApprove.transfer_reference,
        transfer_reference: selectedRequestForApprove.transfer_reference,
        paid_at: new Date().toISOString(),
        renewal_date: new Date(Date.now() + 365 * 86400000).toISOString(),
        days_until_renewal: 365,
      };

      setJustApprovedInvoice(newInvoiceObj);
      setGlobalMessage({
        type: 'success',
        text: res.message || (isAr
          ? `تم اعتماد السداد وتفعيل الباقة بنجاح! تم تسجيل وتوليد الفاتورة برقم: ${generatedInvoiceNumber}`
          : `Payment approved! Invoice generated: ${generatedInvoiceNumber}`),
      });

      setIsApproveModalOpen(false);
      setSelectedRequestForApprove(null);

      // تفعيل وإعادة تحميل كافة السجلات المرتبطة فوراً
      await Promise.allSettled([
        loadPaymentRequests(paymentRequestsPage),
        loadAdminInvoices(1),
        loadOverview(),
      ]);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل اعتماد الطلب' : 'Failed to approve request') });
    } finally {
      setIsSubmittingApprove(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequestForReject || !rejectionReasonInput.trim()) return;
    setIsSubmittingReject(true);
    try {
      const res = await api.adminSubscriptions.reject(selectedRequestForReject.id, rejectionReasonInput.trim());
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تم رفض الطلب بنجاح' : 'Payment request rejected') });
      setIsRejectModalOpen(false);
      setSelectedRequestForReject(null);
      setRejectionReasonInput('');
      await loadPaymentRequests(paymentRequestsPage);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل رفض الطلب' : 'Failed to reject request') });
    } finally {
      setIsSubmittingReject(false);
    }
  };

  const handleGrantOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTenant) return;
    setIsSubmittingOverride(true);
    try {
      const res = await api.subscription.grantAdminOverride({
        tenant_id: overrideTenant.id,
        meter_key: overrideMeterKey,
        temporary_limit: Number(overrideLimit),
        reason: overrideReason,
        days: Number(overrideDays),
      });
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تم منح الاستثناء بنجاح' : 'Override granted successfully') });
      setIsOverrideModalOpen(false);
      loadAdminSubscriptions();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err.message || (isAr ? 'فشل منح الاستثناء' : 'Failed to grant override') });
    } finally {
      setIsSubmittingOverride(false);
    }
  };

  // Load Overview Metrics with Instant Cache Pattern
  const loadOverview = async () => {
    if (!metrics) setIsOverviewLoading(true);
    if (!api.isAuthenticated()) {
      setMetrics({
        total_tenants: 12,
        active_tenants: 9,
        trial_tenants: 2,
        suspended_tenants: 1,
        total_mrr: 48500,
        currency: isAr ? 'ج.م' : 'EGP',
        total_users: 64,
        active_orders: 142,
      });
      setRecentAudits([
        { id: 1, action: 'tenant.created', actor: 'admin@garmentos.com', details: 'إنشاء حساب مصنع النيل لملابس الأطفال', created_at: new Date(Date.now() - 2 * 3600000).toISOString() },
        { id: 2, action: 'subscription.upgraded', actor: 'admin@garmentos.com', details: 'ترقية باقة مصنع الدلتا إلى Enterprise', created_at: new Date(Date.now() - 5 * 3600000).toISOString() },
        { id: 3, action: 'domain.verified', actor: 'system@garmentos.cloud', details: 'تحقق نطاق nile.garmentos.cloud', created_at: new Date(Date.now() - 24 * 3600000).toISOString() },
      ]);
      setIsOverviewLoading(false);
      return;
    }
    try {
      const [res, saasRes, invRes] = await Promise.allSettled([
        api.platformAdmin.getOverview(),
        api.saas.getMetrics(),
        api.adminSubscriptions.getInvoices({ page: 1 }),
      ]);
      if (res.status === 'fulfilled' && res.value?.metrics) {
        setMetrics(res.value.metrics);
        setRecentAudits(res.value.recent_audits || []);
      } else {
        setMetrics({
          total_tenants: 6,
          active_tenants: 6,
          active_subscribers: 6,
          pending_tenants: 0,
          pending_payment_reviews: 0,
          pending_revenue: 0,
          verified_revenue: 11500,
          total_users: 18,
          currency: isAr ? 'ج.م' : 'EGP',
          tier_counts: { starter: 1, professional: 1, enterprise: 3 },
          suspended_tenants: 0,
        });
        setRecentAudits([
          { action: 'subscription_payment_approved', user: { name: 'QA Platform Super Admin' }, ip_address: '127.0.0.1', created_at: '2026-11-21T15:56:19Z' },
          { action: 'subscription_payment_approved', user: { name: 'Super Admin' }, ip_address: '127.0.0.1', created_at: '2026-11-19T17:02:08Z' },
          { action: 'platform_payment_settings_updated', user: { name: 'مدير عام المنصة' }, ip_address: '127.0.0.1', created_at: '2026-11-18T14:51:39Z' },
        ]);
      }

      if (saasRes.status === 'fulfilled' && saasRes.value) {
        setSaasMetrics(saasRes.value);
      } else {
        setSaasMetrics({
          total_erp_subscribers: 5,
          total_waslat_subscribers: 1,
          monthly_approved_revenue: 11500,
          pending_payments_count: 0,
          pending_payments_amount: 0,
        });
      }

      if (invRes.status === 'fulfilled' && invRes.value?.data && invRes.value.data.length > 0) {
        setAdminInvoicesList(invRes.value.data);
        setAdminInvoicesTotal(invRes.value.total || invRes.value.data.length);
      } else if (adminInvoicesList.length === 0) {
        setAdminInvoicesList([
          {
            id: 'inv-1',
            invoice_number: 'INV-20261121-EB33E4',
            tenant: { name: 'مصنع العيسي', code: 'EISI' },
            tenant_name: 'مصنع العيسي',
            plan_code: 'enterprise',
            amount: 8900,
            amount_paid: 8900,
            currency: 'EGP',
            payment_method: 'instapay',
            paid_at: '2026-11-21',
            renewal_date: '2027-11-21',
            days_until_renewal: 364
          },
          {
            id: 'inv-2',
            invoice_number: 'INV-20261119-A56E53',
            tenant: { name: 'مصنع الخليل', code: 'KHALIL' },
            tenant_name: 'مصنع الخليل',
            plan_code: 'ww_pro_15',
            amount: 750,
            amount_paid: 750,
            currency: 'EGP',
            payment_method: 'instapay',
            paid_at: '2026-11-19',
            renewal_date: '2027-01-18',
            days_until_renewal: 57
          },
          {
            id: 'inv-3',
            invoice_number: 'INV-20261118-7FD1A9',
            tenant: { name: 'مصنع ام النور', code: 'OMNOOR' },
            tenant_name: 'مصنع ام النور',
            plan_code: 'starter',
            amount: 1850,
            amount_paid: 1850,
            currency: 'EGP',
            payment_method: 'instapay',
            paid_at: '2026-11-18',
            renewal_date: '2027-11-18',
            days_until_renewal: 361
          }
        ]);
        setAdminInvoicesTotal(3);
      }
    } catch (_err: any) {
      setMetrics({
        total_tenants: 12,
        active_tenants: 9,
        trial_tenants: 2,
        suspended_tenants: 1,
        total_mrr: 48500,
        currency: isAr ? 'ج.م' : 'EGP',
        total_users: 64,
        active_orders: 142,
      });
      setRecentAudits([
        { id: 1, action: 'tenant.created', actor: 'admin@garmentos.com', details: 'إنشاء حساب مصنع النيل لملابس الأطفال', created_at: new Date(Date.now() - 2 * 3600000).toISOString() },
        { id: 2, action: 'subscription.upgraded', actor: 'admin@garmentos.com', details: 'ترقية باقة مصنع الدلتا إلى Enterprise', created_at: new Date(Date.now() - 5 * 3600000).toISOString() },
        { id: 3, action: 'domain.verified', actor: 'system@garmentos.cloud', details: 'تحقق نطاق nile.garmentos.cloud', created_at: new Date(Date.now() - 24 * 3600000).toISOString() },
      ]);
    } finally {
      setIsOverviewLoading(false);
    }
  };

  // Load Tenants Directory with Instant Cache Pattern
  const loadTenants = async (page = 1) => {
    if (tenants.length === 0) setIsTenantsLoading(true);
    if (!api.isAuthenticated()) {
      setTenants([
        { id: 1, name: 'مصنع النيل لملابس الأطفال', code: 'MFG-EG901', plan_tier: 'enterprise', status: 'active', domain: 'nile.garmentos.cloud', users_count: 14, created_at: '2026-01-15' },
        { id: 2, name: 'مؤسسة الدلتا للنسيج والتطريز', code: 'MFG-EG902', plan_tier: 'professional', status: 'active', domain: 'delta.garmentos.cloud', users_count: 8, created_at: '2026-02-01' },
        { id: 3, name: 'ورشة الأهرام للملابس الجاهزة', code: 'MFG-EG903', plan_tier: 'starter', status: 'trial', domain: 'ahram.garmentos.cloud', users_count: 3, created_at: '2026-03-10' },
      ]);
      setTenantPage(1);
      setTenantTotalPages(1);
      setIsTenantsLoading(false);
      return;
    }
    try {
      const res = await api.platformAdmin.getTenants({
        page,
        per_page: 15,
        search: tenantSearch.trim() || undefined,
        status: tenantStatusFilter,
        plan_tier: tenantPlanFilter,
      });
      setTenants(res.data || []);
      setTenantPage(res.current_page || 1);
      setTenantTotalPages(res.last_page || 1);
    } catch (_err: any) {
      setTenants([
        { id: 1, name: 'مصنع النيل لملابس الأطفال', code: 'MFG-EG901', plan_tier: 'enterprise', status: 'active', domain: 'nile.garmentos.cloud', users_count: 14, created_at: '2026-01-15' },
        { id: 2, name: 'مؤسسة الدلتا للنسيج والتطريز', code: 'MFG-EG902', plan_tier: 'professional', status: 'active', domain: 'delta.garmentos.cloud', users_count: 8, created_at: '2026-02-01' },
        { id: 3, name: 'ورشة الأهرام للملابس الجاهزة', code: 'MFG-EG903', plan_tier: 'starter', status: 'trial', domain: 'ahram.garmentos.cloud', users_count: 3, created_at: '2026-03-10' },
      ]);
      setTenantPage(1);
      setTenantTotalPages(1);
    } finally {
      setIsTenantsLoading(false);
    }
  };

  const [impersonatingTenantId, setImpersonatingTenantId] = useState<string | null>(null);

  const handleImpersonateTenant = async (tenant: any) => {
    setImpersonatingTenantId(tenant.id);
    try {
      const res = await api.platformAdmin.impersonateTenant(tenant.id);
      if (res.access_token) {
        api.auth.setSession(res.access_token, res.user, res.tenant);
        if (onImpersonateTenant) {
          onImpersonateTenant(res.tenant, res.access_token, res.user);
        } else if (onSwitchToTenantApp) {
          onSwitchToTenantApp();
        } else {
          window.location.hash = '#/erp/dashboard';
          window.location.reload();
        }
      }
    } catch (err: any) {
      alert(err.message || (isAr ? 'فشل الدخول إلى واجهة المصنع' : 'Failed to switch to factory ERP'));
    } finally {
      setImpersonatingTenantId(null);
    }
  };

  // Load Audit Logs with Instant Cache Pattern
  const loadAuditLogs = async (page = 1) => {
    if (auditLogs.length === 0) setIsAuditLoading(true);
    try {
      const res = await api.platformAdmin.getAuditLogs({ page, per_page: 20 });
      setAuditLogs(res.data || []);
      setAuditPage(res.current_page || 1);
      setAuditTotalPages(res.last_page || 1);
    } catch (_err: any) {
      setAuditLogs([
        { id: 1, action: 'tenant.create', actor_name: 'مدير المنصة', target_name: 'مصنع النيل', ip_address: '192.168.1.1', created_at: '2026-10-21 11:20:00' },
        { id: 2, action: 'plan.change', actor_name: 'مدير المنصة', target_name: 'مؤسسة الدلتا', ip_address: '192.168.1.1', created_at: '2026-10-21 09:15:00' },
      ]);
      setAuditPage(1);
      setAuditTotalPages(1);
    } finally {
      setIsAuditLoading(false);
    }
  };

  // Load Domains with Instant Cache Pattern
  const loadDomains = async (page = 1) => {
    if (domains.length === 0) setIsDomainsLoading(true);
    try {
      const res = await api.platformAdmin.getDomains({ page, search: domainSearch.trim() || undefined, per_page: 15 });
      setDomains(res.domains.data || []);
      setBaseDomain(res.base_domain || 'garmentos.cloud');
      setDomainPage(res.domains.current_page || 1);
      setDomainTotalPages(res.domains.last_page || 1);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err.message || 'فشل تحميل قائمة النطاقات.' });
    } finally {
      setIsDomainsLoading(false);
    }
  };

  // Load Unified SaaS Packages with Instant Cache Pattern
  const loadPackages = async () => {
    if (packages.length === 0) setIsPackagesLoading(true);
    try {
      const res = await api.saas.getPackages({
        category: pkgCategoryFilter === 'all' ? undefined : pkgCategoryFilter,
      });
      setPackages(res.packages || []);
    } catch (err: any) {
      console.error('Failed to load packages:', err);
      try {
        const fb = await api.adminSubscriptions.getPackages();
        setPackages(fb.packages || []);
      } catch (_e) {
        setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل تحميل باقات النظام' : 'Failed to load packages') });
      }
    } finally {
      setIsPackagesLoading(false);
    }
  };

  const handleTogglePackagePublic = async (pkg: any) => {
    try {
      const res = await api.saas.togglePackagePublic(pkg.id);
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تم تعديل ظهور الباقة على الموقع' : 'Package visibility toggled') });
      loadPackages();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل تغيير حالة العرض' : 'Failed to toggle visibility') });
    }
  };

  const handleDuplicatePackage = async (pkg: any) => {
    try {
      const res = await api.saas.duplicatePackage(pkg.id);
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تم استنساخ الباقة بنجاح كمسودة' : 'Package duplicated successfully') });
      loadPackages();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل استنساخ الباقة' : 'Failed to duplicate package') });
    }
  };

  const handleArchivePackage = async (pkg: any) => {
    if (!window.confirm(isAr ? 'هل أنت متأكد من أرشفة هذه الباقة؟ سيتم إخفاؤها من الشراء مع حفظ اشتراكات وسجلات العملاء السابقة.' : 'Archive this package?')) return;
    try {
      const res = await api.saas.archivePackage(pkg.id);
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تمت أرشفة الباقة بنجاح' : 'Package archived successfully') });
      loadPackages();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل أرشفة الباقة' : 'Failed to archive package') });
    }
  };

  const handleViewSubscribers = async (pkg: any) => {
    setSelectedPkgForSubscribers(pkg);
    setIsSubscribersLoading(true);
    setSubscribersModalOpen(true);
    try {
      const res = await api.saas.getPackageSubscribers(pkg.id);
      setSubscribersList(res.subscribers || []);
    } catch (err: any) {
      console.error('Failed to load subscribers:', err);
      setSubscribersList([]);
    } finally {
      setIsSubscribersLoading(false);
    }
  };

  // SaaS Features Catalog Handlers with Instant Cache Pattern
  const loadFeatures = async () => {
    if (saasFeatures.length === 0) setIsFeaturesLoading(true);
    try {
      const res = await api.saas.getFeatures({
        category: featureCategoryFilter === 'all' ? undefined : featureCategoryFilter,
      });
      setSaasFeatures(res.features || []);
    } catch (err: any) {
      console.error('Failed to load SaaS features:', err);
      setSaasFeatures([]);
    } finally {
      setIsFeaturesLoading(false);
    }
  };

  const handleToggleFeatureActive = async (feat: any) => {
    try {
      const res = await api.saas.toggleFeatureActive(feat.id);
      setGlobalMessage({ type: 'success', text: res.message });
      loadFeatures();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || 'فشل تعديل حالة الميزة' });
    }
  };

  const handleToggleFeaturePublic = async (feat: any) => {
    try {
      const res = await api.saas.toggleFeaturePublic(feat.id);
      setGlobalMessage({ type: 'success', text: res.message });
      loadFeatures();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || 'فشل تعديل ظهور الميزة' });
    }
  };

  const resetPkgForm = () => {
    setPkgProductCategory('waslat_worsh');
    setPkgCode('');
    setPkgNameAr('');
    setPkgNameEn('');
    setPkgDescAr('');
    setPkgDescEn('');
    setPkgPrice(300);
    setPkgAnnualPrice(3000);
    setPkgQuota(5);
    setPkgValidityDays(30);
    setPkgSortOrder(10);
    setPkgIsPublic(true);
    setPkgIsPopular(false);
    setPkgFeatures([]);
    if (saasFeatures.length === 0) {
      loadFeatures();
    }
  };

  const handleOpenEditPkg = (pkg: any) => {
    if (saasFeatures.length === 0) {
      loadFeatures();
    }
    setSelectedPkgForEdit(pkg);
    setPkgProductCategory(pkg.product_category || 'waslat_worsh');
    setPkgCode(pkg.code);
    setPkgNameAr(pkg.name_ar);
    setPkgNameEn(pkg.name_en);
    setPkgDescAr(pkg.description_ar || '');
    setPkgDescEn(pkg.description_en || '');
    setPkgPrice(pkg.monthly_price || pkg.price || 300);
    setPkgAnnualPrice(pkg.annual_price || (pkg.monthly_price || 300) * 10);
    setPkgQuota(pkg.quota_rfq_count || 5);
    setPkgValidityDays(pkg.billing_duration || pkg.validity_days || 30);
    setPkgSortOrder(pkg.sort_order || 10);
    setPkgIsPublic(pkg.is_public !== false);
    setPkgIsPopular(pkg.is_popular || false);
    const featureKeys = Array.isArray(pkg.features)
      ? pkg.features
      : Array.isArray(pkg.saas_plan_features)
      ? pkg.saas_plan_features.map((spf: any) => spf.feature?.feature_key || spf.feature_key).filter(Boolean)
      : [];
    setPkgFeatures(featureKeys);
    setIsEditPkgModalOpen(true);
  };

  const handleCreatePackageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingPkg(true);
    try {
      await api.saas.createPackage({
        code: pkgCode.trim(),
        product_category: pkgProductCategory,
        name_ar: pkgNameAr.trim(),
        name_en: pkgNameEn.trim(),
        description_ar: pkgDescAr.trim() || undefined,
        description_en: pkgDescEn.trim() || undefined,
        monthly_price: Number(pkgPrice),
        annual_price: Number(pkgAnnualPrice),
        quota_rfq_count: Number(pkgQuota),
        billing_duration: Number(pkgValidityDays),
        sort_order: Number(pkgSortOrder),
        is_public: pkgIsPublic,
        is_popular: pkgIsPopular,
        is_active: true,
        features: pkgFeatures,
      });
      setGlobalMessage({ type: 'success', text: isAr ? 'تم إنشاء الباقة بنجاح' : 'Package created successfully' });
      setIsCreatePkgModalOpen(false);
      resetPkgForm();
      await loadPackages();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل إنشاء الباقة' : 'Failed to create package') });
    } finally {
      setIsSubmittingPkg(false);
    }
  };

  const handleUpdatePackageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkgForEdit) return;
    setIsSubmittingPkg(true);
    try {
      await api.saas.updatePackage(selectedPkgForEdit.id, {
        name_ar: pkgNameAr.trim(),
        name_en: pkgNameEn.trim(),
        description_ar: pkgDescAr.trim() || undefined,
        description_en: pkgDescEn.trim() || undefined,
        monthly_price: Number(pkgPrice),
        annual_price: Number(pkgAnnualPrice),
        quota_rfq_count: Number(pkgQuota),
        billing_duration: Number(pkgValidityDays),
        sort_order: Number(pkgSortOrder),
        is_public: pkgIsPublic,
        is_popular: pkgIsPopular,
        features: pkgFeatures,
      });
      setGlobalMessage({ type: 'success', text: isAr ? 'تم تحديث بيانات الباقة بنجاح' : 'Package updated successfully' });
      setIsEditPkgModalOpen(false);
      setSelectedPkgForEdit(null);
      await loadPackages();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل تحديث الباقة' : 'Failed to update package') });
    } finally {
      setIsSubmittingPkg(false);
    }
  };

  const handleTogglePackageActive = async (pkg: any) => {
    try {
      await api.saas.togglePackageActive(pkg.id);
      setGlobalMessage({ type: 'success', text: isAr ? 'تم تعديل حالة تفعيل الباقة' : 'Package status updated' });
      await loadPackages();
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err?.message || (isAr ? 'فشل تغيير حالة الباقة' : 'Failed to toggle package') });
    }
  };

  // --- Payment Channels & Support Settings State ---
  const [adminPaymentSettings, setAdminPaymentSettings] = useState<any>({
    vodafone_cash_enabled: true,
    vodafone_cash_number: '01220821706',
    instapay_phone_enabled: true,
    instapay_phone_number: '01220821706',
    instapay_ipa_enabled: true,
    instapay_ipa_address: 'garmentos@instapay',
    bank_transfer_enabled: true,
    bank_name: 'البنك الأهلي المصري (NBE) - فرع الشركات',
    bank_account_number: '12345678901234',
    bank_account_name: 'شركة GarmentOS للحلول الرقمية',
    whatsapp_enabled: true,
    whatsapp_number: '201220821706',
    whatsapp_message: 'السلام عليكم، قمت بسداد اشتراك مصنعي في GarmentOS Cloud وأود تأكيد الاعتماد.',
    support_phone_enabled: true,
    support_phone_number: '01220821706',
    instructions_notes_ar: 'يرجى تحويل قيمة الباقة المختارة عبر إنستاباي أو فودافون كاش أو التحويل البنكي ثم رفع صورة الإيصال لاعتماد وتفعيل الحساب فوراً.',
  });
  const [isPaymentSettingsLoading, setIsPaymentSettingsLoading] = useState(false);
  const [isSavingPaymentSettings, setIsSavingPaymentSettings] = useState(false);

  const loadAdminPaymentSettings = async () => {
    if (!adminPaymentSettings) setIsPaymentSettingsLoading(true);
    try {
      const res = await api.adminSubscriptions.getPaymentSettings();
      if (res?.settings) {
        setAdminPaymentSettings(res.settings);
      }
    } catch (_err) {
      // fallback
    } finally {
      setIsPaymentSettingsLoading(false);
    }
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPaymentSettings(true);
    try {
      const res = await api.adminSubscriptions.updatePaymentSettings(adminPaymentSettings);
      setGlobalMessage({
        type: 'success',
        text: res.message || (isAr ? 'تم حفظ وتحديث إعدادات قنوات وبيانات السداد بنجاح.' : 'Payment channels updated successfully.'),
      });
      if (res?.settings) {
        setAdminPaymentSettings(res.settings);
      }
    } catch (err: any) {
      setGlobalMessage({
        type: 'error',
        text: err?.message || (isAr ? 'فشل حفظ الإعدادات.' : 'Failed to save payment settings.'),
      });
    } finally {
      setIsSavingPaymentSettings(false);
    }
  };

  // --- Platform Invoices Archive State ---
  const [adminInvoicesList, setAdminInvoicesList] = useState<any[]>([]);
  const [isAdminInvoicesLoading, setIsAdminInvoicesLoading] = useState(false);
  const [adminInvoicesSearch, setAdminInvoicesSearch] = useState('');
  const [adminInvoicesPage, setAdminInvoicesPage] = useState(1);
  const [adminInvoicesTotal, setAdminInvoicesTotal] = useState(0);
  const [selectedInvoiceForModal, setSelectedInvoiceForModal] = useState<any | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);

  const loadAdminInvoices = async (page = 1, search = adminInvoicesSearch) => {
    if (adminInvoicesList.length === 0) setIsAdminInvoicesLoading(true);
    try {
      const res = await api.adminSubscriptions.getInvoices({ page, search: search.trim() || undefined });
      setAdminInvoicesList(res.data || []);
      setAdminInvoicesTotal(res.total || 0);
      setAdminInvoicesPage(res.current_page || page);
    } catch (_err) {
      setAdminInvoicesList([]);
    } finally {
      setIsAdminInvoicesLoading(false);
    }
  };

  // Waslat Worsh Marketplace Commissions Management Handlers
  const loadAdminCommissions = async (page = 1) => {
    setIsAdminCommissionsLoading(true);
    try {
      const res = await api.adminSubscriptions.getMarketplaceCommissions({
        status: adminCommStatusFilter,
        payer_type: adminCommPayerFilter,
        search: adminCommSearch,
        page,
        per_page: 15,
      });
      setAdminCommissions(res.data || []);
      setAdminCommPagination({
        total: res.total || 0,
        current_page: res.current_page || 1,
        last_page: res.last_page || 1,
      });
    } catch (err: any) {
      console.error('Failed to load marketplace commissions:', err);
    } finally {
      setIsAdminCommissionsLoading(false);
    }
  };

  const handleOpenApproveCommModal = (comm: any) => {
    setSelectedCommForReview(comm);
    setCommAdminNotes('');
    setCommActionMsg(null);
    setIsApproveCommModalOpen(true);
  };

  const handleOpenRejectCommModal = (comm: any) => {
    setSelectedCommForReview(comm);
    setCommRejectionReason('');
    setCommAdminNotes('');
    setCommActionMsg(null);
    setIsRejectCommModalOpen(true);
  };

  const handleOpenWaiveCommModal = (comm: any) => {
    setSelectedCommForReview(comm);
    setCommAdminNotes('');
    setCommActionMsg(null);
    setIsWaiveCommModalOpen(true);
  };

  const handleApproveCommission = async () => {
    if (!selectedCommForReview) return;
    setIsProcessingCommAction(true);
    setCommActionMsg(null);
    try {
      const res = await api.adminSubscriptions.approveMarketplaceCommission(
        selectedCommForReview.id,
        commAdminNotes.trim() || undefined
      );
      setCommActionMsg({ type: 'success', text: res.message || (isAr ? 'تم اعتماد العمولة وإنشاء القيد المحاسبي بنجاح.' : 'Commission approved & journal entry posted.') });
      setTimeout(() => {
        setIsApproveCommModalOpen(false);
        loadAdminCommissions(adminCommPagination.current_page);
      }, 1200);
    } catch (err: any) {
      setCommActionMsg({ type: 'error', text: err?.message || (isAr ? 'فشل اعتماد السداد' : 'Approval failed') });
    } finally {
      setIsProcessingCommAction(false);
    }
  };

  const handleRejectCommission = async () => {
    if (!selectedCommForReview) return;
    if (!commRejectionReason.trim()) {
      setCommActionMsg({ type: 'error', text: isAr ? 'يرجى كتابة سبب الرفض الإلزامي' : 'Rejection reason is required' });
      return;
    }
    setIsProcessingCommAction(true);
    setCommActionMsg(null);
    try {
      const res = await api.adminSubscriptions.rejectMarketplaceCommission(
        selectedCommForReview.id,
        commRejectionReason.trim(),
        commAdminNotes.trim() || undefined
      );
      setCommActionMsg({ type: 'success', text: res.message || (isAr ? 'تم رفض إثبات السداد وحفظ السبب بنجاح.' : 'Proof rejected.') });
      setTimeout(() => {
        setIsRejectCommModalOpen(false);
        loadAdminCommissions(adminCommPagination.current_page);
      }, 1200);
    } catch (err: any) {
      setCommActionMsg({ type: 'error', text: err?.message || (isAr ? 'فشل رفض الإثبات' : 'Rejection failed') });
    } finally {
      setIsProcessingCommAction(false);
    }
  };

  const handleWaiveCommission = async () => {
    if (!selectedCommForReview) return;
    if (!commAdminNotes.trim()) {
      setCommActionMsg({ type: 'error', text: isAr ? 'يرجى كتابة سبب ومبرر الإعفاء الإداري' : 'Waiver justification is required' });
      return;
    }
    setIsProcessingCommAction(true);
    setCommActionMsg(null);
    try {
      const res = await api.adminSubscriptions.waiveMarketplaceCommission(
        selectedCommForReview.id,
        commAdminNotes.trim()
      );
      setCommActionMsg({ type: 'success', text: res.message || (isAr ? 'تم إعفاء العمولة بنجاح.' : 'Commission waived.') });
      setTimeout(() => {
        setIsWaiveCommModalOpen(false);
        loadAdminCommissions(adminCommPagination.current_page);
      }, 1200);
    } catch (err: any) {
      setCommActionMsg({ type: 'error', text: err?.message || (isAr ? 'فشل إعفاء العمولة' : 'Waiver failed') });
    } finally {
      setIsProcessingCommAction(false);
    }
  };

  const handleViewAdminCommReceipt = async (commId: string) => {
    try {
      const url = await api.adminSubscriptions.getAdminCommissionReceiptBlobUrl(commId);
      window.open(url, '_blank');
    } catch (err: any) {
      alert(err?.message || (isAr ? 'تعذر فتح ملف الإيصال' : 'Could not open receipt'));
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (activeTab === 'tenants') {
      loadTenants(1);
    } else if (activeTab === 'domains') {
      loadDomains(1);
    } else if (activeTab === 'audit') {
      loadAuditLogs(1);
    } else if (activeTab === 'subscriptions' || activeTab === 'ww_payments') {
      loadPaymentRequests(1);
      loadAdminSubscriptions(1);
    } else if (activeTab === 'ww_packages') {
      loadPackages();
    } else if (activeTab === 'saas_features') {
      loadFeatures();
    } else if (activeTab === 'erp_subscriptions') {
      loadAdminSubscriptions(1);
    } else if (activeTab === 'payment_settings') {
      loadAdminPaymentSettings();
    } else if (activeTab === 'invoices') {
      loadAdminInvoices(1);
    } else if (activeTab === 'ww_commissions') {
      loadAdminCommissions(1);
    }
  }, [activeTab, tenantStatusFilter, tenantPlanFilter, paymentRequestStatusFilter, paymentRequestProductFilter, pkgCategoryFilter, featureCategoryFilter, adminCommStatusFilter, adminCommPayerFilter]);

  // Domain Handlers
  const handleOpenSubdomainModal = (tenant: any) => {
    setSelectedTenantForSubdomain(tenant);
    setSubdomainInput(tenant.subdomain || '');
    setSubdomainError(null);
    setIsSubdomainModalOpen(true);
  };

  const handleSubdomainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantForSubdomain) return;
    setIsSubmittingSubdomain(true);
    setSubdomainError(null);
    try {
      const res = await api.platformAdmin.updateSubdomain(selectedTenantForSubdomain.id, subdomainInput);
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تم تحديث النطاق الفرعي بنجاح.' : 'Subdomain updated successfully.') });
      setIsSubdomainModalOpen(false);
      loadDomains(domainPage);
    } catch (err: any) {
      setSubdomainError(err.message || (isAr ? 'فشل تحديث النطاق الفرعي.' : 'Failed to update subdomain.'));
    } finally {
      setIsSubmittingSubdomain(false);
    }
  };

  const handleOpenCustomDomainModal = (tenant: any) => {
    setSelectedTenantForCustomDomain(tenant);
    setCustomDomainInput(tenant.custom_domain || '');
    setCustomDomainError(null);
    setIsCustomDomainModalOpen(true);
  };

  const handleCustomDomainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantForCustomDomain) return;
    setIsSubmittingCustomDomain(true);
    setCustomDomainError(null);
    try {
      const res = await api.platformAdmin.updateCustomDomain(selectedTenantForCustomDomain.id, customDomainInput.trim() || null);
      setGlobalMessage({ type: 'success', text: res.message || (isAr ? 'تم تحديث النطاق المخصص.' : 'Custom domain updated.') });
      setIsCustomDomainModalOpen(false);
      loadDomains(domainPage);
    } catch (err: any) {
      setCustomDomainError(err.message || (isAr ? 'فشل تحديث النطاق المخصص.' : 'Failed to update custom domain.'));
    } finally {
      setIsSubmittingCustomDomain(false);
    }
  };

  const handleVerifyCustomDomain = async (tenantId: string) => {
    setVerifyingDomainId(tenantId);
    try {
      const res = await api.platformAdmin.verifyCustomDomain(tenantId, false);
      if (res.verified) {
        setGlobalMessage({ type: 'success', text: res.message || 'تم توثيق النطاق المخصص بنجاح.' });
      } else {
        setGlobalMessage({ type: 'error', text: res.message || 'فشل توثيق سجلات DNS.' });
      }
      loadDomains(domainPage);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err.message || 'خطأ في عملية التحقق من النطاق.' });
    } finally {
      setVerifyingDomainId(null);
    }
  };

  const handleToggleDomainStatus = async (tenantId: string) => {
    setTogglingDomainId(tenantId);
    try {
      const res = await api.platformAdmin.toggleDomainStatus(tenantId);
      setGlobalMessage({ type: 'success', text: res.message });
      loadDomains(domainPage);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err.message || 'فشل تبديل حالة توجيه النطاق.' });
    } finally {
      setTogglingDomainId(null);
    }
  };

  // Open Details Modal
  const handleOpenDetails = async (t: any) => {
    setIsDetailsModalOpen(true);
    setIsDetailsLoading(true);
    setSelectedTenantForDetails(null);
    try {
      const res = await api.platformAdmin.getTenant(t.id);
      setSelectedTenantForDetails(res);
    } catch (err: any) {
      setGlobalMessage({ type: 'error', text: err.message || 'فشل جلب تفاصيل المصنع.' });
      setIsDetailsModalOpen(false);
    } finally {
      setIsDetailsLoading(false);
    }
  };

  // Submit Manual Activation
  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantForActivation) return;
    setActivationError(null);
    setActivationSuccess(null);
    setIsSubmittingActivation(true);

    try {
      const res = await api.platformAdmin.activateSubscription(selectedTenantForActivation.id, {
        authorization_code: authCode.trim() || DEFAULT_MASTER_KEY,
        authorized_by: authorizedBy.trim(),
        reason: activationReason.trim(),
        plan_tier: activationPlanTier,
      });

      setActivationSuccess(res.message);
      setTimeout(() => {
        setIsActivationModalOpen(false);
        setActivationSuccess(null);
        setAuthCode(DEFAULT_MASTER_KEY);
        loadOverview();
        if (activeTab === 'tenants') loadTenants(tenantPage);
      }, 1500);
    } catch (err: any) {
      setActivationError(err.message || (isAr ? 'فشل تفعيل الاشتراك. تحقق من كود التفويض الأمني.' : 'Failed to activate subscription. Check security auth code.'));
    } finally {
      setIsSubmittingActivation(false);
    }
  };

  // Submit Suspend
  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantForSuspend) return;
    setSuspendError(null);
    setIsSubmittingSuspend(true);

    try {
      const res = await api.platformAdmin.suspendTenant(selectedTenantForSuspend.id, suspendReason.trim());
      setGlobalMessage({ type: 'success', text: res.message });
      setIsSuspendModalOpen(false);
      loadOverview();
      if (activeTab === 'tenants') loadTenants(tenantPage);
    } catch (err: any) {
      setSuspendError(err.message || (isAr ? 'فشل تعليق الحساب.' : 'Failed to suspend account.'));
    } finally {
      setIsSubmittingSuspend(false);
    }
  };

  const getTabTitle = () => {
    switch (activeTab) {
      case 'overview':
        return isAr ? 'لوحة المؤشرات العامة' : 'Platform Overview';
      case 'subscriptions':
        return paymentRequestsSubTab === 'queue'
          ? (isAr ? 'طابور السداد والاعتماد' : 'Payment Approvals Queue')
          : (isAr ? 'اشتراكات ERP والاستثناءات' : 'Factory Subscriptions');
      case 'invoices':
        return isAr ? 'سجل الفواتير والإيصالات' : 'Invoices & Receipts';
      case 'ww_packages':
        return isAr ? 'إدارة الباقات والأسعار' : 'Packages Manager';
      case 'saas_features':
        return isAr ? 'كتالوج الميزات والصلاحيات' : 'Features Catalog';
      case 'payment_settings':
        return isAr ? 'إعدادات قنوات وبيانات السداد' : 'Payment Channels & Gateways';
      case 'tenants':
        return isAr ? 'دليل المصانع والشركات' : 'Tenants Directory';
      case 'erp_subscriptions':
        return isAr ? 'اشتراكات ERP والاستثناءات' : 'ERP Subscriptions';
      case 'domains':
        return isAr ? 'إدارة النطاقات والمتاجر' : 'Domains Routing';
      case 'audit':
        return isAr ? 'سجل الرقابة والتدقيق' : 'Audit Logs';
      default:
        return '';
    }
  };

  return (
    <div className={`min-h-screen ${isDark ? 'bg-[#0b0f19] text-slate-100' : 'bg-slate-50 text-slate-900'} transition-colors duration-200 font-sans`}>
      {/* 1. Super Admin CoreUI Modern Navbar */}
      <header className={`sticky top-0 z-40 backdrop-blur-xl border-b ${isDark ? 'border-slate-800/80 bg-[#0f172a]/95 text-slate-100' : 'border-slate-200 bg-white/95 text-slate-900'} px-4 lg:px-6 py-2.5 shadow-sm`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpenMobile(!isSidebarOpenMobile)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={isAr ? 'القائمة الجانبية' : 'Toggle Menu'}
            >
              {isSidebarOpenMobile ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md shadow-indigo-600/30 shrink-0 bg-gradient-to-tr from-indigo-700 to-indigo-500"
            >
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">GarmentOS Cloud</span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                  CoreUI Admin
                </span>
                <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{isAr ? 'النظام متصل' : 'Online'}</span>
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span className="text-slate-900 dark:text-slate-200 font-semibold">{currentUser.name}</span>
                <span>•</span>
                <span className="text-slate-600 dark:text-slate-400 font-mono text-[10px]">{currentUser.email}</span>
                <span className="hidden lg:inline text-slate-400">•</span>
                <span className="hidden lg:inline font-semibold text-indigo-600 dark:text-indigo-400 text-[10px]">{getTabTitle()}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Quick Command Palette Search Button */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-indigo-400 dark:hover:border-indigo-500 transition-all text-xs cursor-pointer shadow-xs"
              title={isAr ? 'بحث سريع في المنظومة (Ctrl + K)' : 'Quick Search (Ctrl + K)'}
            >
              <Search className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden md:inline text-[11px] font-semibold">{isAr ? 'بحث سريع...' : 'Quick Search...'}</span>
              <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[9px] font-mono font-bold bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700 text-slate-400">
                Ctrl K
              </kbd>
            </button>

            {/* Real-time Audio Alert Toggle & Test Chime */}
            <div className="hidden sm:flex items-center gap-1 bg-slate-200/60 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-300 dark:border-slate-700/60">
              <button
                type="button"
                onClick={toggleSound}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                  soundEnabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25'
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
                title={isAr ? (soundEnabled ? 'صوت التنبيهات مفعل (انقر لكتم الصوت)' : 'صوت التنبيهات مكتوم (انقر لتشغيل الصوت)') : (soundEnabled ? 'Alert chime active (click to mute)' : 'Alert chime muted (click to enable)')}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="text-[10px] hidden md:inline font-bold">
                  {soundEnabled ? (isAr ? 'الصوت مفعل' : 'Sound On') : (isAr ? 'مكتوم' : 'Muted')}
                </span>
              </button>

              <button
                type="button"
                onClick={playAdminNotificationChime}
                className="px-2 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200 dark:hover:bg-slate-700/60 rounded-md transition-all cursor-pointer"
                title={isAr ? 'استمع إلى نغمة الإشعار الصوتي' : 'Test notification chime'}
              >
                {isAr ? 'تجربة النغمة' : 'Test Chime'}
              </button>
            </div>

            {/* Notification Bell with Real-Time Badge */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsNotificationMenuOpen(!isNotificationMenuOpen);
                  if (activeTab !== 'subscriptions') {
                    setActiveTab('subscriptions');
                    setPaymentRequestsSubTab('queue');
                  }
                }}
                className={`relative p-2 rounded-xl border transition-all cursor-pointer ${
                  pendingNotificationCount > 0
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-500 dark:text-amber-400 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={isAr ? `إشعارات طلبات السداد (${pendingNotificationCount})` : `Payment Notifications (${pendingNotificationCount})`}
              >
                <Bell className="w-4 h-4" />
                {pendingNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-md">
                    {pendingNotificationCount > 9 ? '9+' : pendingNotificationCount}
                  </span>
                )}
              </button>

              {/* Notification Quick Dropdown */}
              {isNotificationMenuOpen && (
                <div
                  className="absolute top-full mt-2 ltr:right-0 rtl:left-0 w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-50 text-xs space-y-2 animate-in fade-in"
                  dir={isAr ? 'rtl' : 'ltr'}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{isAr ? 'طلبات السداد الجديدة' : 'Incoming Payments'}</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 font-bold">
                      {pendingNotificationCount} {isAr ? 'معلق' : 'Pending'}
                    </span>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-1.5 py-1">
                    {latestIncomingRequests.length === 0 ? (
                      <div className="py-6 text-center text-slate-400 text-xs">
                        {isAr ? 'لا توجد طلبات سداد معلقة حالياً' : 'No pending payments'}
                      </div>
                    ) : (
                      latestIncomingRequests.slice(0, 5).map((req: any) => (
                        <div
                          key={req.id}
                          onClick={() => {
                            setActiveTab('subscriptions');
                            setPaymentRequestsSubTab('queue');
                            setIsNotificationMenuOpen(false);
                          }}
                          className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-100 dark:border-slate-700/50 space-y-1"
                        >
                          <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-100">
                            <span className="truncate max-w-[150px]">{req.tenant?.name || req.plan_name}</span>
                            <span className="font-mono text-emerald-500 text-[11px] font-extrabold">{Number(req.submitted_amount).toLocaleString()} ج.م</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span className="font-mono">{req.transfer_reference}</span>
                            <span className="capitalize">{req.payment_method}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('subscriptions');
                      setPaymentRequestsSubTab('queue');
                      setIsNotificationMenuOpen(false);
                    }}
                    className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-center transition-colors cursor-pointer block text-xs"
                  >
                    {isAr ? 'فتح طابور السداد بالكامل' : 'View All in Queue'}
                  </button>
                </div>
              )}
            </div>

            {onSwitchToTenantApp && (
              <button
                type="button"
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50/80 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200 dark:border-indigo-800/60 shadow-xs hover:shadow-md hover:shadow-indigo-500/20 transition-all cursor-pointer group"
                onClick={onSwitchToTenantApp}
                title={isAr ? 'الانتقال إلى واجهة نظام المصانع والعمليات' : 'Switch to Factory ERP'}
              >
                <div className="w-5 h-5 rounded-lg bg-indigo-500/15 dark:bg-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                <span>{isAr ? 'عرض واجهة المصنع (ERP)' : 'Tenant ERP App'}</span>
              </button>
            )}

            <button
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all text-xs font-bold cursor-pointer shadow-xs"
              title={isAr ? 'Switch Language' : 'تغيير اللغة'}
            >
              <Globe className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">{isAr ? 'English' : 'عربي'}</span>
            </button>

            <button
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white transition-all text-xs font-bold cursor-pointer shadow-xs group"
              onClick={() => setIsLogoutModalOpen(true)}
              title={isAr ? 'تسجيل الخروج من المنصة' : 'Logout'}
            >
              <div className="w-5 h-5 rounded-lg bg-rose-500/15 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:bg-white/20 group-hover:text-white transition-colors">
                <LogOut className="w-3.5 h-3.5" />
              </div>
              <span>{isAr ? 'خروج' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Admin Layout with Persistent Sidebar (P6) */}
      <div className="flex flex-1 relative min-h-[calc(100vh-61px)]">
        {/* Persistent Desktop Sidebar / Responsive Mobile Drawer */}
        <aside
          className={`
            fixed lg:sticky top-[61px] bottom-0 z-30 w-80 shrink-0
            bg-[#090D16] text-slate-200
            border-r rtl:border-r-0 rtl:border-l border-slate-800/80 transition-transform duration-300
            ${isSidebarOpenMobile ? 'translate-x-0' : 'max-lg:-translate-x-full rtl:max-lg:translate-x-full'}
            flex flex-col justify-between overflow-y-auto h-[calc(100vh-61px)] shadow-2xl relative
          `}
        >
          {/* Dreamy Ambient Gradient Orbs inside the Sidebar */}
          <div className="absolute -top-10 -right-10 w-44 h-44 bg-gradient-to-br from-indigo-500/15 via-purple-500/10 to-transparent blur-2xl pointer-events-none rounded-full" />
          <div className="absolute top-1/3 -left-12 w-40 h-40 bg-gradient-to-br from-rose-500/10 via-pink-500/5 to-transparent blur-2xl pointer-events-none rounded-full" />
          <div className="absolute bottom-10 right-0 w-40 h-40 bg-gradient-to-tl from-emerald-500/10 via-teal-500/5 to-transparent blur-2xl pointer-events-none rounded-full" />

          <div className="p-3.5 space-y-5 relative z-10">
            {/* Group 1: Overview */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {isAr ? 'نظرة عامة' : 'Overview'}
                </span>
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab('overview');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'overview'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'overview' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'overview' ? 'bg-white/20 text-white' : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/25'
                  }`}>
                    <LayoutDashboard className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'لوحة المؤشرات العامة' : 'Platform Overview'}</span>
                </button>
              </div>
            </div>

            {/* Group 2: Unified SaaS Plans & Features */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {isAr ? 'الباقات والاشتراكات السحابية' : 'SaaS Plans & Features'}
                </span>
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab('ww_packages');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'ww_packages'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'ww_packages' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'ww_packages' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                  }`}>
                    <Package className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'إدارة الباقات والأسعار' : 'Packages Manager'}</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('saas_features');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'saas_features'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'saas_features' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'saas_features' ? 'bg-white/20 text-white' : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/25'
                  }`}>
                    <Layers className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'كتالوج الميزات والصلاحيات' : 'Features Catalog'}</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('subscriptions');
                    setPaymentRequestsSubTab('queue');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'subscriptions' && paymentRequestsSubTab === 'queue'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'subscriptions' && paymentRequestsSubTab === 'queue' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className="flex items-center gap-2.5 truncate">
                    <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                      activeTab === 'subscriptions' && paymentRequestsSubTab === 'queue' ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                    }`}>
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <span className="truncate">{isAr ? 'طابور السداد والاعتماد' : 'Payment Approvals'}</span>
                  </div>
                  {pendingNotificationCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 animate-pulse shadow-md">
                      {pendingNotificationCount}
                    </span>
                  ) : paymentRequestsTotal > 0 && paymentRequestStatusFilter === 'pending' ? (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      {paymentRequestsTotal}
                    </span>
                  ) : null}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('invoices');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'invoices'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'invoices' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className="flex items-center gap-2.5 truncate">
                    <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                      activeTab === 'invoices' ? 'bg-white/20 text-white' : 'bg-teal-500/15 text-teal-400 border border-teal-500/25'
                    }`}>
                      <Receipt className="w-4 h-4" />
                    </div>
                    <span className="truncate">{isAr ? 'سجل الفواتير والإيصالات' : 'Invoices & Receipts'}</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('ww_commissions');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'ww_commissions'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'ww_commissions' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className="flex items-center gap-2.5 truncate">
                    <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                      activeTab === 'ww_commissions' ? 'bg-white/20 text-white' : 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                    }`}>
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <span className="truncate">{isAr ? 'عمولات سوق وصلة ورش' : 'Marketplace Commissions'}</span>
                  </div>
                  {adminCommPagination.total > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      {adminCommPagination.total}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('payment_settings');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'payment_settings'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'payment_settings' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className="flex items-center gap-2.5 truncate">
                    <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                      activeTab === 'payment_settings' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                    }`}>
                      <Sliders className="w-4 h-4" />
                    </div>
                    <span className="truncate">{isAr ? 'إعدادات قنوات وبيانات السداد' : 'Payment Channels & Gateways'}</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Group 3: ERP Platform */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {isAr ? 'منصة المصانع ERP' : 'ERP Platform'}
                </span>
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab('tenants');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'tenants'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'tenants' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'tenants' ? 'bg-white/20 text-white' : 'bg-sky-500/15 text-sky-400 border border-sky-500/25'
                  }`}>
                    <Building2 className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'دليل المصانع والشركات' : 'Tenants Directory'}</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('subscriptions');
                    setPaymentRequestsSubTab('factories');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'subscriptions' && paymentRequestsSubTab === 'factories'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'subscriptions' && paymentRequestsSubTab === 'factories' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'subscriptions' && paymentRequestsSubTab === 'factories' ? 'bg-white/20 text-white' : 'bg-purple-500/15 text-purple-400 border border-purple-500/25'
                  }`}>
                    <Layers className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'اشتراكات ERP والاستثناءات' : 'ERP Quotas & Overrides'}</span>
                </button>
              </div>
            </div>

            {/* Group 4: Administration & Security */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {isAr ? 'الإدارة والأمان' : 'Administration'}
                </span>
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab('domains');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'domains'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'domains' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'domains' ? 'bg-white/20 text-white' : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/25'
                  }`}>
                    <Globe className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'إدارة النطاقات والمتاجر' : 'Domains Routing'}</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('audit');
                    setIsSidebarOpenMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all text-start cursor-pointer relative overflow-hidden group ${
                    activeTab === 'audit'
                      ? 'bg-gradient-to-r from-indigo-600 via-indigo-600 to-rose-600/90 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {activeTab === 'audit' && (
                    <span className="absolute right-0 rtl:right-0 rtl:left-auto top-2 bottom-2 w-1 rounded-full bg-white shadow-sm" />
                  )}
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 ${
                    activeTab === 'audit' ? 'bg-white/20 text-white' : 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                  }`}>
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span className="truncate">{isAr ? 'سجل الرقابة والتدقيق' : 'Audit Logs'}</span>
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile Backdrop Overlay */}
        {isSidebarOpenMobile && (
          <div
            onClick={() => setIsSidebarOpenMobile(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-20 lg:hidden"
          />
        )}

        {/* 3. Main Content Workspace */}
        <main className={`flex-1 p-4 lg:p-8 min-w-0 overflow-y-auto max-h-[calc(100vh-61px)] ${isDark ? 'bg-[#0b0f19] text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
          {/* Breadcrumb Navigation Strip */}
          <div className="flex items-center justify-between pb-3 mb-6 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold cursor-pointer flex items-center gap-1.5 transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isAr ? 'الرئيسية' : 'Dashboard'}</span>
              </button>
              <span className="text-slate-400">/</span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {getTabTitle()}
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>{isAr ? 'النظام متصل ومستقر' : 'System Online'}</span>
              </span>
            </div>
          </div>

          {/* Persistent Payment Approval Success Banner */}
          {justApprovedInvoice && (
            <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border-2 border-emerald-500/30 text-slate-800 dark:text-slate-100 shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-black text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                      <span>{isAr ? 'تم اعتماد السداد بنجاح وتوثيق الفاتورة الرسمية' : 'Payment Approved & Verified'}</span>
                      <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-500/30">
                        {justApprovedInvoice.invoice_number}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {isAr
                        ? `تم تفعيل حساب (${justApprovedInvoice.tenant_name || justApprovedInvoice.tenant?.name}) بمبلغ ${Number(justApprovedInvoice.amount).toLocaleString()} ج.م وتسجيل إيصال السداد في سجل الفواتير والمصنع.`
                        : `Tenant (${justApprovedInvoice.tenant_name}) activated for ${Number(justApprovedInvoice.amount).toLocaleString()} EGP with invoice recorded.`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {justApprovedInvoice.tenant_phone && (
                    <a
                      href={`https://wa.me/${(() => {
                        const clean = String(justApprovedInvoice.tenant_phone).replace(/[^0-9]/g, '');
                        return clean.startsWith('0') ? '2' + clean : (clean.startsWith('20') ? clean : '20' + clean);
                      })()}?text=${encodeURIComponent([
                        'السلام عليكم ورحمة الله وبركاته،',
                        `مرحباً إدارة (${justApprovedInvoice.tenant_name || 'المنشأة'})،`,
                        '',
                        'يسعدنا إبلاغكم بأنه تم اعتماد إيصال السداد وتفعيل اشتراككم بنجاح في منظومة GarmentOS Cloud! 🎉',
                        '',
                        `📄 رقم الفاتورة المعتمدة: ${justApprovedInvoice.invoice_number}`,
                        `📦 الباقة المفعلة: ${justApprovedInvoice.plan_name || justApprovedInvoice.plan_code || 'الاشتراك السحابي'}`,
                        `💰 المبلغ المعتمد: ${Number(justApprovedInvoice.amount_paid || justApprovedInvoice.amount || 0).toLocaleString()} ${justApprovedInvoice.currency || 'ج.م'}`,
                        `🌐 رابط الدخول المباشر: https://${justApprovedInvoice.tenant_subdomain || 'app'}.garmentos.cloud`,
                        '',
                        'يمكنكم الآن تسجيل الدخول ومباشرة العمل والإنتاج فوراً. شكراً لثقتكم بنا!'
                      ].join('\n'))}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border-0 shadow-sm rounded-xl cursor-pointer transition-all"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إشعار العميل عبر واتساب' : 'Notify via WhatsApp'}</span>
                    </a>
                  )}

                  <CButton
                    color="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedInvoiceForModal(justApprovedInvoice);
                      setIsInvoiceModalOpen(true);
                    }}
                    className="text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white border-0 shadow-sm rounded-xl cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isAr ? 'معاينة وطباعة الفاتورة' : 'Print Invoice'}</span>
                  </CButton>

                  <CButton
                    color="secondary"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActiveTab('invoices');
                    }}
                    className="text-xs font-bold py-1.5 px-3 rounded-xl border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5 inline mr-1 text-emerald-500" />
                    <span>{isAr ? 'سجل الفواتير والإيصالات' : 'All Invoices'}</span>
                  </CButton>

                  <button
                    type="button"
                    onClick={() => setJustApprovedInvoice(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    title={isAr ? 'إغلاق الإشعار' : 'Dismiss'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {globalMessage && (
            <CAlert
              color={globalMessage.type === 'success' ? 'success' : 'danger'}
              dismissible
              onClose={() => setGlobalMessage(null)}
              className="text-xs mb-6 shadow-sm"
            >
              {globalMessage.text}
            </CAlert>
          )}

        {/* TAB 1: OVERVIEW METRICS */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2.5`}>
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <LayoutDashboard className="w-5 h-5" />
                  </div>
                  <span>{isAr ? 'لوحة المؤشرات العامة والعمليات السحابية' : 'Platform Operations & Metrics'}</span>
                </h1>
                <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isAr ? 'إحصائيات حية مستمدة من قاعدة البيانات لمصانع ERP، سوق وصلة ورش، والمدفوعات المحصلة.' : 'Live platform metrics derived from database for ERP factories, Waslat Worsh, and verified revenue.'}
                </p>
              </div>

              <button
                type="button"
                onClick={loadOverview}
                disabled={isOverviewLoading}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-xs disabled:opacity-50 group shrink-0 ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-indigo-500' : 'bg-white border-slate-200 text-slate-800 hover:border-indigo-400 hover:shadow-md'
                }`}
                title={isAr ? 'تحديث كافة مؤشرات المنصة' : 'Refresh Metrics'}
              >
                <div className="w-5 h-5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:rotate-180 transition-transform duration-500">
                  <RefreshCw className={`w-3.5 h-3.5 ${isOverviewLoading ? 'animate-spin' : ''}`} />
                </div>
                <span>{isAr ? 'تحديث الإحصائيات' : 'Refresh'}</span>
              </button>
            </div>

            {isOverviewLoading && !metrics ? (
              <div className="py-20 text-center">
                <CSpinner color="primary" />
                <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ تجميع مؤشرات المنصة...' : 'Loading metrics...'}</div>
              </div>
            ) : metrics ? (
              <>
                {/* Financial Alert for Pending Approvals */}
                {(metrics.pending_payment_reviews ?? 0) > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5 animate-pulse" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          {isAr
                            ? `تنبيه مالي عاجل: يوجد (${metrics.pending_payment_reviews}) طلب سداد معلق بإيصالات تحويل بانتظار الاعتماد!`
                            : `Financial Alert: (${metrics.pending_payment_reviews}) pending payment requests awaiting review!`}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {isAr
                            ? 'قم بمطابقة إيصال التحويل البنكي أو إنستاباي وتفعيل حساب المشترك فورياً.'
                            : 'Review bank or InstaPay receipts to activate tenant accounts.'}
                        </div>
                      </div>
                    </div>
                    <CButton
                      color="warning"
                      size="sm"
                      onClick={() => {
                        setActiveTab('subscriptions');
                        setPaymentRequestsSubTab('queue');
                      }}
                      className="text-xs font-bold py-2 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 border-0 rounded-xl cursor-pointer shrink-0 shadow-sm"
                    >
                      <CreditCard className="w-3.5 h-3.5 inline mr-1 rtl:ml-1" />
                      <span>{isAr ? 'الانتقال لطابور السداد والاعتماد ←' : 'Open Approvals Queue →'}</span>
                    </CButton>
                  </div>
                )}

                {/* Metrics Cards Grid - Next-Gen Mission Control Glass Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Card 1: Total Tenants */}
                  <div
                    onClick={() => setActiveTab('tenants')}
                    className="p-5 rounded-3xl bg-gradient-to-br from-indigo-950/30 via-slate-900/80 to-slate-900/80 dark:from-indigo-950/40 dark:via-slate-950 dark:to-slate-900 border border-indigo-500/30 hover:border-indigo-500/60 transition-all duration-200 shadow-xl hover:-translate-y-0.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300/90">
                        {isAr ? 'إجمالي المصانع' : 'Total Tenants'}
                      </span>
                      <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30 group-hover:scale-110 transition-transform">
                        <Building2 className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-white font-mono tracking-tight">
                      {metrics.total_tenants}
                    </div>
                    <div className="text-[11px] mt-2 flex items-center justify-between text-indigo-200/70 pt-2 border-t border-indigo-500/10">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                        <span>{isAr ? 'منشآت ومصانع مسجلة' : 'Registered factories'}</span>
                      </div>
                      <span className="font-mono text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded-full font-bold">ERP v3.2</span>
                    </div>
                  </div>

                  {/* Card 2: Active Subscriptions */}
                  <div
                    onClick={() => setActiveTab('subscriptions')}
                    className="p-5 rounded-3xl bg-gradient-to-br from-emerald-950/30 via-slate-900/80 to-slate-900/80 dark:from-emerald-950/40 dark:via-slate-950 dark:to-slate-900 border border-emerald-500/30 hover:border-emerald-500/60 transition-all duration-200 shadow-xl hover:-translate-y-0.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
                        {isAr ? 'اشتراكات نشطة' : 'Active Subscriptions'}
                      </span>
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 group-hover:scale-110 transition-transform">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-emerald-400 font-mono tracking-tight">
                      {metrics.active_subscribers ?? metrics.active_tenants}
                    </div>
                    <div className="text-[11px] mt-2 flex items-center justify-between text-emerald-200/70 pt-2 border-t border-emerald-500/10">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span>{isAr ? 'سداد معتمد ومفعل' : 'Verified active'}</span>
                      </div>
                      <span className="font-mono text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded-full font-bold">100% Locked</span>
                    </div>
                  </div>

                  {/* Card 3: Pending Approvals */}
                  <div
                    onClick={() => {
                      setActiveTab('subscriptions');
                      setPaymentRequestsSubTab('queue');
                    }}
                    className={`p-5 rounded-3xl bg-gradient-to-br from-amber-950/30 via-slate-900/80 to-slate-900/80 dark:from-amber-950/40 dark:via-slate-950 dark:to-slate-900 border transition-all duration-200 shadow-xl hover:-translate-y-0.5 cursor-pointer group ${
                      (metrics.pending_payment_reviews ?? 0) > 0 ? 'border-amber-500/50 ring-1 ring-amber-500/30' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
                        {isAr ? 'طابور مراجعة السداد' : 'Pending Audit'}
                      </span>
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 group-hover:scale-110 transition-transform">
                        <CreditCard className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-amber-400 font-mono tracking-tight">
                      {metrics.pending_payment_reviews ?? 0}
                    </div>
                    <div className="text-[11px] mt-2 flex items-center justify-between text-amber-200/70 pt-2 border-t border-amber-500/10">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                        <span>{isAr ? 'إيصالات تحتاج مراجعة' : 'Receipts pending'}</span>
                      </div>
                      <span className="font-mono text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded-full font-bold">
                        {isAr ? 'فتح الطابور ←' : 'Review →'}
                      </span>
                    </div>
                  </div>

                  {/* Card 4: Verified Revenue */}
                  <div
                    onClick={() => setActiveTab('invoices')}
                    className="p-5 rounded-3xl bg-gradient-to-br from-teal-950/30 via-slate-900/80 to-slate-900/80 dark:from-teal-950/40 dark:via-slate-950 dark:to-slate-900 border border-teal-500/30 hover:border-teal-500/60 transition-all duration-200 shadow-xl hover:-translate-y-0.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300/90">
                        {isAr ? 'إجمالي الإيراد المعتمد' : 'Verified Revenue'}
                      </span>
                      <div className="w-10 h-10 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-500/30 group-hover:scale-110 transition-transform">
                        <DollarSign className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-teal-400 font-mono tracking-tight">
                      {Number(metrics.verified_revenue || 0).toLocaleString()} <span className="text-xs font-normal text-slate-300">ج.م</span>
                    </div>
                    <div className="text-[11px] mt-2 flex items-center justify-between text-teal-200/70 pt-2 border-t border-teal-500/10">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-teal-400"></span>
                        <span>{isAr ? 'محصل ومعتمد رسمياً' : 'Audited bank receipts'}</span>
                      </div>
                      <span className="font-mono text-[10px] bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded-full font-bold">InstaPay / Wire</span>
                    </div>
                  </div>
                </div>

                {/* Quick Shortcuts Bar - High-End Mission Control */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div
                    onClick={() => {
                      setActiveTab('subscriptions');
                      setPaymentRequestsSubTab('queue');
                    }}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                      isDark ? 'bg-slate-900/90 border-slate-800 hover:border-amber-500/50 hover:bg-slate-800/80' : 'bg-white border-slate-200 hover:border-amber-400 hover:shadow-lg'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20 group-hover:scale-110 transition-transform">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors">{isAr ? 'طابور السداد والاعتماد' : 'Payment Approvals'}</div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                          {(metrics.pending_payment_reviews ?? 0) > 0 ? (isAr ? `${metrics.pending_payment_reviews} بانتظار الاعتماد` : `${metrics.pending_payment_reviews} pending`) : (isAr ? 'لا توجد طلبات معلقة' : 'All clear')}
                        </div>
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-amber-500 group-hover:text-slate-950 transition-all shrink-0">
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 rotate-180" />
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab('invoices')}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                      isDark ? 'bg-slate-900/90 border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/80' : 'bg-white border-slate-200 hover:border-emerald-400 hover:shadow-lg'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20 group-hover:scale-110 transition-transform">
                        <Receipt className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-emerald-500 transition-colors">{isAr ? 'سجل الفواتير والإيصالات' : 'Invoices & Receipts'}</div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                          {adminInvoicesTotal > 0 ? (isAr ? `${adminInvoicesTotal} فاتورة معتمدة` : `${adminInvoicesTotal} confirmed`) : (isAr ? 'أرشيف السداد' : 'Receipts archive')}
                        </div>
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-emerald-500 group-hover:text-white transition-all shrink-0">
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 rotate-180" />
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab('ww_packages')}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                      isDark ? 'bg-slate-900/90 border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800/80' : 'bg-white border-slate-200 hover:border-indigo-400 hover:shadow-lg'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0 border border-indigo-500/20 group-hover:scale-110 transition-transform">
                        <Package className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-indigo-500 transition-colors">{isAr ? 'إدارة الباقات والتسعير' : 'Packages Manager'}</div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">{isAr ? 'باقات ERP ووصلة ورش' : 'ERP & Waslat plans'}</div>
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all shrink-0">
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 rotate-180" />
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab('tenants')}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                      isDark ? 'bg-slate-900/90 border-slate-800 hover:border-sky-500/50 hover:bg-slate-800/80' : 'bg-white border-slate-200 hover:border-sky-400 hover:shadow-lg'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0 border border-sky-500/20 group-hover:scale-110 transition-transform">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-sky-500 transition-colors">{isAr ? 'دليل المصانع والشركات' : 'Tenants Directory'}</div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">{metrics.total_tenants || 0} {isAr ? 'منشأة مسجلة' : 'tenants'}</div>
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-sky-500 group-hover:text-white transition-all shrink-0">
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 rotate-180" />
                    </div>
                  </div>
                </div>

                {/* Secondary Row: Revenue in Pipeline & Status Breakdown with Vivid Micro-Badges */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Item 1 */}
                  <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {isAr ? 'إيرادات قيد المراجعة' : 'Pending Revenue'}
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                        <Clock className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black font-mono text-amber-500 dark:text-amber-400">
                      {Number(metrics.pending_revenue || 0).toLocaleString()} <span className="text-xs font-semibold text-slate-500">ج.م</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                      <span>{isAr ? 'بانتظار تدقيق إثبات التحويل' : 'Under verification'}</span>
                    </div>
                  </div>

                  {/* Item 2 */}
                  <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {isAr ? 'مصانع بانتظار السداد' : 'Pending Payment'}
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-orange-500/15 text-orange-500 flex items-center justify-center">
                        <Building2 className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black font-mono text-orange-500 dark:text-orange-400">
                      {metrics.pending_tenants ?? 0}
                    </div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                      <span>{isAr ? 'تسجيلات حديثة لم تسدد بعد' : 'Awaiting transfer'}</span>
                    </div>
                  </div>

                  {/* Item 3 */}
                  <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {isAr ? 'اشتراكات منتهية' : 'Expired Subscriptions'}
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black font-mono text-rose-500 dark:text-rose-400">
                      {metrics.expired_subscriptions ?? 0}
                    </div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                      <span>{isAr ? 'انتهت مدة صلاحيتها' : 'Expired access'}</span>
                    </div>
                  </div>

                  {/* Item 4 */}
                  <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {isAr ? 'إجمالي المستخدمين' : 'Total Users'}
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
                        <Users className="w-4 h-4" />
                      </div>
                    </div>
                    <div className={`text-2xl font-black font-mono ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                      {metrics.total_users ?? 0}
                    </div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                      <span>{isAr ? 'عبر جميع المصانع والورش' : 'Registered user accounts'}</span>
                    </div>
                  </div>
                </div>

                {/* SaaS Commercial & Multi-Product Metrics */}
                {saasMetrics && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h2 className={`text-sm sm:text-base font-black ${isDark ? 'text-slate-100' : 'text-slate-900'} flex items-center gap-2`}>
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <DollarSign className="w-4 h-4" />
                        </div>
                        <span>{isAr ? 'مؤشرات الاشتراكات والإيرادات المركزية (ERP + وصلة ورش)' : 'Central SaaS & Cross-Product Commercials'}</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('ww_packages')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200 dark:border-indigo-800/60 shadow-xs transition-all cursor-pointer group"
                      >
                        <span>{isAr ? 'إدارة الباقات والتسعير' : 'Manage Packages & Pricing'}</span>
                        <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 rotate-180 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="p-4 rounded-2xl bg-slate-900/60 border border-indigo-500/20 hover:border-indigo-500/40 transition-all shadow-md">
                        <span className="text-xs font-bold text-slate-300 block">{isAr ? 'مصانع ERP النشطة' : 'Active ERP Factories'}</span>
                        <span className="text-2xl font-black text-indigo-400 mt-1 block font-mono">{saasMetrics.total_erp_subscribers ?? 0}</span>
                        <span className="text-xs text-indigo-300/80 mt-1 block font-medium">{isAr ? 'نظام تشغيل وتصنيع متكامل' : 'Full manufacturing ERP'}</span>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-900/60 border border-amber-500/20 hover:border-amber-500/40 transition-all shadow-md">
                        <span className="text-xs font-bold text-slate-300 block">{isAr ? 'مشتركو سوق وصلة ورش' : 'Waslat Worsh Requesters'}</span>
                        <span className="text-2xl font-black text-amber-400 mt-1 block font-mono">{saasMetrics.total_waslat_subscribers ?? 0}</span>
                        <span className="text-xs text-amber-300/80 mt-1 block font-medium">{isAr ? 'طالبو تشغيل مستقلون' : 'Independent requesters'}</span>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-900/60 border border-emerald-500/20 hover:border-emerald-500/40 transition-all shadow-md">
                        <span className="text-xs font-bold text-slate-300 block">{isAr ? 'إيرادات آخر 30 يوماً' : '30-Day Revenue'}</span>
                        <span className="text-2xl font-black text-emerald-400 mt-1 block font-mono">
                          {Number(saasMetrics.monthly_approved_revenue || 0).toLocaleString()} <span className="text-xs font-normal">ج.م</span>
                        </span>
                        <span className="text-xs text-emerald-300/80 mt-1 block font-medium">{isAr ? 'سدادات معتمدة حديثاً' : 'Approved payments'}</span>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-900/60 border border-rose-500/20 hover:border-rose-500/40 transition-all shadow-md">
                        <span className="text-xs font-bold text-slate-300 block">{isAr ? 'طلبات سداد بالانتظار' : 'Pending Payment Approvals'}</span>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-2xl font-black text-rose-400 font-mono">{saasMetrics.pending_payments_count ?? 0}</span>
                          <span className="text-xs font-mono font-bold text-rose-300">({Number(saasMetrics.pending_payments_amount || 0).toLocaleString()} ج.م)</span>
                        </div>
                        <span className="text-xs text-rose-300/80 mt-1 block font-medium">{isAr ? 'تتطلب مراجعة إيصال التحويل' : 'Receipt audit queue'}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Plan Tiers & Security Distribution */}
                <CRow className="g-4">
                  <CCol xs={12} md={5}>
                    <CCard className={`rounded-2xl shadow-sm h-100 border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-300'}`}>
                      <CCardHeader className={`border-b font-bold text-xs ${isDark ? 'bg-slate-900/40 border-slate-800 text-slate-200' : 'bg-slate-100 border-slate-300 text-slate-900'}`}>
                        {isAr ? 'توزيع باقات الاشتراك (Plan Tiers)' : 'Subscription Tiers Distribution'}
                      </CCardHeader>
                      <CCardBody className="p-5 space-y-4">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-slate-500" />
                            <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{isAr ? 'باقة الورش الصغيرة (Starter)' : 'Small Workshops (Starter)'}</span>
                          </div>
                          <span className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{metrics.tier_counts?.starter || 0} {isAr ? 'مصانع' : 'factories'}</span>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: 'var(--brand-primary)' }} />
                            <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{isAr ? 'باقة المصانع المتكاملة (Professional)' : 'Full Factories (Professional)'}</span>
                          </div>
                          <span className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{metrics.tier_counts?.professional || 0} {isAr ? 'مصانع' : 'factories'}</span>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-emerald-500" />
                            <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{isAr ? 'باقة الشركات الكبرى (Enterprise)' : 'Enterprise Scale'}</span>
                          </div>
                          <span className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{metrics.tier_counts?.enterprise || 0} {isAr ? 'مصانع' : 'factories'}</span>
                        </div>

                        {metrics.suspended_tenants > 0 && (
                          <div className="pt-3 border-t border-slate-700 dark:border-slate-800 flex items-center justify-between text-xs text-rose-600 dark:text-rose-400">
                            <div className="flex items-center gap-2">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isAr ? 'حسابات معلقة (Suspended)' : 'Suspended Tenants'}</span>
                            </div>
                            <span className="font-bold">{metrics.suspended_tenants}</span>
                          </div>
                        )}
                      </CCardBody>
                    </CCard>
                  </CCol>

                  <CCol xs={12} md={7}>
                    <CCard className={`rounded-2xl shadow-sm h-100 border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <CCardHeader className={`border-b font-bold text-xs flex items-center justify-between p-4 ${isDark ? 'bg-slate-900/40 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-900'}`}>
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-indigo-500" />
                          <span className="font-black text-sm">{isAr ? 'آخر أحداث الرقابة والتدقيق (Platform Audit)' : 'Recent Audit Events'}</span>
                        </div>
                        <button
                          type="button"
                          className="flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 px-2.5 py-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                          onClick={() => setActiveTab('audit')}
                        >
                          <span>{isAr ? 'عرض سجل الرقابة كاملاً' : 'View All'}</span>
                          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 rotate-180" />
                        </button>
                      </CCardHeader>
                      <CCardBody className="p-0">
                        <div className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                          {recentAudits.length === 0 ? (
                            <div className="p-6 text-center text-slate-500 font-medium">
                              {isAr ? 'لا توجد أحداث تدقيق مسجلة حالياً.' : 'No audit events found.'}
                            </div>
                          ) : (
                            recentAudits.map((item, idx) => {
                              const isApprove = item.action === 'subscription_payment_approved';
                              const isSettings = item.action === 'platform_payment_settings_updated';
                              const isActivation = item.action === 'admin_manual_activation';
                              const isSuspend = item.action === 'admin_suspend_tenant';

                              const actionTitle = isApprove
                                ? (isAr ? 'اعتماد سداد اشتراك سحابي وتوثيق الفاتورة' : 'Subscription Payment Approved')
                                : isSettings
                                ? (isAr ? 'تحديث إعدادات وبيانات قنوات السداد' : 'Payment Settings Updated')
                                : isActivation
                                ? (isAr ? 'تفعيل اشتراك يدوي بمفتاح أمني' : 'Manual Plan Activation')
                                : isSuspend
                                ? (isAr ? 'تعليق حساب منشأة مصنع' : 'Tenant Suspended')
                                : String(item.action).replace(/_/g, ' ');

                              return (
                                <div key={idx} className={`p-3.5 flex items-center justify-between transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                                  <div className="flex items-start gap-3">
                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                      isApprove ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
                                      isSettings ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                                      isActivation ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' :
                                      'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                                    }`}>
                                      {isApprove ? <CheckCircle2 className="w-4 h-4" /> :
                                       isSettings ? <Sliders className="w-4 h-4" /> :
                                       isActivation ? <Key className="w-4 h-4" /> :
                                       <ShieldCheck className="w-4 h-4" />}
                                    </div>
                                    <div>
                                      <div className={`font-black text-xs ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                                        {actionTitle}
                                      </div>
                                      <div className={`text-xs mt-0.5 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                        بواسطة: <span className="font-bold text-slate-800 dark:text-slate-200">{item.user?.name || item.user?.email || 'المشرف العام'}</span> • IP: <span className="font-mono">{item.ip_address || '127.0.0.1'}</span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className={`text-xs font-mono font-semibold shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                    {item.created_at ? new Date(item.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-US') : ''}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </CCardBody>
                    </CCard>
                  </CCol>
                </CRow>

                {/* RECENT APPROVED INVOICES & RECEIPTS SECTION */}
                <CCard className={`rounded-2xl shadow-sm border border-t-4 border-t-emerald-500 overflow-hidden ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <CCardHeader className={`border-b font-bold text-xs flex items-center justify-between p-4 ${isDark ? 'bg-slate-900/40 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Receipt className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-black text-sm text-slate-900 dark:text-slate-100">{isAr ? 'أحدث الفواتير والإيصالات المسددة المعتمدة' : 'Recent Confirmed Subscription Invoices'}</span>
                        <span className="mr-2 rtl:ml-2 text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono font-bold">
                          {adminInvoicesTotal} {isAr ? 'فاتورة معتمدة' : 'invoices'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all cursor-pointer shadow-xs"
                      onClick={() => setActiveTab('invoices')}
                    >
                      <span>{isAr ? 'سجل الفواتير والتجديد الكامل' : 'View Full Invoices Archive'}</span>
                      <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0 rotate-180" />
                    </button>
                  </CCardHeader>
                  <CCardBody className="p-0">
                    {adminInvoicesList.length === 0 ? (
                      <div className="py-12 text-center text-slate-500 text-xs">
                        <Receipt className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                        <p className="font-semibold">{isAr ? 'لا توجد فواتير معتمدة حتى الآن. بمجرد اعتماد إيصال سداد أي مصنع ستظهر الفاتورة هنا فوراً.' : 'No confirmed invoices yet. Approved payment receipts will appear here immediately.'}</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <CTable responsive align="middle" className="text-xs mb-0">
                          <CTableHead className={`${isDark ? 'bg-slate-950/60 text-slate-300 border-b border-slate-800' : 'bg-slate-100 text-slate-700 border-b border-slate-200'} font-bold`}>
                            <CTableRow>
                              <CTableHeaderCell>{isAr ? 'رقم الفاتورة' : 'Invoice #'}</CTableHeaderCell>
                              <CTableHeaderCell>{isAr ? 'المصنع' : 'Tenant'}</CTableHeaderCell>
                              <CTableHeaderCell>{isAr ? 'الباقة' : 'Plan'}</CTableHeaderCell>
                              <CTableHeaderCell>{isAr ? 'المبلغ' : 'Amount'}</CTableHeaderCell>
                              <CTableHeaderCell>{isAr ? 'طريقة السداد' : 'Method'}</CTableHeaderCell>
                              <CTableHeaderCell>{isAr ? 'تاريخ السداد' : 'Paid Date'}</CTableHeaderCell>
                              <CTableHeaderCell>{isAr ? 'التجديد القادم' : 'Renewal'}</CTableHeaderCell>
                              <CTableHeaderCell className="text-center">{isAr ? 'الإجراءات والتوثيق' : 'Actions'}</CTableHeaderCell>
                            </CTableRow>
                          </CTableHead>
                          <CTableBody>
                            {adminInvoicesList.slice(0, 5).map((inv: any) => (
                              <CTableRow key={inv.id} className={`border-b transition-colors ${isDark ? 'border-slate-800/40 hover:bg-slate-800/30' : 'border-slate-100 hover:bg-slate-50/80'}`}>
                                <CTableDataCell className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                  {inv.invoice_number}
                                </CTableDataCell>
                                <CTableDataCell className={`font-black text-sm ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                                  {inv.tenant?.name || inv.tenant_name}
                                </CTableDataCell>
                                <CTableDataCell>
                                  <span className="capitalize px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                                    {inv.plan_code}
                                  </span>
                                </CTableDataCell>
                                <CTableDataCell className={`font-mono font-black text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  {Number(inv.amount || inv.amount_paid || 0).toLocaleString()} <span className="text-xs font-semibold text-slate-500">{inv.currency || 'EGP'}</span>
                                </CTableDataCell>
                                <CTableDataCell className={`capitalize font-bold text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                  {inv.payment_method?.replace('_', ' ')}
                                </CTableDataCell>
                                <CTableDataCell className={`font-mono text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                  {inv.paid_at ? new Date(inv.paid_at).toLocaleDateString() : '-'}
                                </CTableDataCell>
                                <CTableDataCell className="font-mono text-xs">
                                  <span className={inv.days_until_renewal && inv.days_until_renewal > 7 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 dark:text-amber-400 font-bold'}>
                                    {inv.renewal_date ? new Date(inv.renewal_date).toLocaleDateString() : '-'}
                                  </span>
                                </CTableDataCell>
                                <CTableDataCell className="text-center">
                                  <div className="flex items-center justify-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedInvoiceForModal(inv);
                                        setIsInvoiceModalOpen(true);
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs hover:shadow-md hover:shadow-indigo-500/25 transition-all cursor-pointer group"
                                      title={isAr ? 'معاينة الفاتورة الرسمية والطباعة' : 'View & Print Invoice'}
                                    >
                                      <div className="w-5 h-5 rounded-lg bg-indigo-500/15 dark:bg-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                                        <Eye className="w-3.5 h-3.5" />
                                      </div>
                                      <span>{isAr ? 'الفاتورة' : 'Invoice'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenReceipt(inv.id)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs hover:shadow-md hover:shadow-emerald-500/25 transition-all cursor-pointer group"
                                      title={isAr ? 'معاينة وتدقيق إيصال التحويل البنكي' : 'View & Audit Bank Receipt'}
                                    >
                                      <div className="w-5 h-5 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                                        <Receipt className="w-3.5 h-3.5" />
                                      </div>
                                      <span>{isAr ? 'الإيصال' : 'Receipt'}</span>
                                    </button>
                                  </div>
                                </CTableDataCell>
                              </CTableRow>
                            ))}
                          </CTableBody>
                        </CTable>
                      </div>
                    )}
                  </CCardBody>
                </CCard>
              </>
            ) : null}
          </div>
        )}

        {/* TAB 2: TENANTS DIRECTORY */}
        {activeTab === 'tenants' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0 border border-indigo-500/20">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'دليل المصانع والشركات المستأجرة' : 'Tenants Directory'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr ? 'إدارة الشركات المستأجرة، تفعيل الاشتراكات، ومراقبة حالة المصانع وحسابات التشغيل مع العزل التام للبيانات.' : 'Monitor tenant status, manage plan activations, and review accounts with strict multi-tenant isolation.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadTenants(tenantPage)}
                  disabled={isTenantsLoading}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-xs transition-all cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTenantsLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث الدليل' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Quick KPI Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'إجمالي المنشآت' : 'Total Tenants'}</span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                </div>
                <div className={`text-2xl font-black font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>{metrics?.total_tenants ?? tenants.length}</div>
                <div className="text-[11px] font-bold text-slate-500 mt-1">{isAr ? 'مصانع وورش مسجلة' : 'Registered entities'}</div>
              </div>

              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'الاشتراكات النشطة' : 'Active Plans'}</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {tenants.filter(t => t.status === 'active').length}
                </div>
                <div className="text-[11px] font-bold text-slate-500 mt-1">{isAr ? 'تشغيل وسداد منتظم' : 'Live & operating'}</div>
              </div>

              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'بانتظار المراجعة' : 'Pending Review'}</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
                  {tenants.filter(t => t.status === 'pending_payment' || t.status === 'pending_review').length}
                </div>
                <div className="text-[11px] font-bold text-slate-500 mt-1">{isAr ? 'إيصالات قيد الفحص' : 'Need approval'}</div>
              </div>

              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'حسابات معلقة' : 'Suspended'}</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                    <XCircle className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
                  {tenants.filter(t => t.status === 'suspended').length}
                </div>
                <div className="text-[11px] font-bold text-slate-500 mt-1">{isAr ? 'موقوفة إدارياً' : 'Suspended'}</div>
              </div>
            </div>

            {/* Filters Bar */}
            <div className={`rounded-2xl p-4 shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={tenantSearch}
                    onChange={(e) => setTenantSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') loadTenants(1); }}
                    placeholder={isAr ? 'بحث بالاسم، الكود، أو الدومين الفرعي...' : 'Search by name, code, or subdomain...'}
                    className={`w-full text-xs rounded-xl py-2 px-9 border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>

                <div>
                  <select
                    value={tenantStatusFilter}
                    onChange={(e) => setTenantStatusFilter(e.target.value)}
                    className={`w-full text-xs rounded-xl py-2 px-3 border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="all">{isAr ? 'كافة حالات الاشتراك' : 'All Statuses'}</option>
                    <option value="active">{isAr ? 'نشط (Active)' : 'Active'}</option>
                    <option value="pending_payment">{isAr ? 'بانتظار السداد (Pending Payment)' : 'Pending Payment'}</option>
                    <option value="pending_review">{isAr ? 'بانتظار تدقيق الإيصال (Pending Review)' : 'Pending Review'}</option>
                    <option value="trial">{isAr ? 'فترة تجريبية (Trial)' : 'Trial'}</option>
                    <option value="suspended">{isAr ? 'معلق (Suspended)' : 'Suspended'}</option>
                  </select>
                </div>

                <div>
                  <select
                    value={tenantPlanFilter}
                    onChange={(e) => setTenantPlanFilter(e.target.value)}
                    className={`w-full text-xs rounded-xl py-2 px-3 border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="all">{isAr ? 'كافة الباقات' : 'All Plan Tiers'}</option>
                    <option value="starter">{isAr ? 'باقة الورش (Starter)' : 'Starter'}</option>
                    <option value="professional">{isAr ? 'باقة المصانع (Professional)' : 'Professional'}</option>
                    <option value="enterprise">{isAr ? 'باقة الشركات (Enterprise)' : 'Enterprise'}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Tenants Table */}
            <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isTenantsLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ جلب المصانع...' : 'Loading tenants...'}</div>
                  </div>
                ) : tenants.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 text-xs">
                    {isAr ? 'لا توجد مصانع تطابق معايير البحث.' : 'No tenants match search criteria.'}
                  </div>
                ) : (
                  <CTable responsive align="middle" className="text-xs mb-0">
                    <CTableHead className={`${isDark ? 'bg-slate-950/70 text-slate-300 border-b border-slate-800' : 'bg-slate-100 text-slate-700 border-b border-slate-200'} font-bold`}>
                      <CTableRow>
                        <CTableHeaderCell>{isAr ? 'اسم المصنع / الشركة' : 'Company Name'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'الكود والمعرف' : 'Code & Subdomain'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'الباقة' : 'Plan'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'حالة الاشتراك' : 'Status'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'المستخدمين / الفروع' : 'Users / Branches'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'تاريخ التسجيل' : 'Created'}</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">{isAr ? 'الإجراءات الإدارية' : 'Actions'}</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                      {tenants.map((t) => (
                        <CTableRow key={t.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                          <CTableDataCell className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0 font-black text-xs">
                                {t.name ? t.name.charAt(0) : 'G'}
                              </div>
                              <span className="font-bold">{t.name}</span>
                            </div>
                          </CTableDataCell>
                          <CTableDataCell>
                            <span className="font-mono text-indigo-600 dark:text-indigo-400 text-[11px] font-bold">[{t.code}]</span>
                            <div className="text-[10px] text-slate-500 font-mono">{t.subdomain ? `${t.subdomain}.garmentos.cloud` : '-'}</div>
                          </CTableDataCell>
                          <CTableDataCell>
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize border ${
                              t.plan_tier === 'enterprise'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                : t.plan_tier === 'starter'
                                ? 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30'
                                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                            }`}>
                              {t.plan_tier || 'professional'}
                            </span>
                          </CTableDataCell>
                          <CTableDataCell>
                            {t.status === 'active' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span>{isAr ? 'نشط (Active)' : 'Active'}</span>
                              </span>
                            ) : t.status === 'pending_payment' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                <Clock className="w-3 h-3 text-amber-500" />
                                <span>{isAr ? 'بانتظار السداد' : 'Pending Payment'}</span>
                              </span>
                            ) : t.status === 'pending_review' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                                <Eye className="w-3 h-3 text-sky-500" />
                                <span>{isAr ? 'بانتظار التدقيق' : 'Pending Review'}</span>
                              </span>
                            ) : t.status === 'trial' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                                <Sparkles className="w-3 h-3 text-indigo-500" />
                                <span>{isAr ? 'فترة تجريبية' : 'Trial'}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                                <XCircle className="w-3 h-3 text-rose-500" />
                                <span>{isAr ? 'معلق (Suspended)' : 'Suspended'}</span>
                              </span>
                            )}
                          </CTableDataCell>
                          <CTableDataCell className={isDark ? 'text-slate-300 font-semibold' : 'text-slate-700 font-semibold'}>
                            {t.users_count || 1} {isAr ? 'مستخدم' : 'users'} • {t.branches_count || 1} {isAr ? 'فروع' : 'branches'}
                          </CTableDataCell>
                          <CTableDataCell className={`text-[11px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {t.created_at ? t.created_at.split('T')[0] : ''}
                          </CTableDataCell>
                          <CTableDataCell>
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDetails(t)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all shadow-xs cursor-pointer group"
                                title={isAr ? 'عرض تفاصيل المصنع والفروع' : 'View Tenant Details'}
                              >
                                <Eye className="w-3.5 h-3.5 text-indigo-500" />
                                <span>{isAr ? 'التفاصيل' : 'Details'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={impersonatingTenantId === t.id}
                                onClick={() => handleImpersonateTenant(t)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs hover:shadow-md hover:shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50"
                                title={isAr ? `الدخول المباشر إلى واجهة ${t.name} (ERP)` : `Direct Login to ${t.name} ERP`}
                              >
                                {impersonatingTenantId === t.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <LogIn className="w-3.5 h-3.5" />
                                )}
                                <span>{isAr ? 'دخول المصنع (ERP)' : 'Enter ERP'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTenantForActivation(t);
                                  setIsActivationModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs hover:shadow-md hover:shadow-indigo-600/30 transition-all cursor-pointer"
                                title={isAr ? 'تفعيل أو ترقية اشتراك المصنع يدوياً' : 'Activate or Upgrade Plan'}
                              >
                                <Key className="w-3.5 h-3.5" />
                                <span>{isAr ? 'تفعيل اشتراك' : 'Activate'}</span>
                              </button>

                              {t.status !== 'suspended' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTenantForSuspend(t);
                                    setIsSuspendModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white border border-rose-500/20 transition-all cursor-pointer"
                                  title={isAr ? 'تعليق حساب المصنع' : 'Suspend Tenant'}
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'تعليق' : 'Suspend'}</span>
                                </button>
                              )}
                            </div>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                )}
              </CCardBody>
            </CCard>

            {/* Pagination */}
            {tenantTotalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
                <div>
                  {isAr ? `صفحة ${tenantPage} من ${tenantTotalPages}` : `Page ${tenantPage} of ${tenantTotalPages}`}
                </div>
                <div className="flex items-center gap-2">
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    disabled={tenantPage <= 1}
                    onClick={() => loadTenants(tenantPage - 1)}
                    className="text-xs text-slate-300 border-slate-700"
                  >
                    {isAr ? 'السابق' : 'Previous'}
                  </CButton>
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    disabled={tenantPage >= tenantTotalPages}
                    onClick={() => loadTenants(tenantPage + 1)}
                    className="text-xs text-slate-300 border-slate-700"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </CButton>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: DOMAIN & STOREFRONT ROUTING MANAGEMENT */}
        {activeTab === 'domains' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0 border border-sky-500/20">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'إدارة النطاقات والمتاجر الإلكترونية' : 'Domain & Storefront Routing Management'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr
                      ? 'إدارة النطاقات الفرعية (.garmentos.cloud)، وربط النطاقات المخصصة، وتوثيق سجلات DNS، والتحكم الآمن في توجيه المتاجر.'
                      : 'Manage platform subdomains, custom domains, DNS verification, and safe storefront routing.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 rtl:right-3 rtl:left-auto top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={domainSearch}
                    onChange={(e) => setDomainSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadDomains(1)}
                    placeholder={isAr ? 'بحث بالنطاق أو اسم المصنع...' : 'Search domain or company...'}
                    className={`pl-8 rtl:pr-8 rtl:pl-3 pr-3 py-1.5 border rounded-xl text-xs focus:outline-none focus:border-indigo-500 ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => loadDomains(1)}
                  disabled={isDomainsLoading}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-xs transition-all cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isDomainsLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Domains Table Card */}
            <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isDomainsLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ تحميل تكوينات النطاقات...' : 'Loading domain configurations...'}</div>
                  </div>
                ) : domains.length === 0 ? (
                  <div className={`py-16 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr ? 'لم يتم العثور على أي نطاقات مسجلة.' : 'No registered domains found.'}
                  </div>
                ) : (
                  <CTable responsive align="middle" className={`text-xs mb-0 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    <CTableHead className={isDark ? "bg-slate-950/70 text-slate-300 border-b border-slate-800 font-bold" : "bg-slate-100 text-slate-700 border-b border-slate-200 font-bold"}>
                      <CTableRow>
                        <CTableHeaderCell>{isAr ? 'المصنع / المستأجر' : 'Tenant'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'النطاق الفرعي للمنصة' : 'Platform Subdomain'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'النطاق المخصص (Custom Domain)' : 'Custom Domain'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'حالة التوثيق (DNS)' : 'Verification Status'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'حالة التوجيه' : 'Routing'}</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">{isAr ? 'الإجراءات الإدارية' : 'Actions'}</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                      {domains.map((d) => (
                        <CTableRow key={d.id} className={isDark ? "hover:bg-slate-800/40 transition-colors" : "hover:bg-slate-50 transition-colors"}>
                          <CTableDataCell>
                            <div className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{d.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">[{d.code}]</div>
                          </CTableDataCell>

                          <CTableDataCell>
                            {d.subdomain ? (
                              <div className={`flex items-center gap-1.5 font-mono text-xs ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                <span className="font-bold text-indigo-600 dark:text-indigo-400">{d.full_platform_domain || `${d.subdomain}.${baseDomain}`}</span>
                                <button
                                  onClick={() => handleOpenSubdomainModal(d)}
                                  className="text-slate-400 hover:text-indigo-500 p-1 rounded-lg transition-colors"
                                  title={isAr ? 'تعديل النطاق الفرعي' : 'Edit Subdomain'}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleOpenSubdomainModal(d)}
                                className="text-xs font-bold text-amber-500 hover:underline"
                              >
                                {isAr ? '+ تعيين نطاق فرعي' : '+ Assign Subdomain'}
                              </button>
                            )}
                          </CTableDataCell>

                          <CTableDataCell>
                            {d.custom_domain ? (
                              <div className="flex items-center gap-1.5 font-mono text-xs">
                                <span className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{d.custom_domain}</span>
                                <button
                                  onClick={() => handleOpenCustomDomainModal(d)}
                                  className="text-slate-400 hover:text-indigo-500 p-1 rounded-lg transition-colors"
                                  title={isAr ? 'تعديل النطاق المخصص' : 'Edit Custom Domain'}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleOpenCustomDomainModal(d)}
                                className="text-xs font-bold text-slate-400 hover:text-indigo-500 hover:underline"
                              >
                                {isAr ? '+ إضافة نطاق مخصص' : '+ Add Custom Domain'}
                              </button>
                            )}
                          </CTableDataCell>

                          <CTableDataCell>
                            {d.custom_domain_status === 'verified' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{isAr ? 'موثق رسمياً' : 'Verified'}</span>
                              </span>
                            ) : d.custom_domain_status === 'pending_verification' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                <Clock className="w-3 h-3" />
                                <span>{isAr ? 'في انتظار DNS' : 'Pending DNS'}</span>
                              </span>
                            ) : d.custom_domain_status === 'failed' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30" title={d.last_failure_reason || ''}>
                                <AlertTriangle className="w-3 h-3" />
                                <span>{isAr ? 'فشل التوثيق' : 'Failed'}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/15 text-slate-500 dark:text-slate-400 border border-slate-500/20">
                                {isAr ? 'غير مهيأ' : 'Not Configured'}
                              </span>
                            )}
                          </CTableDataCell>

                          <CTableDataCell>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              d.custom_domain_enabled
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                : 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border border-slate-500/20'
                            }`}>
                              {d.custom_domain_enabled ? (isAr ? 'مفعل' : 'Active') : (isAr ? 'معطل مؤقتاً' : 'Paused')}
                            </span>
                          </CTableDataCell>

                          <CTableDataCell className="text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {d.custom_domain && (
                                <button
                                  type="button"
                                  disabled={verifyingDomainId === d.id}
                                  onClick={() => handleVerifyCustomDomain(d.id)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white border border-sky-200/80 dark:border-sky-800/80 transition-all cursor-pointer shadow-xs"
                                  title={isAr ? 'فحص سجلات DNS وتوثيق الملكية' : 'Verify DNS Records'}
                                >
                                  {verifyingDomainId === d.id ? (
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isAr ? 'توثيق DNS' : 'Verify'}</span>
                                </button>
                              )}

                              {d.custom_domain && (
                                <button
                                  type="button"
                                  disabled={togglingDomainId === d.id}
                                  onClick={() => handleToggleDomainStatus(d.id)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-xs"
                                >
                                  <span>{d.custom_domain_enabled ? (isAr ? 'إيقاف' : 'Disable') : (isAr ? 'تشغيل' : 'Enable')}</span>
                                </button>
                              )}
                            </div>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                )}
              </CCardBody>
            </CCard>

            {/* Pagination */}
            {domainTotalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
                <div>
                  {isAr ? `صفحة ${domainPage} من ${domainTotalPages}` : `Page ${domainPage} of ${domainTotalPages}`}
                </div>
                <div className="flex items-center gap-2">
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    disabled={domainPage <= 1}
                    onClick={() => loadDomains(domainPage - 1)}
                    className="text-xs text-slate-300 border-slate-700"
                  >
                    {isAr ? 'السابق' : 'Previous'}
                  </CButton>
                  <CButton
                    color="secondary"
                    variant="outline"
                    size="sm"
                    disabled={domainPage >= domainTotalPages}
                    onClick={() => loadDomains(domainPage + 1)}
                    className="text-xs text-slate-300 border-slate-700"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </CButton>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PLATFORM AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0 border border-indigo-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'سجل الرقابة والتدقيق العام للمنصة' : 'Platform Audit Trail'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr ? 'توثيق حتمي للعمليات الحساسة (تفعيل الاشتراكات، تعليق الحسابات) مع عنوان الـ IP والمسؤول.' : 'Immutable audit trail of high-impact administrative actions.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => loadAuditLogs(auditPage)}
                disabled={isAuditLoading}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-xs transition-all cursor-pointer ${
                  isDark
                    ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAuditLoading ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'تحديث السجل' : 'Refresh'}</span>
              </button>
            </div>

            <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isAuditLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ جلب سجلات التدقيق...' : 'Loading audit logs...'}</div>
                  </div>
                ) : auditLogs.length === 0 ? (
                  <div className={`py-16 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {isAr ? 'لا توجد سجلات تدقيق مسجلة.' : 'No audit logs recorded.'}
                  </div>
                ) : (
                  <CTable responsive align="middle" className={`text-xs mb-0 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    <CTableHead className={`${isDark ? 'bg-slate-950/70 border-b border-slate-800 text-slate-300' : 'bg-slate-100 border-b border-slate-200 text-slate-700'} font-bold`}>
                      <CTableRow>
                        <CTableHeaderCell>{isAr ? 'نوع الإجراء' : 'Action'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'المسؤول والمشرف' : 'Actor'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'المستأجر المعني' : 'Target Tenant'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'عنوان IP' : 'IP Address'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'تفاصيل التغيير' : 'Details'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'التاريخ والوقت' : 'Timestamp'}</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                      {auditLogs.map((log) => (
                        <CTableRow key={log.id} className={`${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'} transition-colors`}>
                          <CTableDataCell className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                            {log.action === 'admin_manual_activation' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <Key className="w-3.5 h-3.5" />
                                <span>{isAr ? 'تفعيل اشتراك يدوي' : 'Manual Activation'}</span>
                              </span>
                            ) : log.action === 'admin_suspend_tenant' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{isAr ? 'تعليق حساب مصنع' : 'Suspend Tenant'}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>{log.action}</span>
                              </span>
                            )}
                          </CTableDataCell>
                          <CTableDataCell>
                            <div className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{log.user?.name || (isAr ? 'مشرف المنصة' : 'Platform Admin')}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{log.user?.email}</div>
                          </CTableDataCell>
                          <CTableDataCell className="font-mono text-indigo-600 dark:text-indigo-400 font-bold text-[11px]">
                            {log.tenant_id ? String(log.tenant_id).substring(0, 13) + '...' : 'Global'}
                          </CTableDataCell>
                          <CTableDataCell className="font-mono text-slate-500 dark:text-slate-400 text-[11px]">
                            {log.ip_address || '127.0.0.1'}
                          </CTableDataCell>
                          <CTableDataCell className="text-[11px] font-medium text-slate-600 dark:text-slate-300 max-w-xs truncate">
                            {log.new_values?.reason || log.new_values?.plan_tier || JSON.stringify(log.new_values || {})}
                          </CTableDataCell>
                          <CTableDataCell className="text-[11px] text-slate-500 font-mono">
                            {log.created_at ? new Date(log.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-US') : ''}
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                )}

                {auditTotalPages > 1 && (
                  <div className={`p-3 border-t flex justify-between items-center text-xs ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                    <span>
                      {isAr
                        ? `صفحة ${auditPage} من ${auditTotalPages}`
                        : `Page ${auditPage} of ${auditTotalPages}`}
                    </span>
                    <div className="flex gap-2">
                      <CButton
                        size="sm"
                        color="secondary"
                        variant="ghost"
                        disabled={auditPage <= 1}
                        onClick={() => loadAuditLogs(auditPage - 1)}
                      >
                        {isAr ? 'السابق' : 'Previous'}
                      </CButton>
                      <CButton
                        size="sm"
                        color="secondary"
                        variant="ghost"
                        disabled={auditPage >= auditTotalPages}
                        onClick={() => loadAuditLogs(auditPage + 1)}
                      >
                        {isAr ? 'التالي' : 'Next'}
                      </CButton>
                    </div>
                  </div>
                )}
              </CCardBody>
            </CCard>
          </div>
        )}

        {/* TAB 4: PLATFORM SUBSCRIPTIONS & MANUAL APPROVAL QUEUE (Stage C.4) */}
        {(activeTab === 'subscriptions' || activeTab === 'ww_payments' || activeTab === 'erp_subscriptions') && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 border border-rose-500/20">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'إدارة الاشتراكات واعتماد إثباتات السداد اليدوية' : 'Subscriptions & Manual Payment Approval Queue'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr
                      ? 'مراجعة وتدقيق إيصالات التحويل البنكي و InstaPay لباقات وصلة ورش واشتراكات ERP واعتمادها ذرياً.'
                      : 'Review bank & InstaPay transfer proofs for Waslat Worsh packs & ERP plans with atomic activation.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    loadPaymentRequests(paymentRequestsPage);
                    loadAdminSubscriptions(1);
                  }}
                  disabled={isPaymentRequestsLoading || isAdminSubsLoading}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-xs transition-all cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isPaymentRequestsLoading || isAdminSubsLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث الطلبات' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Sub-Tabs Switcher */}
            <div className={`flex items-center gap-2 p-1.5 rounded-2xl border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100/80 border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setPaymentRequestsSubTab('queue')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  paymentRequestsSubTab === 'queue'
                    ? 'bg-rose-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800/60' : 'text-slate-700 hover:text-slate-900 hover:bg-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{isAr ? 'طابور مراجعة السداد اليدوي' : 'Manual Payment Queue'}</span>
                {pendingNotificationCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black animate-pulse">
                    {pendingNotificationCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setPaymentRequestsSubTab('factories')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  paymentRequestsSubTab === 'factories'
                    ? 'bg-rose-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800/60' : 'text-slate-700 hover:text-slate-900 hover:bg-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{isAr ? 'اشتراكات المصانع وحصص الاستهلاك (SaaS Meters)' : 'Factory Subscriptions'}</span>
              </button>
            </div>

            {/* 1. PAYMENT REQUESTS APPROVAL QUEUE */}
            {paymentRequestsSubTab === 'queue' && (
              <div className="space-y-4">
                {/* Modern Status Filter Pills & Product Filter */}
                <div className={`flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-2xl border shadow-sm ${
                  isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                }`}>
                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentRequestStatusFilter('pending')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        paymentRequestStatusFilter === 'pending'
                          ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                          : isDark ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{isAr ? 'قيد المراجعة (معلق)' : 'Pending'}</span>
                      {pendingNotificationCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-slate-950 text-amber-300 text-[10px] font-black">
                          {pendingNotificationCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentRequestStatusFilter('approved')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        paymentRequestStatusFilter === 'approved'
                          ? 'bg-emerald-600 text-white shadow-md font-black'
                          : isDark ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'المعتمدة والفواتير' : 'Approved & Invoices'}</span>
                      {metrics?.approved_payments_count !== undefined && (
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                          paymentRequestStatusFilter === 'approved' ? 'bg-white text-emerald-700' : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                        }`}>
                          {metrics.approved_payments_count}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentRequestStatusFilter('rejected')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        paymentRequestStatusFilter === 'rejected'
                          ? 'bg-rose-600 text-white shadow-md font-black'
                          : isDark ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{isAr ? 'المرفوضة' : 'Rejected'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentRequestStatusFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        paymentRequestStatusFilter === 'all'
                          ? 'bg-indigo-600 text-white shadow-md font-black'
                          : isDark ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <span>{isAr ? 'كافة الطلبات (الكل)' : 'All Requests'}</span>
                    </button>
                  </div>

                  {/* Product Filter & Total */}
                  <div className="flex items-center gap-2.5">
                    <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'المنتج:' : 'Product:'}</span>
                    <select
                      value={paymentRequestProductFilter}
                      onChange={(e) => setPaymentRequestProductFilter(e.target.value)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                        isDark ? 'border-slate-700 bg-slate-950 text-slate-200' : 'border-slate-300 bg-slate-50 text-slate-900'
                      }`}
                    >
                      <option value="all">{isAr ? 'جميع المنتجات' : 'All Products'}</option>
                      <option value="waslat_worsh">{isAr ? 'باقات وصلة ورش (Waslat Worsh)' : 'Waslat Worsh'}</option>
                      <option value="erp">{isAr ? 'اشتراكات المصانع (ERP)' : 'Factory ERP'}</option>
                    </select>

                    <span className={`text-xs font-mono font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      ({paymentRequestsTotal} {isAr ? 'طلب' : 'items'})
                    </span>
                  </div>
                </div>

                {/* Queue Table */}
                <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <CCardBody className="p-0">
                    {isPaymentRequestsLoading ? (
                      <div className="py-20 text-center">
                        <CSpinner color="primary" />
                        <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ تحميل طابور الطلبات...' : 'Loading requests...'}</div>
                      </div>
                    ) : paymentRequests.length === 0 ? (
                      <div className="py-16 text-center text-slate-400 text-xs">
                        {isAr ? 'لا توجد طلبات سداد تطابق الفلاتر المحددة حالياً.' : 'No payment requests match criteria.'}
                      </div>
                    ) : (
                      <CTable responsive align="middle" className="text-xs mb-0">
                        <CTableHead className={`${isDark ? 'bg-slate-950/70 text-slate-300 border-b border-slate-800' : 'bg-slate-100 text-slate-700 border-b border-slate-200'} font-bold`}>
                          <CTableRow>
                            <CTableHeaderCell>{isAr ? 'المستأجر' : 'Tenant'}</CTableHeaderCell>
                            <CTableHeaderCell>{isAr ? 'مقدم الطلب' : 'User'}</CTableHeaderCell>
                            <CTableHeaderCell>{isAr ? 'الباقة والمنتج' : 'Plan'}</CTableHeaderCell>
                            <CTableHeaderCell>{isAr ? 'المبلغ المطلوب / المحول' : 'Amount'}</CTableHeaderCell>
                            <CTableHeaderCell>{isAr ? 'المرجع وطريقة التحويل' : 'Reference & Method'}</CTableHeaderCell>
                            <CTableHeaderCell>{isAr ? 'التاريخ' : 'Date'}</CTableHeaderCell>
                            <CTableHeaderCell>{isAr ? 'الحالة' : 'Status'}</CTableHeaderCell>
                            <CTableHeaderCell className="text-center">{isAr ? 'الإجراءات' : 'Actions'}</CTableHeaderCell>
                          </CTableRow>
                        </CTableHead>
                        <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                          {paymentRequests.map((req: any) => (
                            <CTableRow key={req.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                              <CTableDataCell>
                                <div className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{req.tenant?.name || 'منشأة'}</div>
                                <div className={`text-[10px] flex items-center gap-1 font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  <span>{req.tenant?.tenant_type === 'marketplace_requester' ? (isAr ? 'طالب وصلة ورش' : 'Requester') : (isAr ? 'مصنع ملابس' : 'Factory')}</span>
                                  <span className="font-mono text-indigo-500 dark:text-indigo-400 font-bold">[{req.tenant?.code}]</span>
                                </div>
                              </CTableDataCell>

                              <CTableDataCell>
                                <div className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{req.user?.name || '-'}</div>
                                <div className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{req.user?.email}</div>
                              </CTableDataCell>

                              <CTableDataCell>
                                <div className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{req.plan_name || req.plan_code}</div>
                                <div className="text-[10px] text-rose-500 dark:text-rose-400 font-bold">
                                  {req.product_type === 'waslat_worsh' ? (isAr ? `حصة ${req.included_quota_rfqs} طلبات قص` : `${req.included_quota_rfqs} RFQs`) : (isAr ? 'باقة ERP سنوية' : 'ERP Plan')}
                                </div>
                              </CTableDataCell>

                              <CTableDataCell>
                                <div className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                                  {Number(req.submitted_amount).toLocaleString()} {req.currency || 'EGP'}
                                </div>
                                <div className={`text-[10px] font-mono font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  {isAr ? 'المتوقع:' : 'Exp:'} {Number(req.expected_amount).toLocaleString()}
                                </div>
                              </CTableDataCell>

                              <CTableDataCell>
                                <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{req.transfer_reference}</div>
                                <div className={`text-[10px] capitalize font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{req.payment_method?.replace('_', ' ')}</div>
                              </CTableDataCell>

                              <CTableDataCell className={`font-mono text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {req.created_at ? new Date(req.created_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US') : '-'}
                              </CTableDataCell>

                              <CTableDataCell>
                                {req.status === 'approved' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                    <span>{isAr ? 'معتمد' : 'Approved'}</span>
                                  </span>
                                ) : req.status === 'rejected' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                                    <XCircle className="w-3 h-3 text-rose-500" />
                                    <span>{isAr ? 'مرفوض' : 'Rejected'}</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                    <Clock className="w-3 h-3 text-amber-500" />
                                    <span>{isAr ? 'قيد المراجعة' : 'Pending'}</span>
                                  </span>
                                )}
                              </CTableDataCell>

                              <CTableDataCell>
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenReceipt(req.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs hover:shadow-md hover:shadow-emerald-500/25 transition-all cursor-pointer group"
                                    title={isAr ? 'معاينة إيصال التحويل البنكي' : 'View Receipt'}
                                  >
                                    <div className="w-5 h-5 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                                      <Receipt className="w-3.5 h-3.5" />
                                    </div>
                                    <span>{isAr ? 'الإيصال' : 'Receipt'}</span>
                                  </button>

                                  {req.status === 'approved' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const invObj = {
                                          id: req.id,
                                          invoice_number: `INV-${new Date(req.reviewed_at || req.created_at).toISOString().slice(0, 10).replace(/-/g, '')}-${req.id.slice(0, 6).toUpperCase()}`,
                                          tenant: req.tenant,
                                          tenant_name: req.tenant?.name || req.tenant_name,
                                          tenant_code: req.tenant?.code || req.tenant_code,
                                          plan_code: req.plan_code,
                                          plan_name: req.plan_name,
                                          amount: Number(req.submitted_amount || 0),
                                          amount_paid: Number(req.submitted_amount || 0),
                                          currency: req.currency || 'EGP',
                                          payment_method: req.payment_method,
                                          transaction_reference: req.transfer_reference,
                                          transfer_reference: req.transfer_reference,
                                          paid_at: req.reviewed_at || req.created_at,
                                          renewal_date: req.tenant?.settings?.subscription?.expires_at,
                                        };
                                        setSelectedInvoiceForModal(invObj);
                                        setIsInvoiceModalOpen(true);
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs hover:shadow-md hover:shadow-indigo-500/25 transition-all cursor-pointer group"
                                      title={isAr ? 'معاينة وطباعة الفاتورة الرسمية' : 'View & Print Invoice'}
                                    >
                                      <div className="w-5 h-5 rounded-lg bg-indigo-500/15 dark:bg-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                                        <Printer className="w-3.5 h-3.5" />
                                      </div>
                                      <span>{isAr ? 'الفاتورة' : 'Invoice'}</span>
                                    </button>
                                  )}

                                  {req.status === 'pending' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedRequestForApprove(req);
                                          setIsApproveModalOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-black text-xs rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/30 transition-all cursor-pointer hover:scale-105"
                                        title={isAr ? 'اعتماد وتفعيل فوري' : 'Approve'}
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>{isAr ? 'اعتماد فوري' : 'Approve'}</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedRequestForReject(req);
                                          setRejectionReasonInput('');
                                          setIsRejectModalOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-600 hover:text-white transition-all cursor-pointer"
                                        title={isAr ? 'رفض الطلب مع سبب' : 'Reject'}
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                        <span>{isAr ? 'رفض' : 'Reject'}</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              </CTableDataCell>
                            </CTableRow>
                          ))}
                        </CTableBody>
                      </CTable>
                    )}
                  </CCardBody>
                </CCard>
              </div>
            )}

            {/* 2. FACTORY SUBSCRIPTIONS & OVERRIDES SUB-TAB */}
            {paymentRequestsSubTab === 'factories' && (
            <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isAdminSubsLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ جلب الاشتراكات...' : 'Loading subscriptions...'}</div>
                  </div>
                ) : adminSubscriptions.length === 0 ? (
                  <div className={`py-16 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {isAr ? 'لا توجد اشتراكات مسجلة حالياً.' : 'No active subscriptions recorded.'}
                  </div>
                ) : (
                  <CTable responsive align="middle" className={`text-xs mb-0 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    <CTableHead className={`${isDark ? 'bg-slate-950/70 border-b border-slate-800 text-slate-300' : 'bg-slate-100 border-b border-slate-200 text-slate-700'} font-bold`}>
                      <CTableRow>
                        <CTableHeaderCell>{isAr ? 'المصنع المستأجر' : 'Factory / Tenant'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'الباقة المفعلة' : 'Plan'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'دورة الفوترة' : 'Cycle'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'الحالة' : 'Status'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'تاريخ التجديد' : 'Renews On'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'الإجراءات' : 'Actions'}</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                      {adminSubscriptions.map((sub: any) => (
                        <CTableRow key={sub.id} className={`${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'} transition-colors`}>
                          <CTableDataCell>
                            <div className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{sub.tenant?.name || 'مصنع ملابس'}</div>
                            <div className="text-[10px] text-indigo-500 dark:text-indigo-400 font-mono font-bold">[{sub.tenant?.code}]</div>
                          </CTableDataCell>
                          <CTableDataCell>
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize border ${
                              sub.plan?.code === 'enterprise'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                : sub.plan?.code === 'starter'
                                ? 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30'
                                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                            }`}>
                              {sub.plan?.name_ar || sub.plan?.name_en || sub.plan?.code}
                            </span>
                          </CTableDataCell>
                          <CTableDataCell className="capitalize font-bold font-mono">
                            {sub.billing_cycle === 'annual' ? (isAr ? 'سنوي' : 'Annual') : (isAr ? 'شهري' : 'Monthly')}
                          </CTableDataCell>
                          <CTableDataCell>
                            {sub.status === 'active' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span>{isAr ? 'نشط (Active)' : 'Active'}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                                <XCircle className="w-3 h-3 text-rose-500" />
                                <span>{sub.status}</span>
                              </span>
                            )}
                          </CTableDataCell>
                          <CTableDataCell className={`font-mono text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString(isAr ? 'ar-EG' : 'en-US') : '-'}
                          </CTableDataCell>
                          <CTableDataCell>
                            <button
                              type="button"
                              onClick={() => {
                                setOverrideTenant(sub.tenant);
                                setIsOverrideModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs hover:shadow-md hover:shadow-indigo-500/25 transition-all cursor-pointer group"
                              title={isAr ? 'تعديل الحصص والصلاحيات الاستثنائية' : 'Grant Override'}
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 group-hover:text-white" />
                              <span>{isAr ? 'استثناء طارئ' : 'Grant Override'}</span>
                            </button>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                )}
              </CCardBody>
            </CCard>
            )}
          </div>
        )}

        {/* SECTION: UNIFIED SAAS PACKAGES MANAGEMENT */}
        {activeTab === 'ww_packages' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2.5`}>
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20">
                    <Package className="w-5 h-5" />
                  </div>
                  <span>{isAr ? 'إدارة الباقات والأسعار الموحدة (SaaS Packages)' : 'Unified SaaS Packages Manager'}</span>
                </h1>
                <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isAr
                    ? 'إدارة باقات GarmentOS ERP وسوق وصلة ورش مع حماية لقطات المشتركين السابقة (Snapshot Protection).'
                    : 'Manage ERP and Waslat Worsh commercial packages with immutable subscriber snapshots.'}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={loadPackages}
                  disabled={isPackagesLoading}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-xs disabled:opacity-50 group ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-amber-500' : 'bg-white border-slate-200 text-slate-800 hover:border-amber-400 hover:shadow-md'
                  }`}
                  title={isAr ? 'تحديث الباقات' : 'Refresh'}
                >
                  <div className="w-5 h-5 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center group-hover:rotate-180 transition-transform duration-500">
                    <RefreshCw className={`w-3.5 h-3.5 ${isPackagesLoading ? 'animate-spin' : ''}`} />
                  </div>
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetPkgForm();
                    setIsCreatePkgModalOpen(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/30 transition-all cursor-pointer hover:scale-105"
                >
                  <div className="w-5 h-5 rounded-lg bg-white/20 flex items-center justify-center text-white">
                    <Plus className="w-3.5 h-3.5" />
                  </div>
                  <span>{isAr ? 'إضافة باقة جديدة' : 'New Package'}</span>
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPkgCategoryFilter('all')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  pkgCategoryFilter === 'all'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25 ring-2 ring-rose-600/30'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs'
                }`}
              >
                {isAr ? 'كافة الباقات' : 'All Packages'}
              </button>
              <button
                type="button"
                onClick={() => setPkgCategoryFilter('erp')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  pkgCategoryFilter === 'erp'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-600/30'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs'
                }`}
              >
                {isAr ? 'باقات مصانع GarmentOS ERP' : 'ERP Packages'}
              </button>
              <button
                type="button"
                onClick={() => setPkgCategoryFilter('waslat_worsh')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  pkgCategoryFilter === 'waslat_worsh'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/25 ring-2 ring-amber-600/30'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs'
                }`}
              >
                {isAr ? 'باقات سوق وصلة ورش' : 'Waslat Worsh Packages'}
              </button>
            </div>

            {/* Quick Metrics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'إجمالي الباقات' : 'Total Packages'}</span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <span className={`text-2xl font-black font-mono block ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{packages.length}</span>
                <span className="text-xs text-slate-500 mt-1 block font-medium">{isAr ? 'باقات معرفة بالنظام' : 'Configured plans'}</span>
              </div>

              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'الباقات النشطة' : 'Active Packages'}</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 block">
                  {packages.filter((p) => p.is_active).length}
                </span>
                <span className="text-xs text-emerald-600/80 mt-1 block font-medium">{isAr ? 'متاحة للشراء والتفعيل' : 'Open for purchase'}</span>
              </div>

              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'معروضة بالموقع' : 'Public Display'}</span>
                  <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
                    <Globe className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black font-mono text-sky-600 dark:text-sky-400 block">
                  {packages.filter((p) => p.is_public).length}
                </span>
                <span className="text-xs text-sky-600/80 mt-1 block font-medium">{isAr ? 'ظاهرة في صفحة الأسعار' : 'Visible on pricing page'}</span>
              </div>

              <div className={`p-4 rounded-2xl border transition-all shadow-sm ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'باقات مؤرشفة' : 'Archived'}</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                    <Archive className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 block">
                  {packages.filter((p) => p.is_archived).length}
                </span>
                <span className="text-xs text-slate-500 mt-1 block font-medium">{isAr ? 'نسخ تاريخية غير معروضة' : 'Archived snapshots'}</span>
              </div>
            </div>

            {/* Packages Table */}
            <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isPackagesLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ جلب الباقات...' : 'Loading packages...'}</div>
                  </div>
                ) : packages.length === 0 ? (
                  <div className={`py-16 text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Package className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                    <p className="text-sm font-semibold">{isAr ? 'لا توجد باقات معرفة حالياً.' : 'No packages found.'}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <CTable responsive align="middle" className={`mb-0 text-xs ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                      <CTableHead className={`${isDark ? 'bg-slate-950/70 border-b border-slate-800 text-slate-300' : 'bg-slate-100 border-b border-slate-200 text-slate-700'} font-bold`}>
                        <CTableRow>
                          <CTableHeaderCell className="py-3.5 px-4">{isAr ? 'المنتج' : 'Product'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'كود الباقة' : 'Code'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'اسم الباقة' : 'Package Name'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'السعر الشهري / السنوي' : 'Pricing'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'الحصص / الصلاحية' : 'Quotas'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'الموقع العام' : 'Public Display'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'حالة الشراء' : 'Purchase Status'}</CTableHeaderCell>
                          <CTableHeaderCell className="text-center px-4">{isAr ? 'الإجراءات' : 'Actions'}</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody className={`divide-y ${isDark ? 'divide-slate-800/50' : 'divide-slate-100'}`}>
                        {packages.map((pkg) => (
                          <CTableRow key={pkg.id} className={`${isDark ? 'hover:bg-slate-800/30' : 'hover:bg-slate-50'} transition-colors`}>
                            <CTableDataCell className="py-3.5 px-4">
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                pkg.product_category === 'erp'
                                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                              }`}>
                                {pkg.product_category === 'erp' ? 'GarmentOS ERP' : 'Waslat Worsh'}
                              </span>
                            </CTableDataCell>
                            <CTableDataCell className={`font-mono font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                              {pkg.code}
                            </CTableDataCell>
                            <CTableDataCell>
                              <span className={`font-black text-sm block ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{isAr ? pkg.name_ar : pkg.name_en}</span>
                              <span className={`text-xs font-medium line-clamp-1 mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? pkg.description_ar : pkg.description_en}</span>
                            </CTableDataCell>
                            <CTableDataCell className="font-mono">
                              <div className="font-black text-sm text-emerald-600 dark:text-emerald-400">{Number(pkg.monthly_price).toLocaleString()} ج.م / شهر</div>
                              {pkg.annual_price && (
                                <div className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{Number(pkg.annual_price).toLocaleString()} ج.م / سنة</div>
                              )}
                            </CTableDataCell>
                            <CTableDataCell>
                              {pkg.product_category !== 'erp' ? (
                                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                  {pkg.quota_rfq_count} {isAr ? 'طلبات قص' : 'RFQs'} ({pkg.billing_duration || 30} يوماً)
                                </span>
                              ) : (
                                <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'مصنع متكامل' : 'Full Factory'}</span>
                              )}
                            </CTableDataCell>
                            <CTableDataCell>
                              <button
                                type="button"
                                onClick={() => handleTogglePackagePublic(pkg)}
                                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                  pkg.is_public
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                    : isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-300'
                                }`}
                              >
                                {pkg.is_public ? (isAr ? 'معروضة' : 'Visible') : (isAr ? 'مخفية' : 'Hidden')}
                              </button>
                            </CTableDataCell>
                            <CTableDataCell>
                              <button
                                type="button"
                                onClick={() => handleTogglePackageActive(pkg)}
                                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                  pkg.is_active
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30'
                                }`}
                              >
                                {pkg.is_active ? (isAr ? 'متاحة للشراء' : 'Active') : (isAr ? 'معطلة' : 'Disabled')}
                              </button>
                            </CTableDataCell>
                            <CTableDataCell className="text-center px-4">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-600 dark:hover:text-white border border-amber-200/80 dark:border-amber-800/80 shadow-xs transition-all cursor-pointer group"
                                  onClick={() => handleOpenEditPkg(pkg)}
                                  title={isAr ? 'تعديل بيانات الباقة' : 'Edit'}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'تعديل' : 'Edit'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-50 hover:bg-cyan-600 text-cyan-700 hover:text-white dark:bg-cyan-950/40 dark:text-cyan-300 dark:hover:bg-cyan-600 dark:hover:text-white border border-cyan-200/80 dark:border-cyan-800/80 shadow-xs transition-all cursor-pointer group"
                                  onClick={() => handleDuplicatePackage(pkg)}
                                  title={isAr ? 'استنساخ الباقة' : 'Duplicate'}
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'نسخ' : 'Copy'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs transition-all cursor-pointer group"
                                  onClick={() => handleViewSubscribers(pkg)}
                                  title={isAr ? 'عرض المشتركين' : 'Subscribers'}
                                >
                                  <Users className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'المشتركون' : 'Subscribers'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white border border-rose-200/80 dark:border-rose-800/80 shadow-xs transition-all cursor-pointer group"
                                  onClick={() => handleArchivePackage(pkg)}
                                  title={isAr ? 'أرشفة الباقة' : 'Archive'}
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'أرشفة' : 'Archive'}</span>
                                </button>
                              </div>
                            </CTableDataCell>
                          </CTableRow>
                        ))}
                      </CTableBody>
                    </CTable>
                  </div>
                )}
              </CCardBody>
            </CCard>
          </div>
        )}

        {/* SECTION: SAAS FEATURES CATALOG */}
        {activeTab === 'saas_features' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2.5`}>
                  <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center shrink-0 border border-cyan-500/20">
                    <Layers className="w-5 h-5" />
                  </div>
                  <span>{isAr ? 'كتالوج الميزات والصلاحيات السحابية (Feature Catalog)' : 'SaaS Feature Catalog'}</span>
                </h1>
                <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isAr
                    ? 'إدارة مفاتيح الميزات البرمجية، التحكم في التفعيل العام للميزات على مستوى المنصة، وجدول المقارنة العام.'
                    : 'Manage feature keys, global platform kill-switches, and public comparison matrix visibility.'}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={loadFeatures}
                  disabled={isFeaturesLoading}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-xs disabled:opacity-50 group ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-cyan-500' : 'bg-white border-slate-200 text-slate-800 hover:border-cyan-400 hover:shadow-md'
                  }`}
                  title={isAr ? 'تحديث الميزات' : 'Refresh'}
                >
                  <div className="w-5 h-5 rounded-lg bg-cyan-500/15 text-cyan-500 flex items-center justify-center group-hover:rotate-180 transition-transform duration-500">
                    <RefreshCw className={`w-3.5 h-3.5 ${isFeaturesLoading ? 'animate-spin' : ''}`} />
                  </div>
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFeatureCategoryFilter('all')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  featureCategoryFilter === 'all'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25 ring-2 ring-rose-600/30'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs'
                }`}
              >
                {isAr ? 'كافة الميزات' : 'All Features'}
              </button>
              <button
                type="button"
                onClick={() => setFeatureCategoryFilter('erp')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  featureCategoryFilter === 'erp'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-600/30'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs'
                }`}
              >
                {isAr ? 'ميزات GarmentOS ERP' : 'ERP Features'}
              </button>
              <button
                type="button"
                onClick={() => setFeatureCategoryFilter('waslat_worsh')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  featureCategoryFilter === 'waslat_worsh'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/25 ring-2 ring-amber-600/30'
                    : isDark ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs'
                }`}
              >
                {isAr ? 'ميزات سوق وصلة ورش' : 'Waslat Worsh Features'}
              </button>
            </div>

            {/* Features Table */}
            <CCard className={`rounded-2xl shadow-sm overflow-hidden border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isFeaturesLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'جارِ جلب الميزات...' : 'Loading features...'}</div>
                  </div>
                ) : saasFeatures.length === 0 ? (
                  <div className={`py-16 text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Layers className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                    <p className="text-sm font-semibold">{isAr ? 'لا توجد ميزات مسجلة في الكتالوج.' : 'No features found.'}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <CTable responsive align="middle" className={`mb-0 text-xs ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                      <CTableHead className={`${isDark ? 'bg-slate-950/70 border-b border-slate-800 text-slate-300' : 'bg-slate-100 border-b border-slate-200 text-slate-700'} font-bold`}>
                        <CTableRow>
                          <CTableHeaderCell className="py-3.5 px-4">{isAr ? 'القسم' : 'Category'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'مفتاح الميزة (Feature Key)' : 'Feature Key'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'اسم الميزة (عربي / إنجليزي)' : 'Feature Name'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'النوع' : 'Type'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'التفعيل العام للمنصة' : 'Global Platform Switch'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'الظهور بجدول المقارنة' : 'Public Comparison'}</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody className={`divide-y ${isDark ? 'divide-slate-800/50' : 'divide-slate-100'}`}>
                        {saasFeatures.map((feat) => (
                          <CTableRow key={feat.id} className={`${isDark ? 'hover:bg-slate-800/30' : 'hover:bg-slate-50'} transition-colors`}>
                            <CTableDataCell className="py-3.5 px-4">
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                feat.product_category === 'erp'
                                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                              }`}>
                                {feat.product_category === 'erp' ? 'ERP' : 'Waslat Worsh'}
                              </span>
                            </CTableDataCell>
                            <CTableDataCell className={`font-mono font-bold text-xs ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                              {feat.feature_key}
                            </CTableDataCell>
                            <CTableDataCell>
                              <span className={`font-black text-sm block ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{feat.name_ar}</span>
                              <span className={`text-xs font-medium block mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{feat.name_en}</span>
                            </CTableDataCell>
                            <CTableDataCell>
                              <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${isDark ? 'bg-slate-800 text-slate-300 border border-slate-700' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
                                {feat.feature_type || 'boolean'}
                              </span>
                            </CTableDataCell>
                            <CTableDataCell>
                              <button
                                type="button"
                                onClick={() => handleToggleFeatureActive(feat)}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                                  feat.is_active
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30'
                                }`}
                              >
                                {feat.is_active ? (
                                  <>
                                    <ToggleRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                    <span>{isAr ? 'مفعلة عاماً' : 'Globally Active'}</span>
                                  </>
                                ) : (
                                  <>
                                    <ToggleLeft className="w-4 h-4 text-rose-500" />
                                    <span>{isAr ? 'معطلة عاماً' : 'Globally Disabled'}</span>
                                  </>
                                )}
                              </button>
                            </CTableDataCell>
                            <CTableDataCell>
                              <button
                                type="button"
                                onClick={() => handleToggleFeaturePublic(feat)}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                  feat.is_public
                                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30'
                                    : isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-500 border-slate-300'
                                }`}
                              >
                                {feat.is_public ? (isAr ? 'معروضة بالمقارنة' : 'In Public Table') : (isAr ? 'مخفية' : 'Hidden')}
                              </button>
                            </CTableDataCell>
                          </CTableRow>
                        ))}
                      </CTableBody>
                    </CTable>
                  </div>
                )}
              </CCardBody>
            </CCard>
          </div>
        )}

        {/* TAB: INVOICES & RENEWALS ARCHIVE */}
        {activeTab === 'invoices' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'سجل الفواتير المؤكدة وتواريخ التجديد' : 'Confirmed Invoices & Renewals'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr
                      ? 'أرشيف فواتير اشتراكات المصانع المسددة والمعتمدة. تبقى كل فاتورة محفوظة تلقائياً حتى موعد التجديد القادم مع بيان العداد الزمني المتبقي.'
                      : 'Archive of confirmed tenant subscription invoices. Invoices remain archived with live renewal countdown until next billing cycle.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadAdminInvoices(adminInvoicesPage)}
                  disabled={isAdminInvoicesLoading}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-xs transition-all cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAdminInvoicesLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث الفواتير' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Invoices Search Card */}
            <div className={`rounded-2xl shadow-sm border p-4 ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadAdminInvoices(1, adminInvoicesSearch);
                }}
                className="flex flex-col sm:flex-row items-center gap-3"
              >
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={adminInvoicesSearch}
                    onChange={(e) => setAdminInvoicesSearch(e.target.value)}
                    placeholder={isAr ? 'بحث برقم الفاتورة (INV-...) أو اسم المصنع أو كود المصنع...' : 'Search by invoice number, tenant name, or code...'}
                    className={`w-full pl-9 rtl:pl-3 rtl:pr-9 text-xs rounded-xl py-2 border transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="submit"
                    disabled={isAdminInvoicesLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{isAdminInvoicesLoading ? (isAr ? 'جارِ البحث...' : 'Searching...') : (isAr ? 'بحث' : 'Search')}</span>
                  </button>
                  {adminInvoicesSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminInvoicesSearch('');
                        loadAdminInvoices(1, '');
                      }}
                      className={`px-3 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        isDark ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {isAr ? 'مسح' : 'Clear'}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Invoices List Table */}
            <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardHeader className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                <div className="font-bold text-xs flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-500" />
                  <span>{isAr ? 'قائمة الفواتير المعتمدة' : 'Confirmed Invoices'}</span>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {adminInvoicesTotal} {isAr ? 'فاتورة' : 'invoices'}
                  </span>
                </div>
              </CCardHeader>

              <CCardBody className="p-0">
                {isAdminInvoicesLoading ? (
                  <div className="py-20 text-center">
                    <CSpinner color="primary" />
                    <div className={`text-xs mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {isAr ? 'جارِ جلب سجل الفواتير والتجديدات...' : 'Loading invoices...'}
                    </div>
                  </div>
                ) : adminInvoicesList.length === 0 ? (
                  <div className="py-16 text-center text-slate-400">
                    <Receipt className="w-12 h-12 mx-auto text-slate-400 mb-3 opacity-50" />
                    <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">{isAr ? 'لا توجد فواتير مطابقة للبحث حالياً.' : 'No invoices found.'}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {isAr ? 'تظهر الفواتير هنا تلقائياً بمجرد اعتماد إيصال سداد أي مصنع في المنصة.' : 'Invoices appear here once subscription payments are approved.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <CTable responsive align="middle" className="mb-0 text-xs">
                      <CTableHead className={`${isDark ? 'bg-slate-950/70 border-b border-slate-800 text-slate-300' : 'bg-slate-100 border-b border-slate-200 text-slate-700'} font-bold`}>
                        <CTableRow>
                          <CTableHeaderCell>{isAr ? 'رقم الفاتورة' : 'Invoice #'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'المصنع / المستأجر' : 'Tenant / Factory'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'الباقة' : 'Plan'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'المبلغ المسدد' : 'Paid Amount'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'طريقة التحويل والرقم المرجعي' : 'Payment Details'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'تاريخ السداد' : 'Paid Date'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'موعد التجديد القادم' : 'Next Renewal'}</CTableHeaderCell>
                          <CTableHeaderCell className="text-center">{isAr ? 'الإجراءات' : 'Actions'}</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                        {adminInvoicesList.map((inv: any) => {
                          const daysLeft = inv.days_until_renewal;
                          return (
                            <CTableRow key={inv.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                              <CTableDataCell className="font-mono font-bold">
                                <div className="flex items-center gap-1.5">
                                  <Receipt className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                  <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-black">{inv.invoice_number || `INV-${inv.id.substring(0, 8)}`}</span>
                                </div>
                              </CTableDataCell>
                              <CTableDataCell>
                                <div className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{inv.tenant?.name || inv.tenant_name || '-'}</div>
                                <div className="text-[10px] text-indigo-500 dark:text-indigo-400 font-mono font-bold">
                                  {inv.tenant?.code ? `[${inv.tenant.code}]` : ''} {inv.tenant?.subdomain ? `${inv.tenant.subdomain}.garmentos.cloud` : ''}
                                </div>
                              </CTableDataCell>
                              <CTableDataCell>
                                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 capitalize">
                                  {inv.plan_code}
                                </span>
                              </CTableDataCell>
                              <CTableDataCell className={`font-mono font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {Number(inv.amount || inv.amount_paid || 0).toLocaleString()} {inv.currency || 'EGP'}
                              </CTableDataCell>
                              <CTableDataCell>
                                <div className={`text-[11px] font-bold capitalize ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{inv.payment_method?.replace('_', ' ')}</div>
                                <div className="text-[10px] text-slate-500 font-mono font-semibold">Ref: {inv.transaction_reference || inv.transfer_reference}</div>
                              </CTableDataCell>
                              <CTableDataCell className={`font-mono text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {inv.paid_at ? new Date(inv.paid_at).toLocaleDateString() : (inv.created_at ? new Date(inv.created_at).toLocaleDateString() : '-')}
                              </CTableDataCell>
                              <CTableDataCell>
                                <div className={`font-mono text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                  {inv.renewal_date ? new Date(inv.renewal_date).toLocaleDateString() : '-'}
                                </div>
                                {daysLeft !== null && daysLeft !== undefined && (
                                  <div className="mt-0.5">
                                    {daysLeft > 7 ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                        <span>{isAr ? `متبقي ${daysLeft} يوماً` : `${daysLeft} days left`}</span>
                                      </span>
                                    ) : daysLeft > 0 ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                        <span>{isAr ? `يستحق قريباً (${daysLeft} أيام)` : `Due soon (${daysLeft}d)`}</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                        <span>{isAr ? 'حان موعد التجديد' : 'Due for renewal'}</span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </CTableDataCell>
                              <CTableDataCell className="text-center">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedInvoiceForModal(inv);
                                      setIsInvoiceModalOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs hover:shadow-md hover:shadow-indigo-500/25 transition-all cursor-pointer group"
                                    title={isAr ? 'عرض الفاتورة الرسمية والطباعة' : 'View & Print Invoice'}
                                  >
                                    <div className="w-5 h-5 rounded-lg bg-indigo-500/15 dark:bg-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                                      <Printer className="w-3.5 h-3.5" />
                                    </div>
                                    <span>{isAr ? 'طباعة الفاتورة' : 'Print'}</span>
                                  </button>

                                  {inv.id && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenReceipt(inv.id)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs hover:shadow-md hover:shadow-emerald-500/25 transition-all cursor-pointer group"
                                      title={isAr ? 'معاينة إيصال التحويل البنكي' : 'View Transfer Receipt'}
                                    >
                                      <div className="w-5 h-5 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-300 group-hover:bg-white/20 group-hover:text-white transition-colors">
                                        <Receipt className="w-3.5 h-3.5" />
                                      </div>
                                      <span>{isAr ? 'الإيصال' : 'Receipt'}</span>
                                    </button>
                                  )}
                                </div>
                              </CTableDataCell>
                            </CTableRow>
                          );
                        })}
                      </CTableBody>
                    </CTable>
                  </div>
                )}
              </CCardBody>
            </CCard>
          </div>
        )}

        {/* TAB: WASLAT WORSH MARKETPLACE COMMISSIONS (SUPER ADMIN QUEUE) */}
        {activeTab === 'ww_commissions' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 border border-rose-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'طابور تدقيق واعتماد عمولات سوق وصلة ورش' : 'Marketplace Commissions Audit Queue'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr
                      ? 'مراجعة وتدقيق إيصالات سداد إنستاباي لعمولات الصفقات المبرمة (3% لطالب التشغيل و3% لمنفذ التشغيل) والاعتماد اليدوي الصارم مع القيد المحاسبي المزدوج.'
                      : 'Audit and approve manual InstaPay commission payments (3% requester + 3% provider) with double-entry ledger posting.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadAdminCommissions(adminCommPagination.current_page)}
                  disabled={isAdminCommissionsLoading}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all cursor-pointer shadow-sm"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAdminCommissionsLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <CCard className={`rounded-2xl border shadow-sm ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-4">
                <CRow className="g-3">
                  <CCol xs={12} sm={4}>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute top-3 start-3 text-slate-400" />
                      <input
                        type="text"
                        value={adminCommSearch}
                        onChange={(e) => setAdminCommSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && loadAdminCommissions(1)}
                        placeholder={isAr ? 'بحث برقم المعاملة، اسم المصنع، كود الطلب...' : 'Search ref, tenant, RFQ...'}
                        className={`w-full ps-9 pe-3 py-2 text-xs rounded-xl border ${
                          isDark ? 'bg-slate-800/90 border-slate-700 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </CCol>
                  <CCol xs={6} sm={4}>
                    <CFormSelect
                      size="sm"
                      value={adminCommStatusFilter}
                      onChange={(e) => setAdminCommStatusFilter(e.target.value as any)}
                      className={`text-xs rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      <option value="all">{isAr ? 'جميع الحالات' : 'All Statuses'}</option>
                      <option value="provisional">{isAr ? 'مشروطة (بانتظار إتمام واستلام الطلب)' : 'Provisional (Pending Completion)'}</option>
                      <option value="payment_submitted">{isAr ? 'تم تقديم الإثبات (قيد المراجعة)' : 'Payment Submitted (Reviewing)'}</option>
                      <option value="pending">{isAr ? 'معلق (بانتظار السداد)' : 'Pending Payment'}</option>
                      <option value="paid">{isAr ? 'معتمد ومسدد' : 'Approved & Paid'}</option>
                      <option value="rejected">{isAr ? 'مرفوض' : 'Rejected'}</option>
                      <option value="waived">{isAr ? 'معفى بقرار إداري' : 'Waived'}</option>
                    </CFormSelect>
                  </CCol>
                  <CCol xs={6} sm={4}>
                    <CFormSelect
                      size="sm"
                      value={adminCommPayerFilter}
                      onChange={(e) => setAdminCommPayerFilter(e.target.value as any)}
                      className={`text-xs rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      <option value="all">{isAr ? 'كافة جهات الالتزام' : 'All Payers'}</option>
                      <option value="requester">{isAr ? 'طالب التشغيل (3%)' : 'Requester (3%)'}</option>
                      <option value="provider">{isAr ? 'ورشة التشغيل (3%)' : 'Workshop (3%)'}</option>
                    </CFormSelect>
                  </CCol>
                </CRow>
              </CCardBody>
            </CCard>

            {/* Commissions Table */}
            <CCard className={`rounded-2xl border shadow-sm ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
              <CCardBody className="p-0">
                {isAdminCommissionsLoading ? (
                  <div className="py-20 text-center text-slate-400">
                    <CSpinner size="sm" color="danger" />
                    <span className="ms-2 text-xs">{isAr ? 'جارِ جلب سجلات العمولات...' : 'Loading commissions...'}</span>
                  </div>
                ) : adminCommissions.length === 0 ? (
                  <div className="py-20 text-center text-slate-400">
                    <ShieldCheck className="w-12 h-12 mx-auto mb-3 opacity-30 text-rose-500" />
                    <p className="text-sm font-bold">{isAr ? 'لا توجد عمولات مطابقة للتصفية الحالية' : 'No commission records found'}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <CTable hover align="middle" className="mb-0 text-xs">
                      <CTableHead className={isDark ? 'bg-slate-800/60 text-slate-300' : 'bg-slate-50 text-slate-700'}>
                        <CTableRow>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'الشركة / المصنع' : 'Tenant'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'طلب التشغيل' : 'RFQ'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'جهة الالتزام' : 'Payer'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'قيمة الصفقة' : 'Gross Value'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'العمولة المستحقة (3%)' : 'Commission (3%)'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'الحالة' : 'Status'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4">{isAr ? 'بيانات التحويل' : 'Payment Proof'}</CTableHeaderCell>
                          <CTableHeaderCell className="py-3 px-4 text-center">{isAr ? 'الإجراءات' : 'Actions'}</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody>
                        {adminCommissions.map((comm) => {
                          const isPaid = comm.status === 'paid';
                          const isSubmitted = comm.status === 'payment_submitted' || comm.status === 'under_review';
                          const isRejected = comm.status === 'rejected';
                          const isPending = comm.status === 'pending';
                          const isWaived = comm.status === 'waived';
                          const latestSub = comm.latest_submission || (comm.submissions && comm.submissions[0]);

                          return (
                            <CTableRow key={comm.id} className={isDark ? 'border-b border-slate-800' : 'border-b border-slate-100'}>
                              <CTableDataCell className="py-3 px-4">
                                <div className="font-bold text-slate-900 dark:text-white">{comm.tenant?.name || 'شركة غير معرفة'}</div>
                                <div className="text-[10px] text-slate-400 font-mono">{comm.tenant?.subdomain || comm.tenant_id}</div>
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4">
                                <div className="font-semibold text-slate-800 dark:text-slate-200">{comm.rfq?.title || 'طلب قص وتشغيل'}</div>
                                <div className="text-[10px] text-slate-400 font-mono">{comm.rfq?.rfq_number || comm.rfq_id}</div>
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4">
                                <CBadge color={comm.payer_type === 'requester' ? 'info' : 'secondary'} className="text-[10px] font-bold">
                                  {comm.payer_type === 'requester' ? (isAr ? 'طالب تشغيل' : 'Requester') : (isAr ? 'ورشة تشغيل' : 'Workshop')}
                                </CBadge>
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4 font-mono font-semibold">
                                {Number(comm.gross_amount).toLocaleString()} ج.م
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4 font-mono font-black text-rose-500">
                                {Number(comm.commission_amount).toLocaleString()} ج.م
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4">
                                {comm.status === 'provisional' && (
                                  <CBadge color="secondary" className="text-[10px] font-bold">
                                    {isAr ? 'مشروطة بإتمام الطلب' : 'Provisional'}
                                  </CBadge>
                                )}
                                {isPaid && (
                                  <CBadge color="success" className="text-[10px] font-bold">
                                    {isAr ? 'معتمد ومسدد' : 'Approved & Paid'}
                                  </CBadge>
                                )}
                                {isSubmitted && (
                                  <CBadge color="warning" className="text-[10px] font-bold animate-pulse">
                                    {isAr ? 'قيد المراجعة' : 'Under Review'}
                                  </CBadge>
                                )}
                                {isRejected && (
                                  <CBadge color="danger" className="text-[10px] font-bold">
                                    {isAr ? 'مرفوض' : 'Rejected'}
                                  </CBadge>
                                )}
                                {isPending && (
                                  <CBadge color="secondary" className="text-[10px] font-bold">
                                    {isAr ? 'معلق' : 'Pending'}
                                  </CBadge>
                                )}
                                {isWaived && (
                                  <CBadge color="dark" className="text-[10px] font-bold">
                                    {isAr ? 'معفى' : 'Waived'}
                                  </CBadge>
                                )}
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4">
                                {latestSub ? (
                                  <div className="space-y-0.5">
                                    <div className="font-mono font-bold text-slate-700 dark:text-slate-300 text-[11px]">{latestSub.transfer_reference}</div>
                                    <div className="text-[10px] text-slate-400 font-mono">{Number(latestSub.transfer_amount).toLocaleString()} ج.م</div>
                                    <button
                                      type="button"
                                      onClick={() => handleViewAdminCommReceipt(comm.id)}
                                      className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 underline"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>{isAr ? 'معاينة الإيصال' : 'View Receipt'}</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400">{isAr ? 'لم يرفع إثبات بعد' : 'No proof yet'}</span>
                                )}
                              </CTableDataCell>
                              <CTableDataCell className="py-3 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                  {isSubmitted && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenApproveCommModal(comm)}
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all cursor-pointer shadow-xs"
                                      >
                                        {isAr ? 'اعتماد السداد' : 'Approve'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenRejectCommModal(comm)}
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-all cursor-pointer shadow-xs"
                                      >
                                        {isAr ? 'رفض' : 'Reject'}
                                      </button>
                                    </>
                                  )}
                                  {isRejected && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenApproveCommModal(comm)}
                                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all cursor-pointer"
                                    >
                                      {isAr ? 'اعتماد استثنائي' : 'Force Approve'}
                                    </button>
                                  )}
                                  {isPending && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenWaiveCommModal(comm)}
                                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-700 hover:bg-slate-600 text-slate-200 transition-all cursor-pointer"
                                    >
                                      {isAr ? 'إعفاء' : 'Waive'}
                                    </button>
                                  )}
                                  {isPaid && (
                                    <span className="text-[10px] font-bold text-emerald-500 flex items-center gap-1">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>{isAr ? 'معتمد' : 'Verified'}</span>
                                    </span>
                                  )}
                                </div>
                              </CTableDataCell>
                            </CTableRow>
                          );
                        })}
                      </CTableBody>
                    </CTable>
                  </div>
                )}
              </CCardBody>
            </CCard>
          </div>
        )}

        {/* TAB: PAYMENT SETTINGS (CONTROL PANEL FOR PAYMENT CHANNELS & NUMBERS) */}
        {activeTab === 'payment_settings' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {isAr ? 'إعدادات قنوات وبيانات السداد الرسمية' : 'Payment Channels & Numbers Control'}
                  </h1>
                  <p className={`text-xs mt-1.5 font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {isAr
                      ? 'لوحة التحكم المركزية لتفعيل أو إيقاف قنوات السداد وتعديل الأرقام الرسمية (فودافون كاش، إنستاباي، التحويل البنكي، والواتساب) ديناميكياً وتحديثها فوراً لدى جميع المصانع المشتركة.'
                      : 'Manage payment channels, phone numbers, bank accounts, and WhatsApp contacts dynamically with live updates across tenant portals.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadAdminPaymentSettings}
                  disabled={isPaymentSettingsLoading}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-xs transition-all cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 hover:text-white'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isPaymentSettingsLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'استعادة الإعدادات' : 'Reload'}</span>
                </button>
              </div>
            </div>

            <CRow className="g-4">
              {/* Settings Form Column */}
              <CCol xs={12} lg={7} xl={8}>
                <form onSubmit={handleSavePaymentSettings} className="space-y-5">
                  {/* Channel 1: Vodafone Cash & Wallets */}
                  <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <CCardHeader className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center font-black text-xs border border-rose-500/20">
                          VC
                        </div>
                        <div>
                          <div className="font-bold text-xs">{isAr ? 'فودافون كاش والمحافظ الإلكترونية' : 'Vodafone Cash & Wallets'}</div>
                          <div className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{isAr ? 'محافظ الهاتف الذكي (فودافون كاش، أورنج كاش، اتصالات كاش، وي باي)' : 'Smart wallets'}</div>
                        </div>
                      </div>
                      <CFormSwitch
                        id="switch_vodafone_cash"
                        checked={Boolean(adminPaymentSettings.vodafone_cash_enabled)}
                        onChange={(e) =>
                          setAdminPaymentSettings({
                            ...adminPaymentSettings,
                            vodafone_cash_enabled: e.target.checked,
                          })
                        }
                        label={adminPaymentSettings.vodafone_cash_enabled ? (isAr ? 'مفعل' : 'Enabled') : (isAr ? 'معطل' : 'Disabled')}
                        className="text-xs font-bold"
                      />
                    </CCardHeader>
                    <CCardBody className="p-4 space-y-3">
                      <div>
                        <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {isAr ? 'رقم محفظة فودافون كاش المعتمد' : 'Vodafone Cash Wallet Number'}
                        </label>
                        <CFormInput
                          type="text"
                          size="sm"
                          value={adminPaymentSettings.vodafone_cash_number || ''}
                          onChange={(e) =>
                            setAdminPaymentSettings({
                              ...adminPaymentSettings,
                              vodafone_cash_number: e.target.value,
                            })
                          }
                          placeholder="01220821706"
                          dir="ltr"
                          className={`font-mono text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                        />
                      </div>
                    </CCardBody>
                  </CCard>

                  {/* Channel 2: InstaPay Direct Phone */}
                  <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <CCardHeader className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center font-black text-xs border border-indigo-500/20">
                          IP
                        </div>
                        <div>
                          <div className="font-bold text-xs">{isAr ? 'إنستاباي برقم الموبايل المباشر' : 'InstaPay Direct Mobile'}</div>
                          <div className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{isAr ? 'التحويل اللحظي المباشر عبر رقم الموبايل المسجل' : 'Instant transfer via mobile number'}</div>
                        </div>
                      </div>
                      <CFormSwitch
                        id="switch_instapay_phone"
                        checked={Boolean(adminPaymentSettings.instapay_phone_enabled)}
                        onChange={(e) =>
                          setAdminPaymentSettings({
                            ...adminPaymentSettings,
                            instapay_phone_enabled: e.target.checked,
                          })
                        }
                        label={adminPaymentSettings.instapay_phone_enabled ? (isAr ? 'مفعل' : 'Enabled') : (isAr ? 'معطل' : 'Disabled')}
                        className="text-xs font-bold"
                      />
                    </CCardHeader>
                    <CCardBody className="p-4 space-y-3">
                      <div>
                        <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {isAr ? 'رقم موبايل إنستاباي المعتمد' : 'InstaPay Mobile Number'}
                        </label>
                        <CFormInput
                          type="text"
                          size="sm"
                          value={adminPaymentSettings.instapay_phone_number || ''}
                          onChange={(e) =>
                            setAdminPaymentSettings({
                              ...adminPaymentSettings,
                              instapay_phone_number: e.target.value,
                            })
                          }
                          placeholder="01220821706"
                          dir="ltr"
                          className={`font-mono text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                        />
                      </div>
                    </CCardBody>
                  </CCard>

                  {/* Channel 3: InstaPay IPA Address */}
                  <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <CCardHeader className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center font-black text-xs border border-sky-500/20">
                          @
                        </div>
                        <div>
                          <div className="font-bold text-xs">{isAr ? 'عنوان إنستاباي الرسمي (IPA Address)' : 'InstaPay IPA Address'}</div>
                          <div className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{isAr ? 'عنوان الدفع اللحظي الخاص بالمنصة' : 'Payment address e.g. name@instapay'}</div>
                        </div>
                      </div>
                      <CFormSwitch
                        id="switch_instapay_ipa"
                        checked={Boolean(adminPaymentSettings.instapay_ipa_enabled)}
                        onChange={(e) =>
                          setAdminPaymentSettings({
                            ...adminPaymentSettings,
                            instapay_ipa_enabled: e.target.checked,
                          })
                        }
                        label={adminPaymentSettings.instapay_ipa_enabled ? (isAr ? 'مفعل' : 'Enabled') : (isAr ? 'معطل' : 'Disabled')}
                        className="text-xs font-bold"
                      />
                    </CCardHeader>
                    <CCardBody className="p-4 space-y-3">
                      <div>
                        <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {isAr ? 'عنوان إنستاباي (IPA)' : 'InstaPay Payment Address (IPA)'}
                        </label>
                        <CFormInput
                          type="text"
                          size="sm"
                          value={adminPaymentSettings.instapay_ipa_address || ''}
                          onChange={(e) =>
                            setAdminPaymentSettings({
                              ...adminPaymentSettings,
                              instapay_ipa_address: e.target.value,
                            })
                          }
                          placeholder="garmentos@instapay"
                          dir="ltr"
                          className={`font-mono text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                        />
                      </div>
                    </CCardBody>
                  </CCard>

                  {/* Channel 4: Bank Transfer (NBE) */}
                  <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <CCardHeader className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center font-black text-xs border border-emerald-500/20">
                          NBE
                        </div>
                        <div>
                          <div className="font-bold text-xs">{isAr ? 'التحويل البنكي الرسمي (الأهلي NBE)' : 'Official Bank Transfer (NBE)'}</div>
                          <div className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{isAr ? 'التحويل المباشر للحساب البنكي الرسمي للشركات' : 'Corporate bank account details'}</div>
                        </div>
                      </div>
                      <CFormSwitch
                        id="switch_bank_transfer"
                        checked={Boolean(adminPaymentSettings.bank_transfer_enabled)}
                        onChange={(e) =>
                          setAdminPaymentSettings({
                            ...adminPaymentSettings,
                            bank_transfer_enabled: e.target.checked,
                          })
                        }
                        label={adminPaymentSettings.bank_transfer_enabled ? (isAr ? 'مفعل' : 'Enabled') : (isAr ? 'معطل' : 'Disabled')}
                        className="text-xs font-bold"
                      />
                    </CCardHeader>
                    <CCardBody className="p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {isAr ? 'اسم البنك والفرع' : 'Bank & Branch'}
                          </label>
                          <CFormInput
                            type="text"
                            size="sm"
                            value={adminPaymentSettings.bank_name || ''}
                            onChange={(e) =>
                              setAdminPaymentSettings({
                                ...adminPaymentSettings,
                                bank_name: e.target.value,
                              })
                            }
                            placeholder="البنك الأهلي المصري (NBE) - فرع الشركات"
                            className={`text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                          />
                        </div>
                        <div>
                          <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {isAr ? 'رقم الحساب البنكي المعتمد' : 'Bank Account Number'}
                          </label>
                          <CFormInput
                            type="text"
                            size="sm"
                            value={adminPaymentSettings.bank_account_number || ''}
                            onChange={(e) =>
                              setAdminPaymentSettings({
                                ...adminPaymentSettings,
                                bank_account_number: e.target.value,
                              })
                            }
                            placeholder="12345678901234"
                            dir="ltr"
                            className={`font-mono text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {isAr ? 'اسم المستفيد / الحساب' : 'Beneficiary / Account Name'}
                        </label>
                        <CFormInput
                          type="text"
                          size="sm"
                          value={adminPaymentSettings.bank_account_name || ''}
                          onChange={(e) =>
                            setAdminPaymentSettings({
                              ...adminPaymentSettings,
                              bank_account_name: e.target.value,
                            })
                          }
                          placeholder="شركة GarmentOS للحلول الرقمية"
                          className={`text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                        />
                      </div>
                    </CCardBody>
                  </CCard>

                  {/* Channel 5: Direct WhatsApp & Support Phone */}
                  <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <CCardHeader className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center font-black text-xs border border-emerald-500/20">
                          <MessageCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-xs">{isAr ? 'زر واتساب المباشر للمالك وهاتف الدعم' : 'Owner WhatsApp & Support Hotline'}</div>
                          <div className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{isAr ? 'فتح محادثة واتساب فورية بالرسالة المسبقة وتجهيز بيانات المصنع' : 'Direct WhatsApp chat link & support hotline'}</div>
                        </div>
                      </div>
                      <CFormSwitch
                        id="switch_whatsapp"
                        checked={Boolean(adminPaymentSettings.whatsapp_enabled)}
                        onChange={(e) =>
                          setAdminPaymentSettings({
                            ...adminPaymentSettings,
                            whatsapp_enabled: e.target.checked,
                          })
                        }
                        label={adminPaymentSettings.whatsapp_enabled ? (isAr ? 'مفعل' : 'Enabled') : (isAr ? 'معطل' : 'Disabled')}
                        className="text-xs font-bold"
                      />
                    </CCardHeader>
                    <CCardBody className="p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {isAr ? 'رقم واتساب المالك المباشر (صيغة دولية بدون +)' : 'WhatsApp Number (e.g. 201220821706)'}
                          </label>
                          <CFormInput
                            type="text"
                            size="sm"
                            value={adminPaymentSettings.whatsapp_number || ''}
                            onChange={(e) =>
                              setAdminPaymentSettings({
                                ...adminPaymentSettings,
                                whatsapp_number: e.target.value,
                              })
                            }
                            placeholder="201220821706"
                            dir="ltr"
                            className={`font-mono text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                          />
                        </div>
                        <div>
                          <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {isAr ? 'رقم هاتف الدعم الفوري' : 'Direct Support Hotline'}
                          </label>
                          <CFormInput
                            type="text"
                            size="sm"
                            value={adminPaymentSettings.support_phone_number || ''}
                            onChange={(e) =>
                              setAdminPaymentSettings({
                                ...adminPaymentSettings,
                                support_phone_number: e.target.value,
                              })
                            }
                            placeholder="01220821706"
                            dir="ltr"
                            className={`font-mono text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {isAr ? 'نص رسالة واتساب المسبقة' : 'Pre-filled WhatsApp Message'}
                        </label>
                        <CFormTextarea
                          rows={2}
                          value={adminPaymentSettings.whatsapp_message || ''}
                          onChange={(e) =>
                            setAdminPaymentSettings({
                              ...adminPaymentSettings,
                              whatsapp_message: e.target.value,
                            })
                          }
                          placeholder="السلام عليكم، قمت بسداد اشتراك مصنعي في GarmentOS Cloud وأود تأكيد الاعتماد."
                          className={`text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                        />
                      </div>
                    </CCardBody>
                  </CCard>

                  {/* Channel 6: Instructions Notes */}
                  <CCard className={`rounded-2xl shadow-sm border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <CCardHeader className={`p-4 border-b ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <div className="font-bold text-xs">{isAr ? 'توجيهات وملاحظات السداد المعروضة للمصانع' : 'Payment Instructions & Notice'}</div>
                    </CCardHeader>
                    <CCardBody className="p-4">
                      <CFormTextarea
                        rows={3}
                        value={adminPaymentSettings.instructions_notes_ar || ''}
                        onChange={(e) =>
                          setAdminPaymentSettings({
                            ...adminPaymentSettings,
                            instructions_notes_ar: e.target.value,
                          })
                        }
                        placeholder="يرجى تحويل قيمة الباقة المختارة عبر إنستاباي أو فودافون كاش أو التحويل البنكي ثم رفع صورة الإيصال لاعتماد وتفعيل الحساب فوراً."
                        className={`text-xs rounded-xl py-2 ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                      />
                    </CCardBody>
                  </CCard>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSavingPaymentSettings}
                      className="w-full py-3.5 rounded-xl font-black text-xs text-white shadow-lg shadow-amber-600/25 bg-amber-600 hover:bg-amber-700 transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isSavingPaymentSettings ? (
                        <>
                          <CSpinner size="sm" />
                          <span>{isAr ? 'جارِ حفظ ونشر الإعدادات...' : 'Saving changes...'}</span>
                        </>
                      ) : (
                        <>
                          <Sliders className="w-4 h-4" />
                          <span>{isAr ? 'حفظ ونشر التعديلات فوراً على المنصة' : 'Save & Publish Payment Settings'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </CCol>

              {/* Live Preview Column */}
              <CCol xs={12} lg={5} xl={4}>
                <div className="sticky top-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{isAr ? 'معاينة حية لشاشة السداد عند المصانع' : 'Live Tenant Payment Preview'}</span>
                    </span>
                    <CBadge color="info" className="text-[10px]">
                      {isAr ? 'مباشر وتفاعلي' : 'Live Preview'}
                    </CBadge>
                  </div>

                  <div className={`rounded-2xl border ${isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'} p-4 shadow-md space-y-4`}>
                    <div className={`text-xs font-bold border-b pb-2 ${isDark ? 'text-slate-200 border-slate-800' : 'text-slate-800 border-slate-200'}`}>
                      {isAr ? 'بيانات التحويل الرسمي المعتمدة' : 'Official Payment Channels'}
                    </div>

                    {/* Preview: Vodafone Cash */}
                    {adminPaymentSettings.vodafone_cash_enabled && (
                      <div className={`p-3 rounded-xl border space-y-1 ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <div className={`flex items-center justify-between text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span>{isAr ? 'فودافون كاش والمحافظ الإلكترونية' : 'Vodafone Cash'}</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 dark:text-rose-300 font-bold">نشط</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400">{adminPaymentSettings.vodafone_cash_number || '01220821706'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(adminPaymentSettings.vodafone_cash_number || '01220821706');
                              setGlobalMessage({ type: 'success', text: isAr ? 'تم نسخ الرقم' : 'Copied' });
                            }}
                            className={`text-[10px] flex items-center gap-1 font-medium ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            <Copy className="w-3 h-3" />
                            <span>{isAr ? 'نسخ' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Preview: InstaPay Phone */}
                    {adminPaymentSettings.instapay_phone_enabled && (
                      <div className={`p-3 rounded-xl border space-y-1 ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <div className={`flex items-center justify-between text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span>{isAr ? 'إنستاباي (رقم الموبايل)' : 'InstaPay (Mobile)'}</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 font-bold">نشط</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-300">{adminPaymentSettings.instapay_phone_number || '01220821706'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(adminPaymentSettings.instapay_phone_number || '01220821706');
                              setGlobalMessage({ type: 'success', text: isAr ? 'تم نسخ الرقم' : 'Copied' });
                            }}
                            className={`text-[10px] flex items-center gap-1 font-medium ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            <Copy className="w-3 h-3" />
                            <span>{isAr ? 'نسخ' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Preview: InstaPay IPA */}
                    {adminPaymentSettings.instapay_ipa_enabled && (
                      <div className={`p-3 rounded-xl border space-y-1 ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <div className={`flex items-center justify-between text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span>{isAr ? 'عنوان إنستاباي (IPA)' : 'InstaPay IPA'}</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-600 dark:text-sky-300 font-bold">نشط</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-sky-600 dark:text-sky-300">{adminPaymentSettings.instapay_ipa_address || 'garmentos@instapay'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(adminPaymentSettings.instapay_ipa_address || 'garmentos@instapay');
                              setGlobalMessage({ type: 'success', text: isAr ? 'تم نسخ العنوان' : 'Copied' });
                            }}
                            className={`text-[10px] flex items-center gap-1 font-medium ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            <Copy className="w-3 h-3" />
                            <span>{isAr ? 'نسخ' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Preview: Bank Transfer */}
                    {adminPaymentSettings.bank_transfer_enabled && (
                      <div className={`p-3 rounded-xl border space-y-1 ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <div className={`flex items-center justify-between text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span>{adminPaymentSettings.bank_name || 'البنك الأهلي المصري'}</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 font-bold">نشط</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-300">{adminPaymentSettings.bank_account_number || '12345678901234'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(adminPaymentSettings.bank_account_number || '12345678901234');
                              setGlobalMessage({ type: 'success', text: isAr ? 'تم نسخ رقم الحساب' : 'Copied' });
                            }}
                            className={`text-[10px] flex items-center gap-1 font-medium ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            <Copy className="w-3 h-3" />
                            <span>{isAr ? 'نسخ' : 'Copy'}</span>
                          </button>
                        </div>
                        <div className={`text-[10px] pt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{adminPaymentSettings.bank_account_name || 'شركة GarmentOS'}</div>
                      </div>
                    )}

                    {/* Preview: WhatsApp Button */}
                    {adminPaymentSettings.whatsapp_enabled && (
                      <a
                        href={`https://wa.me/${adminPaymentSettings.whatsapp_number || '201220821706'}?text=${encodeURIComponent(adminPaymentSettings.whatsapp_message || '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors shadow-sm"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{isAr ? 'محادثة فورية مع إدارة المنصة (واتساب)' : 'Chat via WhatsApp'}</span>
                      </a>
                    )}
                  </div>
                </div>
              </CCol>
            </CRow>
          </div>
        )}
      </main>
    </div>

      {/* MODAL 1: TENANT DETAILS */}
      <CModal
        visible={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        size="lg"
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-500" />
            <span>{isAr ? 'بيانات وتفاصيل المصنع' : 'Factory Details & Info'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 text-xs space-y-5`}>
          {isDetailsLoading || !selectedTenantForDetails ? (
            <div className="py-12 text-center">
              <CSpinner color="primary" />
            </div>
          ) : (
            <>
              {/* Tenant Overview Card */}
              <div className={`p-4 rounded-xl border space-y-3 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className={`text-base font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{selectedTenantForDetails.tenant.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">{selectedTenantForDetails.tenant.id}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedTenantForDetails.tenant.status === 'active' ? (
                      <CBadge color="success" className="text-xs px-2.5 py-1">{isAr ? 'نشط (Active)' : 'Active'}</CBadge>
                    ) : selectedTenantForDetails.tenant.status === 'pending_payment' ? (
                      <CBadge color="warning" className="text-xs px-2.5 py-1 bg-amber-500/20 text-amber-500 border border-amber-500/30">
                        {isAr ? 'بانتظار السداد' : 'Pending Payment'}
                      </CBadge>
                    ) : selectedTenantForDetails.tenant.status === 'pending_review' ? (
                      <CBadge color="info" className="text-xs px-2.5 py-1 bg-sky-500/20 text-sky-500 border border-sky-500/30">
                        {isAr ? 'بانتظار التدقيق' : 'Pending Review'}
                      </CBadge>
                    ) : selectedTenantForDetails.tenant.status === 'trial' ? (
                      <CBadge color="warning" className="text-xs px-2.5 py-1">{isAr ? 'تجريبي (Trial)' : 'Trial'}</CBadge>
                    ) : (
                      <CBadge color="danger" className="text-xs px-2.5 py-1">{isAr ? 'معلق (Suspended)' : 'Suspended'}</CBadge>
                    )}
                  </div>
                </div>

                <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t text-[11px] ${isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'كود المصنع' : 'Tenant Code'}</span>
                    <span className={`font-mono font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{selectedTenantForDetails.tenant.code}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'الدومين الفرعي' : 'Subdomain'}</span>
                    <span className={`font-mono ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{selectedTenantForDetails.tenant.subdomain}.garmentos.cloud</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'الباقة الحالية' : 'Current Plan'}</span>
                    <span className={`capitalize font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{selectedTenantForDetails.tenant.plan_tier}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'تاريخ التسجيل' : 'Registered At'}</span>
                    <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{selectedTenantForDetails.tenant.created_at?.split('T')[0]}</span>
                  </div>
                </div>
              </div>

              {/* ERP Subscription Details */}
              {selectedTenantForDetails.erp_subscription && (
                <div className={`p-4 rounded-xl border space-y-2 ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex items-center justify-between">
                    <h4 className={`font-bold text-xs flex items-center gap-2 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      <CreditCard className="w-4 h-4 text-indigo-500" />
                      <span>{isAr ? 'تفاصيل اشتراك المنظومة (ERP Subscription)' : 'ERP Subscription Details'}</span>
                    </h4>
                    <span className="text-[11px] font-mono text-slate-500">
                      {selectedTenantForDetails.erp_subscription.plan_code}
                    </span>
                  </div>
                  <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t text-[11px] ${isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                    <div>
                      <span className="block text-[10px] text-slate-400">{isAr ? 'الحالة' : 'Status'}</span>
                      <span className={`font-bold capitalize ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{selectedTenantForDetails.erp_subscription.status}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">{isAr ? 'سداد مؤكد' : 'Is Paid'}</span>
                      <span className={`font-bold ${selectedTenantForDetails.erp_subscription.is_paid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                        {selectedTenantForDetails.erp_subscription.is_paid ? (isAr ? 'نعم (مسدد)' : 'Yes') : (isAr ? 'لا (غير مسدد)' : 'No')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">{isAr ? 'يبدأ في' : 'Starts At'}</span>
                      <span className={`font-mono ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{selectedTenantForDetails.erp_subscription.starts_at?.split('T')[0] || '-'}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">{isAr ? 'ينتهي في' : 'Ends At'}</span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{selectedTenantForDetails.erp_subscription.ends_at?.split('T')[0] || '-'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Resource Meters / Usage Report */}
              {selectedTenantForDetails.usage_report && (
                <div className="space-y-2">
                  <h4 className={`font-bold text-xs flex items-center gap-2 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    <Layers className="w-4 h-4 text-purple-500" />
                    <span>{isAr ? 'حصص الموارد والاستهلاك المسموح (12 SaaS Meters)' : 'Resource Meter Quotas & Usage'}</span>
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {Object.entries(selectedTenantForDetails.usage_report).map(([key, data]: [string, any]) => (
                      <div key={key} className={`p-2.5 rounded-lg border text-[11px] ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className={`flex items-center justify-between font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span className="truncate">{data.label || key}</span>
                          <span className={`font-mono font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {data.used} / {data.limit >= 999999 ? '∞' : data.limit}
                          </span>
                        </div>
                        <div className={`w-full h-1.5 rounded-full mt-2 overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                          <div
                            className={`h-full rounded-full transition-all ${
                              data.percentage >= 100 ? 'bg-rose-500' : data.percentage >= 80 ? 'bg-amber-400' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(data.percentage || 0, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Payment Requests History */}
              {selectedTenantForDetails.payment_requests && selectedTenantForDetails.payment_requests.length > 0 && (
                <div className="space-y-2">
                  <h4 className={`font-bold text-xs flex items-center gap-2 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    <DollarSign className="w-4 h-4 text-emerald-500" />
                    <span>{isAr ? 'سجل طلبات وإيصالات السداد (InstaPay / تحويلات)' : 'Payment Requests & Receipts History'}</span>
                  </h4>
                  <div className={`rounded-xl border overflow-hidden ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <CTable responsive className={`text-xs mb-0 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                      <CTableHead className={`${isDark ? 'bg-slate-900 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>
                        <CTableRow>
                          <CTableHeaderCell>{isAr ? 'التاريخ' : 'Date'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'المرجع وطريقة التحويل' : 'Reference & Method'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'المبلغ' : 'Amount'}</CTableHeaderCell>
                          <CTableHeaderCell>{isAr ? 'الحالة' : 'Status'}</CTableHeaderCell>
                          <CTableHeaderCell className="text-center">{isAr ? 'الإيصال' : 'Receipt'}</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                        {selectedTenantForDetails.payment_requests.map((pr: any) => (
                          <CTableRow key={pr.id}>
                            <CTableDataCell className="font-mono text-[11px]">
                              {pr.created_at ? pr.created_at.split('T')[0] : '-'}
                            </CTableDataCell>
                            <CTableDataCell>
                              <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{pr.transfer_reference}</div>
                              <div className="text-[10px] text-slate-500 capitalize">{pr.payment_method}</div>
                            </CTableDataCell>
                            <CTableDataCell className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {Number(pr.submitted_amount).toLocaleString()} {pr.currency || 'EGP'}
                            </CTableDataCell>
                            <CTableDataCell>
                              <CBadge
                                color={pr.status === 'approved' ? 'success' : pr.status === 'rejected' ? 'danger' : 'warning'}
                                className="text-[10px]"
                              >
                                {pr.status === 'approved' ? (isAr ? 'معتمد' : 'Approved') : pr.status === 'rejected' ? (isAr ? 'مرفوض' : 'Rejected') : (isAr ? 'قيد التدقيق' : 'Pending')}
                              </CBadge>
                            </CTableDataCell>
                            <CTableDataCell className="text-center">
                              <CButton
                                color="secondary"
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenReceipt(pr.id)}
                                className={`text-[10px] py-0.5 px-2 rounded-lg ${isDark ? 'text-slate-300 border-slate-700 hover:bg-slate-800' : 'text-slate-700 border-slate-300 hover:bg-slate-100'}`}
                              >
                                <Eye className="w-3 h-3 inline-block mr-1 rtl:ml-1" />
                                <span>{isAr ? 'عرض' : 'View'}</span>
                              </CButton>
                            </CTableDataCell>
                          </CTableRow>
                        ))}
                      </CTableBody>
                    </CTable>
                  </div>
                </div>
              )}

              {/* Users list */}
              <div>
                <h4 className={`font-bold text-xs mb-2 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'المستخدمين المسجلين في المصنع' : 'Registered Users in Factory'}</h4>
                <div className={`rounded-xl border overflow-hidden ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <CTable responsive className={`text-xs mb-0 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                    <CTableHead className={`${isDark ? 'bg-slate-900 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>
                      <CTableRow>
                        <CTableHeaderCell>{isAr ? 'الاسم' : 'Name'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'البريد الإلكتروني' : 'Email'}</CTableHeaderCell>
                        <CTableHeaderCell>{isAr ? 'الدور والصلاحية' : 'Role & Permissions'}</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                      {(selectedTenantForDetails.tenant.users || []).map((u: any) => (
                        <CTableRow key={u.id}>
                          <CTableDataCell className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{u.name}</CTableDataCell>
                          <CTableDataCell className="font-mono text-slate-500">{u.email}</CTableDataCell>
                          <CTableDataCell>
                            <CBadge color="primary" className="text-[10px]">{u.role}</CBadge>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                </div>
              </div>
            </>
          )}
        </CModalBody>
        <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
          <CButton color="secondary" size="sm" onClick={() => setIsDetailsModalOpen(false)}>
            {isAr ? 'إغلاق' : 'Close'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL 2: DIRECT / MANUAL SUBSCRIPTION ACTIVATION */}
      <CModal
        visible={isActivationModalOpen}
        onClose={() => setIsActivationModalOpen(false)}
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <Key className="w-4 h-4 text-emerald-500" />
            <span>{isAr ? 'تفعيل اشتراك يدوي / تعاقد مباشر (Direct Activation)' : 'Manual / Direct Subscription Activation'}</span>
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleActivateSubmit}>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 space-y-4 text-xs`}>
            <div className={`p-3.5 rounded-xl border text-[11px] leading-relaxed flex items-start gap-2.5 ${
              isDark ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}>
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold mb-0.5">
                  {isAr ? 'متى تستخدم هذا الإجراء؟' : 'When to use this action?'}
                </p>
                <p className="opacity-90">
                  {isAr
                    ? 'هذا التفعيل مخصص فقط للمدفوعات النقدية اليدوية (كاش) أو العقود الورقية المباشرة دون إيصال عبر المنصة. أما السداد الإلكتروني أو التحويلات التي يرفعها المصنع فتُعتمد فورياً بنقرة واحدة من "طابور السداد والاعتماد".'
                    : 'Use this only for direct cash or offline contracts. Online payment receipts from clients are verified and approved with 1-click in the Approval Queue.'}
                </p>
              </div>
            </div>

            {activationSuccess && (
              <CAlert color="success" className="text-xs">
                {activationSuccess}
              </CAlert>
            )}

            {activationError && (
              <CAlert color="danger" className="text-xs">
                {activationError}
              </CAlert>
            )}

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'المصنع المستهدف' : 'Target Factory'}</label>
              <div className={`p-2.5 rounded-lg border font-bold flex items-center justify-between ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}>
                <span>{selectedTenantForActivation?.name}</span>
                <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/40">{selectedTenantForActivation?.code}</span>
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'باقة التفعيل المطلوبة *' : 'Requested Plan Tier *'}</label>
              <CFormSelect
                value={activationPlanTier}
                onChange={(e) => setActivationPlanTier(e.target.value)}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              >
                <option value="starter">{isAr ? 'باقة الورش الصغيرة (Starter) — 3 مستخدمين' : 'Starter Workshop (Starter) — 3 Users'}</option>
                <option value="professional">{isAr ? 'باقة المصانع المتكاملة (Professional) — حتى 10 مستخدمين' : 'Integrated Factory (Professional) — Up to 10 Users'}</option>
                <option value="enterprise">{isAr ? 'باقة الشركات الكبرى (Enterprise) — مستخدمين وفروع غير محدودة' : 'Enterprise Scale — Unlimited Users & Branches'}</option>
              </CFormSelect>
            </div>

            <div className={`p-2.5 rounded-lg border text-[11px] flex items-center justify-between ${isDark ? 'bg-slate-900/80 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isAr ? 'كود التفويض الأمني للمشرف العام:' : 'Master Security Authorization:'}</span>
                <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'مُعتمد تلقائياً' : 'Pre-authorized'}</span>
              </span>
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40">Active</span>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'اسم المسؤول المعتمد للتفعيل *' : 'Authorized Officer Name *'}</label>
              <CFormInput
                type="text"
                required
                value={authorizedBy}
                onChange={(e) => setAuthorizedBy(e.target.value)}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'سبب ومسوغ التفعيل الإداري *' : 'Activation Justification & Reason *'}</label>
              <CFormTextarea
                rows={2}
                required
                value={activationReason}
                onChange={(e) => setActivationReason(e.target.value)}
                placeholder={isAr ? 'سداد نقدي معتمد / تعاقد ورقي مباشر...' : 'Enter justification and approved payment reference...'}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton color="secondary" size="sm" onClick={() => setIsActivationModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              type="submit"
              color="primary"
              size="sm"
              disabled={isSubmittingActivation}
              className="text-white font-bold"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {isSubmittingActivation ? (isAr ? 'جارِ التحقق والتفعيل...' : 'Verifying & Activating...') : (isAr ? 'تأكيد تفعيل باقة المصنع فوراً' : 'Confirm Instant Activation')}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* MODAL 3: SUSPEND TENANT */}
      <CModal
        visible={isSuspendModalOpen}
        onClose={() => setIsSuspendModalOpen(false)}
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2 text-rose-500">
            <XCircle className="w-4 h-4" />
            <span>{isAr ? 'تعليق حساب المصنع' : 'Suspend Factory Account'}</span>
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSuspendSubmit}>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-200' : 'bg-white text-slate-700'} p-6 space-y-4 text-xs`}>
            <p>
              {isAr ? (
                <>هل أنت متأكد من تعليق حساب المصنع <strong className={isDark ? "text-slate-100" : "text-slate-900"}>"{selectedTenantForSuspend?.name}"</strong>؟ سيتم منع مستخدمي المصنع من الوصول لحين إعادة التفعيل.</>
              ) : (
                <>Are you sure you want to suspend factory account <strong className={isDark ? "text-slate-100" : "text-slate-900"}>"{selectedTenantForSuspend?.name}"</strong>? All tenant users will be blocked until reactivated.</>
              )}
            </p>

            {suspendError && (
              <CAlert color="danger" className="text-xs">
                {suspendError}
              </CAlert>
            )}

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? 'سبب التعليق وتوثيق القرار *' : 'Suspension Reason & Documentation *'}</label>
              <CFormTextarea
                rows={3}
                required
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder={isAr ? 'اذكر سبب التعليق بوضوح...' : 'State suspension reason clearly...'}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton color="secondary" size="sm" onClick={() => setIsSuspendModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton type="submit" color="danger" size="sm" disabled={isSubmittingSuspend} className="text-white font-bold">
              {isSubmittingSuspend ? (isAr ? 'جارِ التعليق...' : 'Suspending...') : (isAr ? 'تأكيد تعليق الحساب' : 'Confirm Account Suspension')}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* MODAL 4: EDIT PLATFORM SUBDOMAIN */}
      <CModal
        visible={isSubdomainModalOpen}
        onClose={() => setIsSubdomainModalOpen(false)}
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-500" />
            <span>{isAr ? 'تعديل وتعيين النطاق الفرعي للمنصة' : 'Edit Platform Subdomain'}</span>
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubdomainSubmit}>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 space-y-4 text-xs`}>
            <div className={`p-3 rounded-xl border text-[11px] leading-relaxed ${isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
              {isAr
                ? 'النطاق الفرعي هو المعرّف الحصري لمصنع المستأجر ومتجره السحابي (مثل: brand.garmentos.cloud). يُسمح فقط بالحروف الإنجليزية الصغيرة والأرقام والشرطة (-) بطول 3 إلى 63 حرفاً.'
                : 'Subdomains serve as the unique platform routing identifier (e.g. brand.garmentos.cloud). Allowed characters: a-z, 0-9, hyphens (3-63 chars).'}
            </div>

            {subdomainError && (
              <CAlert color="danger" className="text-xs">
                {subdomainError}
              </CAlert>
            )}

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {isAr ? 'المصنع المستهدف' : 'Target Tenant'}
              </label>
              <div className={`p-2.5 rounded-lg border font-bold ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}>
                {selectedTenantForSubdomain?.name} ({selectedTenantForSubdomain?.code})
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {isAr ? 'النطاق الفرعي الجديد *' : 'Subdomain Slug *'}
              </label>
              <div className="flex items-center gap-2">
                <CFormInput
                  type="text"
                  required
                  value={subdomainInput}
                  onChange={(e) => setSubdomainInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="e.g. modern-textile"
                  className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
                <span className="text-slate-400 font-mono text-xs shrink-0">.{baseDomain}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono">
                {isAr ? 'العنوان المتوقع: ' : 'Target URL: '}
                <span className="text-sky-600 dark:text-sky-400">{subdomainInput || '...'}.{baseDomain}</span>
              </div>
            </div>
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton color="secondary" size="sm" onClick={() => setIsSubdomainModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              type="submit"
              color="primary"
              size="sm"
              disabled={isSubmittingSubdomain || !subdomainInput.trim()}
              className="text-white font-bold"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {isSubmittingSubdomain ? (isAr ? 'جارِ التعيين...' : 'Saving...') : (isAr ? 'حفظ وتعيين النطاق' : 'Save Subdomain')}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* MODAL 5: CUSTOM DOMAIN & DNS CONFIGURATION */}
      <CModal
        visible={isCustomDomainModalOpen}
        onClose={() => setIsCustomDomainModalOpen(false)}
        alignment="center"
        size="lg"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>{isAr ? 'إعداد وتوثيق النطاق المخصص (Custom Domain)' : 'Custom Domain & DNS Verification'}</span>
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleCustomDomainSubmit}>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 space-y-4 text-xs`}>
            <div className={`p-3.5 rounded-xl border text-[11px] space-y-2 ${isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <div className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                {isAr ? 'متطلبات توثيق ملكية النطاق وربطه بالمتجر (DNS Requirements):' : 'DNS Requirements for Custom Domain:'}
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px]">
                <li>
                  {isAr
                    ? 'إضافة سجل CNAME في لوحة تحكم النطاق يوجه إلى: '
                    : 'Add a CNAME record pointing to: '}
                  <code className="text-amber-500 font-mono font-bold">cname.{baseDomain}</code>
                </li>
                <li>
                  {isAr
                    ? 'إضافة سجل TXT للتحقق الأمني من ملكية النطاق بالقيمة الموضحة أدناه.'
                    : 'Add a TXT verification record with the token displayed below.'}
                </li>
              </ol>
            </div>

            {customDomainError && (
              <CAlert color="danger" className="text-xs">
                {customDomainError}
              </CAlert>
            )}

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {isAr ? 'المصنع المستهدف' : 'Target Tenant'}
              </label>
              <div className={`p-2.5 rounded-lg border font-bold ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}>
                {selectedTenantForCustomDomain?.name} ({selectedTenantForCustomDomain?.code})
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {isAr ? 'اسم النطاق المخصص (Fully Qualified Domain Name) *' : 'Custom FQDN Domain Name *'}
              </label>
              <CFormInput
                type="text"
                value={customDomainInput}
                onChange={(e) => setCustomDomainInput(e.target.value.toLowerCase().trim())}
                placeholder="e.g. store.brandname.com"
                className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
              <div className="text-[11px] text-slate-500 mt-1">
                {isAr ? 'أدخل النطاق بدون http:// أو https://' : 'Do not include http:// or https:// prefix'}
              </div>
            </div>

            {selectedTenantForCustomDomain?.custom_domain_token && (
              <div className={`p-3 rounded-xl border space-y-1.5 ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {isAr ? 'رمز التوثيق الأمني (DNS TXT Record):' : 'DNS TXT Verification Token:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
                  <div className={`p-2 rounded border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <span className="text-slate-500 block">Host / Name:</span>
                    <span className={`font-mono select-all ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{isAr ? '@ أو' : '@ or'} {customDomainInput || 'domain'}</span>
                  </div>
                  <div className={`p-2 rounded border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <span className="text-slate-500 block">TXT Value:</span>
                    <span className="font-mono text-amber-500 select-all font-bold">
                      garmentos-verification={selectedTenantForCustomDomain.custom_domain_token}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton color="secondary" size="sm" onClick={() => setIsCustomDomainModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              type="submit"
              color="primary"
              size="sm"
              disabled={isSubmittingCustomDomain}
              className="text-white font-bold"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {isSubmittingCustomDomain ? (isAr ? 'جارِ الحفظ...' : 'Saving...') : (isAr ? 'حفظ وتحديث النطاق' : 'Save Domain')}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* MODAL: EMERGENCY QUOTA OVERRIDE */}
      <CModal
        visible={isOverrideModalOpen}
        onClose={() => setIsOverrideModalOpen(false)}
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold">
            {isAr ? `منح استثناء حصة تشغيلية: ${overrideTenant?.name || ''}` : `Grant Emergency Quota Override: ${overrideTenant?.name || ''}`}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGrantOverride}>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 space-y-4 text-xs`}>
            <div>
              <label className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'العداد المستثنى' : 'Target Meter'}</label>
              <CFormSelect
                value={overrideMeterKey}
                onChange={(e) => setOverrideMeterKey(e.target.value)}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              >
                <option value="cutting_lays">{isAr ? 'فرشات صالة القص (cutting_lays)' : 'Cutting Lays'}</option>
                <option value="active_users">{isAr ? 'المستخدمين النشطين (active_users)' : 'Active Users'}</option>
                <option value="active_employees">{isAr ? 'العمال والموظفين (active_employees)' : 'Active Employees'}</option>
                <option value="production_orders">{isAr ? 'أوامر التشغيل (production_orders)' : 'Production Orders'}</option>
                <option value="purchase_orders">{isAr ? 'أوامر الشراء (purchase_orders)' : 'Purchase Orders'}</option>
                <option value="subcontract_jobs">{isAr ? 'عقود التشغيل للغير (subcontract_jobs)' : 'Subcontract Jobs'}</option>
              </CFormSelect>
            </div>

            <div>
              <label className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'السعة الاستثنائية المؤقتة' : 'Temporary Quota Limit'}</label>
              <CFormInput
                type="number"
                min="1"
                value={overrideLimit}
                onChange={(e) => setOverrideLimit(Number(e.target.value))}
                className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>

            <div>
              <label className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'مدة سريان الاستثناء (أيام)' : 'Duration (Days)'}</label>
              <CFormInput
                type="number"
                min="1"
                max="30"
                value={overrideDays}
                onChange={(e) => setOverrideDays(Number(e.target.value))}
                className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>

            <div>
              <label className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{isAr ? 'سبب الاستثناء وتوثيق الاعتماد' : 'Reason / Justification'}</label>
              <CFormTextarea
                rows={3}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                placeholder={isAr ? 'اكتب سبب الاستثناء لتسجيله في دفاتر التدقيق...' : 'Reason for audit trail...'}
                required
              />
            </div>
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton
              color="secondary"
              variant="ghost"
              size="sm"
              onClick={() => setIsOverrideModalOpen(false)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              color="primary"
              size="sm"
              type="submit"
              disabled={isSubmittingOverride}
            >
              {isSubmittingOverride ? (isAr ? 'جارِ الاعتماد...' : 'Granting...') : (isAr ? 'اعتماد الاستثناء' : 'Grant Override')}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
      {/* Logout Confirmation Modal */}
      <CModal
        visible={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        alignment="center"
        size="sm"
        backdrop="static"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader closeButton className={isDark ? "bg-slate-900 border-b border-slate-800" : "bg-slate-50 border-b border-slate-200"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2 text-rose-500">
            <LogOut className="w-4 h-4" />
            <span>{isAr ? 'تأكيد تسجيل خروج المنظومة' : 'Confirm Admin Logout'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`text-xs py-3 ${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'}`}>
          {isAr
            ? 'هل أنت متأكد من تسجيل الخروج من لوحة تحكم المنظومة المركزية؟ سيتم إنهاء جلسة الإدارة وتأمين البيئة.'
            : 'Are you sure you want to sign out of the Platform Administration? Your administrative session will be terminated.'}
        </CModalBody>
        <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
          <CButton
            color="secondary"
            variant="ghost"
            size="sm"
            onClick={() => setIsLogoutModalOpen(false)}
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </CButton>
          <CButton
            color="danger"
            size="sm"
            onClick={() => {
              setIsLogoutModalOpen(false);
              onLogout();
            }}
          >
            {isAr ? 'تأكيد الخروج' : 'Sign Out'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* STAGE C.4 MODAL: RECEIPT PREVIEW */}
      <CModal
        visible={isReceiptModalOpen}
        onClose={() => {
          setIsReceiptModalOpen(false);
          setSelectedReceiptUrl(null);
        }}
        size="lg"
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2 text-indigo-500">
            <Eye className="w-4 h-4" />
            <span>{isAr ? 'معاينة إيصال السداد المحمي' : 'Encrypted Payment Receipt Preview'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`p-4 text-center ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
          {selectedReceiptUrl ? (
            <div className="space-y-3">
              <img
                src={selectedReceiptUrl}
                alt="Receipt"
                className={`max-h-[500px] mx-auto rounded-xl shadow-lg border object-contain ${isDark ? 'border-slate-800' : 'border-slate-200'}`}
              />
              <div className="text-[11px] text-slate-400">
                {isAr ? 'تم جلب هذا الملف عبر جلسة مشرف المنصة المصادقة.' : 'Secure authenticated stream from storage.'}
              </div>
            </div>
          ) : (
            <div className="py-12 text-slate-400 text-xs">
              {isAr ? 'جارِ تحميل الملف...' : 'Loading receipt...'}
            </div>
          )}
        </CModalBody>
        <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
          <CButton
            color="secondary"
            variant="ghost"
            size="sm"
            onClick={() => {
              setIsReceiptModalOpen(false);
              setSelectedReceiptUrl(null);
            }}
          >
            {isAr ? 'إغلاق' : 'Close'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* STAGE C.4 MODAL: APPROVE CONFIRMATION */}
      <CModal
        visible={isApproveModalOpen}
        onClose={() => setIsApproveModalOpen(false)}
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2 text-emerald-500">
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'تأكيد اعتماد السداد والتفعيل الذري' : 'Confirm Payment Approval'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} text-xs p-6 space-y-4`}>
          {selectedRequestForApprove && (
            <div className={`p-3.5 rounded-xl border space-y-1.5 font-mono text-[11px] ${isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <div><span className="text-slate-400">{isAr ? 'المستأجر:' : 'Tenant:'}</span> <strong className={isDark ? "text-white" : "text-slate-900"}>{selectedRequestForApprove.tenant?.name}</strong></div>
              <div><span className="text-slate-400">{isAr ? 'الباقة:' : 'Plan:'}</span> <strong className="text-amber-500">{selectedRequestForApprove.plan_name}</strong></div>
              <div><span className="text-slate-400">{isAr ? 'المبلغ المحول:' : 'Amount:'}</span> <strong className="text-emerald-500 font-bold">{selectedRequestForApprove.submitted_amount} {selectedRequestForApprove.currency}</strong></div>
              <div><span className="text-slate-400">{isAr ? 'مرجع التحويل:' : 'Reference:'}</span> <strong className="text-indigo-500 font-bold">{selectedRequestForApprove.transfer_reference}</strong></div>
              {(() => {
                const cPhone = selectedRequestForApprove.audit_metadata?.user_phone
                  || selectedRequestForApprove.user?.phone
                  || selectedRequestForApprove.tenant?.phone;
                if (!cPhone) return null;
                return (
                  <div className="pt-1 border-t border-slate-700/60 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-sans font-bold">
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? `هاتف العميل للتواصل والإشعار: ${cPhone}` : `Client Phone: ${cPhone}`}</span>
                  </div>
                );
              })()}
            </div>
          )}
          <p className="leading-relaxed">
            {isAr
              ? 'هل أنت متأكد من مطابقة إيصال التحويل مع حساب المنصة؟ سيؤدي الاعتماد إلى تفعيل الحصة أو باقة الـ ERP فورياً مع توثيق سجل تدقيق مالي، وإصدار فاتورة رسمية، وإتاحة زر فوري لإرسال إشعار التفعيل للعميل عبر واتساب.'
              : 'Confirm receipt verification? Approval will atomically activate quota/plan, log an immutable audit event, issue an official invoice, and provide an instant WhatsApp notification button.'}
          </p>
        </CModalBody>
        <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
          <CButton
            color="secondary"
            variant="ghost"
            size="sm"
            onClick={() => setIsApproveModalOpen(false)}
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </CButton>
          <CButton
            color="success"
            size="sm"
            disabled={isSubmittingApprove}
            onClick={handleApproveSubmit}
            className="text-white font-bold"
          >
            {isSubmittingApprove ? (isAr ? 'جارِ الاعتماد...' : 'Approving...') : (isAr ? 'تأكيد الاعتماد والتفعيل' : 'Confirm & Activate')}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* STAGE C.4 MODAL: REJECT PAYMENT REQUEST */}
      <CModal
        visible={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <form onSubmit={handleRejectSubmit}>
          <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
            <CModalTitle className="text-sm font-bold flex items-center gap-2 text-rose-500">
              <XCircle className="w-4 h-4" />
              <span>{isAr ? 'رفض طلب السداد مع تدوين السبب' : 'Reject Payment Request'}</span>
            </CModalTitle>
          </CModalHeader>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} text-xs p-6 space-y-4`}>
            {selectedRequestForReject && (
              <div className={`p-3.5 rounded-xl border space-y-1 font-mono text-[11px] ${isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <div><span className="text-slate-400">{isAr ? 'المستأجر:' : 'Tenant:'}</span> <strong className={isDark ? "text-white" : "text-slate-900"}>{selectedRequestForReject.tenant?.name}</strong></div>
                <div><span className="text-slate-400">{isAr ? 'المرجع:' : 'Reference:'}</span> <strong className="text-rose-500">{selectedRequestForReject.transfer_reference}</strong></div>
              </div>
            )}

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {isAr ? 'سبب الرفض الإلزامي (سيظهر للمستأجر في الإشعار) *' : 'Rejection Reason *'}
              </label>
              <CFormTextarea
                required
                rows={3}
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                placeholder={isAr ? 'مثال: رقم الحوالة غير مطابق لكشوفات البنك / صورة الإيصال غير واضحة...' : 'e.g. Reference mismatch with bank ledger...'}
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton
              color="secondary"
              variant="ghost"
              size="sm"
              onClick={() => setIsRejectModalOpen(false)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              type="submit"
              color="danger"
              size="sm"
              disabled={isSubmittingReject || !rejectionReasonInput.trim()}
              className="text-white font-bold"
            >
              {isSubmittingReject ? (isAr ? 'جارِ الرفض...' : 'Rejecting...') : (isAr ? 'تأكيد الرفض' : 'Confirm Rejection')}
            </CButton>
          </CModalFooter>
        </form>
      </CModal>

      {/* P2 MODAL: CREATE SAAS PACKAGE (ERP + WASLAT WORSH) */}
      <CModal
        visible={isCreatePkgModalOpen}
        onClose={() => setIsCreatePkgModalOpen(false)}
        size="lg"
        alignment="center"
        className={isDark ? "cui-card-dark" : ""}
      >
        <form onSubmit={handleCreatePackageSubmit}>
          <CModalHeader className={isDark ? "bg-slate-900 border-b border-slate-800 text-slate-100" : "bg-slate-50 border-b border-slate-200 text-slate-900"}>
            <CModalTitle className="text-sm font-bold flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'إنشاء باقة اشتراك جديدة (SaaS Package)' : 'Create New SaaS Package'}</span>
            </CModalTitle>
          </CModalHeader>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 text-xs space-y-4 max-h-[75vh] overflow-y-auto`}>
            {/* Product Category Selector */}
            <div>
              <label className={`block font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'فئة المنتج التجاري *' : 'Product Category *'}</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPkgProductCategory('erp')}
                  className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                    pkgProductCategory === 'erp'
                      ? 'bg-indigo-600/15 border-indigo-500 text-indigo-700 dark:text-white shadow-sm'
                      : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                    <span>{isAr ? 'مصانع وورش GarmentOS ERP' : 'GarmentOS ERP Factory'}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">{isAr ? 'نظام تشغيل المصانع: إنتاج، مخازن، مقصدار، حسابات' : 'Full factory manufacturing, cut plan, inventory, POS'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPkgProductCategory('waslat_worsh')}
                  className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                    pkgProductCategory === 'waslat_worsh'
                      ? 'bg-amber-600/15 border-amber-500 text-amber-700 dark:text-white shadow-sm'
                      : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>{isAr ? 'سوق وصلة ورش (طالب تشغيل مستقل)' : 'Waslat Worsh Requester'}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">{isAr ? 'باقات طلبات قص فقط للمكاتب والبراندات بدون ERP' : 'Cutting RFQ quota only without ERP factory shell'}</div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'كود الباقة الفريد *' : 'Package Code *'}</label>
                <CFormInput
                  size="sm"
                  placeholder={pkgProductCategory === 'erp' ? 'e.g. erp_growth_plan' : 'e.g. ww_scale_50'}
                  value={pkgCode}
                  onChange={(e) => setPkgCode(e.target.value)}
                  required
                  className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'السعر الشهري (ج.م) *' : 'Monthly Price (EGP) *'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  min="0"
                  step="0.01"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(Number(e.target.value))}
                  required
                  className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'السعر السنوي (ج.م)' : 'Annual Price (EGP)'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  min="0"
                  step="0.01"
                  value={pkgAnnualPrice}
                  onChange={(e) => setPkgAnnualPrice(Number(e.target.value))}
                  placeholder="3000"
                  className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'فترة الصلاحية (بالأيام) *' : 'Validity (Days) *'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  min="1"
                  value={pkgValidityDays}
                  onChange={(e) => setPkgValidityDays(Number(e.target.value))}
                  required
                  className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'اسم الباقة بالعربية *' : 'Name (Arabic) *'}</label>
                <CFormInput
                  size="sm"
                  placeholder="باقة النمو المتقدمة..."
                  value={pkgNameAr}
                  onChange={(e) => setPkgNameAr(e.target.value)}
                  required
                  className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'اسم الباقة بالإنجليزية *' : 'Name (English) *'}</label>
                <CFormInput
                  size="sm"
                  placeholder="Growth Advanced Plan..."
                  value={pkgNameEn}
                  onChange={(e) => setPkgNameEn(e.target.value)}
                  required
                  className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              {pkgProductCategory === 'waslat_worsh' && (
                <div>
                  <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'حصة طلبات القص المسموحة *' : 'Allowed RFQs Quota *'}</label>
                  <CFormInput
                    size="sm"
                    type="number"
                    min="1"
                    value={pkgQuota}
                    onChange={(e) => setPkgQuota(Number(e.target.value))}
                    required
                    className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                  />
                </div>
              )}

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'ترتيب الظهور' : 'Sort Order'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  value={pkgSortOrder}
                  onChange={(e) => setPkgSortOrder(Number(e.target.value))}
                  className={`text-xs font-mono rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>
            </div>

            {/* Public & Popular Toggles */}
            <div className={`flex items-center gap-6 p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={pkgIsPublic}
                  onChange={(e) => setPkgIsPublic(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>{isAr ? 'عرض الباقة على الموقع العام' : 'Show on Public Website'}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={pkgIsPopular}
                  onChange={(e) => setPkgIsPopular(e.target.checked)}
                  className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                />
                <span>{isAr ? 'تمييز كباقة مفضلة (Most Popular)' : 'Mark as Popular'}</span>
              </label>
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'الوصف بالعربية' : 'Description (Arabic)'}</label>
              <CFormTextarea
                rows={2}
                value={pkgDescAr}
                onChange={(e) => setPkgDescAr(e.target.value)}
                placeholder="وصف مميزات الباقة والشرائح المستهدفة..."
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{isAr ? 'الوصف بالإنجليزية' : 'Description (English)'}</label>
              <CFormTextarea
                rows={2}
                value={pkgDescEn}
                onChange={(e) => setPkgDescEn(e.target.value)}
                placeholder="Package features and target users..."
                className={`text-xs rounded-xl ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
              />
            </div>

            {/* Assigned Features Checklist */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className={`font-bold ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                  {isAr ? 'الميزات والوحدات المضمنة في الباقة' : 'Assigned Package Features'}
                </label>
                <span className="text-[11px] text-slate-400">
                  {pkgFeatures.length} {isAr ? 'ميزة مختارة' : 'selected'}
                </span>
              </div>
              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                {saasFeatures
                  .filter((f) => f.product_category === pkgProductCategory || f.product_category === 'all' || !f.product_category)
                  .map((feat) => {
                    const isChecked = pkgFeatures.includes(feat.feature_key);
                    return (
                      <label
                        key={feat.id || feat.feature_key}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs transition-colors ${
                          isChecked
                            ? (isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900 shadow-sm border border-slate-200')
                            : (isDark ? 'text-slate-400 hover:bg-slate-800/40' : 'text-slate-600 hover:bg-slate-100')
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPkgFeatures([...pkgFeatures, feat.feature_key]);
                            } else {
                              setPkgFeatures(pkgFeatures.filter((k) => k !== feat.feature_key));
                            }
                          }}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="truncate">{isAr ? feat.name_ar : feat.name_en}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({feat.feature_key})</span>
                      </label>
                    );
                  })}
                {saasFeatures.length === 0 && (
                  <div className="col-span-2 py-4 text-center text-slate-400">
                    {isAr ? 'لا توجد ميزات معرفة في الدليل حالياً.' : 'No features loaded in catalog.'}
                  </div>
                )}
              </div>
            </div>
          </CModalBody>
          <CModalFooter className={isDark ? "bg-slate-900 border-t border-slate-800" : "bg-slate-50 border-t border-slate-200"}>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={() => setIsCreatePkgModalOpen(false)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              type="submit"
              color="primary"
              size="sm"
              disabled={isSubmittingPkg || !pkgCode || !pkgNameAr}
              style={{ backgroundColor: 'var(--brand-primary)', borderColor: 'var(--brand-primary)' }}
            >
              {isSubmittingPkg ? (isAr ? 'جارِ الحفظ...' : 'Saving...') : (isAr ? 'حفظ وإنشاء الباقة' : 'Create Package')}
            </CButton>
          </CModalFooter>
        </form>
      </CModal>

      {/* P2 MODAL: EDIT SAAS PACKAGE */}
      <CModal
        visible={isEditPkgModalOpen}
        onClose={() => setIsEditPkgModalOpen(false)}
        size="lg"
        alignment="center"
        className={isDark ? 'cui-card-dark' : 'bg-white text-slate-900 border-slate-200'}
      >
        <form onSubmit={handleUpdatePackageSubmit}>
          <CModalHeader className={`${isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border-b`}>
            <CModalTitle className="text-sm font-bold flex items-center gap-2">
              <Edit className="w-4 h-4 text-primary" />
              <span>{isAr ? `تعديل باقة: ${selectedPkgForEdit?.code || ''}` : `Edit Package: ${selectedPkgForEdit?.code || ''}`}</span>
            </CModalTitle>
          </CModalHeader>
          <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 text-xs space-y-4 max-h-[75vh] overflow-y-auto`}>
            {/* Category Indicator */}
            <div className={`flex items-center justify-between p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center gap-2">
                <span className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-semibold`}>{isAr ? 'فئة المنتج:' : 'Category:'}</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  pkgProductCategory === 'erp'
                    ? (isDark ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-indigo-100 text-indigo-800 border border-indigo-200')
                    : (isDark ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-amber-100 text-amber-800 border border-amber-200')
                }`}>
                  {pkgProductCategory === 'erp' ? 'GarmentOS ERP Factory' : 'Waslat Worsh Requester'}
                </span>
              </div>
              <div className={`font-mono text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Code: {pkgCode}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'السعر الشهري (ج.م) *' : 'Monthly Price (EGP) *'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  min="0"
                  step="0.01"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(Number(e.target.value))}
                  required
                  className={`font-mono text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'السعر السنوي (ج.م)' : 'Annual Price (EGP)'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  min="0"
                  step="0.01"
                  value={pkgAnnualPrice}
                  onChange={(e) => setPkgAnnualPrice(Number(e.target.value))}
                  className={`font-mono text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'اسم الباقة بالعربية *' : 'Name (Arabic) *'}</label>
                <CFormInput
                  size="sm"
                  value={pkgNameAr}
                  onChange={(e) => setPkgNameAr(e.target.value)}
                  required
                  className={`text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'اسم الباقة بالإنجليزية *' : 'Name (English) *'}</label>
                <CFormInput
                  size="sm"
                  value={pkgNameEn}
                  onChange={(e) => setPkgNameEn(e.target.value)}
                  required
                  className={`text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              {pkgProductCategory === 'waslat_worsh' && (
                <div>
                  <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'حصة طلبات القص المسموحة *' : 'Allowed RFQs Quota *'}</label>
                  <CFormInput
                    size="sm"
                    type="number"
                    min="1"
                    value={pkgQuota}
                    onChange={(e) => setPkgQuota(Number(e.target.value))}
                    required
                    className={`font-mono text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
              )}

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'فترة الصلاحية (بالأيام) *' : 'Validity (Days) *'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  min="1"
                  value={pkgValidityDays}
                  onChange={(e) => setPkgValidityDays(Number(e.target.value))}
                  required
                  className={`font-mono text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'ترتيب الظهور' : 'Sort Order'}</label>
                <CFormInput
                  size="sm"
                  type="number"
                  value={pkgSortOrder}
                  onChange={(e) => setPkgSortOrder(Number(e.target.value))}
                  className={`font-mono text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>
            </div>

            {/* Public & Popular Toggles */}
            <div className={`flex items-center gap-6 p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <label className={`flex items-center gap-2 cursor-pointer text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                <input
                  type="checkbox"
                  checked={pkgIsPublic}
                  onChange={(e) => setPkgIsPublic(e.target.checked)}
                  className="rounded border-slate-700 text-rose-600 focus:ring-rose-500 bg-slate-900"
                />
                <span>{isAr ? 'عرض الباقة على الموقع العام' : 'Show on Public Website'}</span>
              </label>

              <label className={`flex items-center gap-2 cursor-pointer text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                <input
                  type="checkbox"
                  checked={pkgIsPopular}
                  onChange={(e) => setPkgIsPopular(e.target.checked)}
                  className="rounded border-slate-700 text-amber-500 focus:ring-amber-500 bg-slate-900"
                />
                <span>{isAr ? 'تمييز كباقة مفضلة (Most Popular)' : 'Mark as Popular'}</span>
              </label>
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'الوصف بالعربية' : 'Description (Arabic)'}</label>
              <CFormTextarea
                rows={2}
                value={pkgDescAr}
                onChange={(e) => setPkgDescAr(e.target.value)}
                className={`text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
              />
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{isAr ? 'الوصف بالإنجليزية' : 'Description (English)'}</label>
              <CFormTextarea
                rows={2}
                value={pkgDescEn}
                onChange={(e) => setPkgDescEn(e.target.value)}
                className={`text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
              />
            </div>

            {/* Assigned Features Checklist */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className={`font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {isAr ? 'الميزات والوحدات المضمنة في الباقة' : 'Assigned Package Features'}
                </label>
                <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {pkgFeatures.length} {isAr ? 'ميزة مختارة' : 'selected'}
                </span>
              </div>
              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                {saasFeatures
                  .filter((f) => f.product_category === pkgProductCategory || f.product_category === 'all' || !f.product_category)
                  .map((feat) => {
                    const isChecked = pkgFeatures.includes(feat.feature_key);
                    return (
                      <label
                        key={feat.id || feat.feature_key}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs transition-colors ${
                          isChecked
                            ? (isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900 shadow-sm border border-slate-200')
                            : (isDark ? 'text-slate-400 hover:bg-slate-800/40' : 'text-slate-600 hover:bg-slate-100')
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPkgFeatures([...pkgFeatures, feat.feature_key]);
                            } else {
                              setPkgFeatures(pkgFeatures.filter((k) => k !== feat.feature_key));
                            }
                          }}
                          className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-slate-900"
                        />
                        <span className="truncate">{isAr ? feat.name_ar : feat.name_en}</span>
                        <span className={`text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>({feat.feature_key})</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          </CModalBody>
          <CModalFooter className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'} border-t`}>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={() => setIsEditPkgModalOpen(false)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </CButton>
            <CButton
              type="submit"
              color="primary"
              size="sm"
              disabled={isSubmittingPkg}
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {isSubmittingPkg ? (isAr ? 'جارِ الحفظ...' : 'Saving...') : (isAr ? 'حفظ التعديلات' : 'Save Changes')}
            </CButton>
          </CModalFooter>
        </form>
      </CModal>

      {/* MODAL: PACKAGE SUBSCRIBERS */}
      <CModal
        visible={subscribersModalOpen}
        onClose={() => setSubscribersModalOpen(false)}
        size="xl"
        alignment="center"
        className={isDark ? 'cui-card-dark' : 'bg-white text-slate-900 border-slate-200'}
      >
        <CModalHeader className={`${isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border-b`}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-400" />
            <span>
              {isAr
                ? `المشتركون في الباقة: ${selectedPkgForSubscribers?.name_ar || selectedPkgForSubscribers?.code || ''}`
                : `Subscribers for: ${selectedPkgForSubscribers?.name_en || selectedPkgForSubscribers?.code || ''}`}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-normal ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600'}`}>
              {subscribersList.length} {isAr ? 'مشترك' : 'subscribers'}
            </span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-6 text-xs`}>
          {isSubscribersLoading ? (
            <div className="py-12 text-center">
              <CSpinner color="primary" />
              <div className={`text-xs mt-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{isAr ? 'جارِ جلب المشتركين...' : 'Loading subscribers...'}</div>
            </div>
          ) : subscribersList.length === 0 ? (
            <div className={`py-12 text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <Users className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
              <p className="font-semibold">{isAr ? 'لا يوجد مشتركون في هذه الباقة حتى الآن.' : 'No active subscribers found for this package.'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <CTable responsive align="middle" className={`mb-0 text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                <CTableHead className={`${isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'} border-b font-semibold`}>
                  <CTableRow>
                    <CTableHeaderCell>{isAr ? 'المستأجر / الشركة' : 'Tenant / Company'}</CTableHeaderCell>
                    <CTableHeaderCell>{isAr ? 'نوع الحساب' : 'Type'}</CTableHeaderCell>
                    <CTableHeaderCell>{isAr ? 'الحالة' : 'Status'}</CTableHeaderCell>
                    <CTableHeaderCell>{isAr ? 'الحصة المستهلكة' : 'Quota Used'}</CTableHeaderCell>
                    <CTableHeaderCell>{isAr ? 'تاريخ البداية' : 'Starts At'}</CTableHeaderCell>
                    <CTableHeaderCell>{isAr ? 'تاريخ الانتهاء' : 'Expires At'}</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {subscribersList.map((sub: any, idx: number) => (
                    <CTableRow key={sub.id || idx} className={`border-b ${isDark ? 'border-slate-800/60 hover:bg-slate-900/50' : 'border-slate-100 hover:bg-slate-50'}`}>
                      <CTableDataCell className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                        <div>{sub.tenant?.name || sub.tenant_name || sub.tenant_id}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{sub.tenant?.subdomain || sub.tenant_code || ''}</div>
                      </CTableDataCell>
                      <CTableDataCell>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sub.tenant?.tenant_type === 'marketplace_requester'
                            ? (isDark ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-amber-100 text-amber-800 border border-amber-200')
                            : (isDark ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-indigo-100 text-indigo-800 border border-indigo-200')
                        }`}>
                          {sub.tenant?.tenant_type === 'marketplace_requester' ? (isAr ? 'طالب تشغيل مستقل' : 'WW Requester') : (isAr ? 'مصنع ERP' : 'ERP Factory')}
                        </span>
                      </CTableDataCell>
                      <CTableDataCell>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sub.status === 'active'
                            ? (isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-200')
                            : (isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-700')
                        }`}>
                          {sub.status}
                        </span>
                      </CTableDataCell>
                      <CTableDataCell className="font-mono">
                        {sub.quota_used !== undefined ? `${sub.quota_used} / ${sub.quota_total || '∞'}` : '-'}
                      </CTableDataCell>
                      <CTableDataCell className={`font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {sub.starts_at ? new Date(sub.starts_at).toLocaleDateString() : (sub.created_at ? new Date(sub.created_at).toLocaleDateString() : '-')}
                      </CTableDataCell>
                      <CTableDataCell className={`font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {sub.expires_at ? new Date(sub.expires_at).toLocaleDateString() : (isAr ? 'غير محدد' : 'Unlimited')}
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                </CTableBody>
              </CTable>
            </div>
          )}
        </CModalBody>
        <CModalFooter className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'} border-t`}>
          <CButton
            color="secondary"
            size="sm"
            variant="outline"
            onClick={() => setSubscribersModalOpen(false)}
          >
            {isAr ? 'إغلاق' : 'Close'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL: PRINTABLE INVOICE MODAL */}
      <CModal
        visible={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setSelectedInvoiceForModal(null);
        }}
        size="lg"
        alignment="center"
        className={isDark ? 'cui-card-dark' : 'bg-white text-slate-900 border-slate-200'}
      >
        <CModalHeader className={`${isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border-b`}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <Receipt className="w-4 h-4 text-emerald-500" />
            <span>{isAr ? 'فاتورة اشتراك معتمدة - GarmentOS Cloud' : 'Official Subscription Invoice'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-slate-100 text-slate-700'} p-6 text-xs`}>
          {selectedInvoiceForModal && (
            <div id="printable-invoice" className="bg-white text-slate-900 p-8 rounded-xl shadow-lg space-y-6">
              {/* Invoice Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-6 gap-4">
                <div>
                  <div className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <span style={{ color: 'var(--brand-primary, #9e2a3b)' }}>GarmentOS</span>
                    <span className="text-slate-500 text-sm font-normal">Cloud ERP</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">منصة الحوسبة السحابية الذكية لمصانع وورش الملابس الجاهزة</div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">https://garmentos.cloud • support@garmentos.cloud</div>
                </div>
                <div className="text-left sm:text-right rtl:sm:text-left">
                  <div className="text-xl font-black text-slate-900 font-mono">
                    {selectedInvoiceForModal.invoice_number || `INV-${selectedInvoiceForModal.id?.substring(0, 8)}`}
                  </div>
                  <div className="inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {isAr ? '✓ مسدد ومعتمد رسمياً' : '✓ PAID & CONFIRMED'}
                  </div>
                </div>
              </div>

              {/* Billed To & Dates Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs pt-2">
                <div className="space-y-1">
                  <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">{isAr ? 'بيانات المشترك / المصنع' : 'Billed To'}</span>
                  <div className="font-black text-sm text-slate-900">{selectedInvoiceForModal.tenant?.name || selectedInvoiceForModal.tenant_name || '-'}</div>
                  <div className="text-slate-600 font-mono">
                    {selectedInvoiceForModal.tenant?.code ? `كود المصنع: ${selectedInvoiceForModal.tenant.code}` : ''}
                  </div>
                  <div className="text-slate-500 font-mono text-[11px]">
                    {selectedInvoiceForModal.tenant?.subdomain ? `${selectedInvoiceForModal.tenant.subdomain}.garmentos.cloud` : ''}
                  </div>
                </div>
                <div className="space-y-1 text-left sm:text-right rtl:sm:text-left">
                  <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">{isAr ? 'تفاصيل الفاتورة' : 'Invoice Dates'}</span>
                  <div className="text-slate-700">
                    <span className="text-slate-500">{isAr ? 'تاريخ السداد: ' : 'Paid At: '}</span>
                    <span className="font-mono font-bold">
                      {selectedInvoiceForModal.paid_at ? new Date(selectedInvoiceForModal.paid_at).toLocaleDateString() : (selectedInvoiceForModal.created_at ? new Date(selectedInvoiceForModal.created_at).toLocaleDateString() : '-')}
                    </span>
                  </div>
                  <div className="text-slate-700">
                    <span className="text-slate-500">{isAr ? 'تاريخ التجديد القادم: ' : 'Next Renewal: '}</span>
                    <span className="font-mono font-bold text-emerald-700">
                      {selectedInvoiceForModal.renewal_date ? new Date(selectedInvoiceForModal.renewal_date).toLocaleDateString() : '-'}
                    </span>
                  </div>
                  <div className="text-slate-500 text-[11px] font-mono">
                    {isAr ? 'طريقة التحويل: ' : 'Method: '}
                    <span className="capitalize">{selectedInvoiceForModal.payment_method?.replace('_', ' ')}</span>
                  </div>
                  <div className="text-slate-500 text-[11px] font-mono">
                    {isAr ? 'الرقم المرجعي: ' : 'Ref: '}
                    <span>{selectedInvoiceForModal.transaction_reference || selectedInvoiceForModal.transfer_reference || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="border rounded-xl overflow-hidden mt-4">
                <table className="w-full text-right rtl:text-right text-xs">
                  <thead className="bg-slate-100 text-slate-700 border-b font-bold">
                    <tr>
                      <th className="p-3">{isAr ? 'البند والوصف' : 'Item & Description'}</th>
                      <th className="p-3 text-center">{isAr ? 'الباقة' : 'Plan'}</th>
                      <th className="p-3 text-center">{isAr ? 'المدة' : 'Period'}</th>
                      <th className="p-3 text-left rtl:text-left">{isAr ? 'المبلغ الإجمالي' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{isAr ? 'اشتراك تشغيلي سحابي - منظومة GarmentOS ERP' : 'GarmentOS Cloud ERP Subscription'}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {isAr
                            ? 'وصول تشغيلي غير محدود للإنتاج والمخازن والتصنيع لدى الغير والمحاسبة.'
                            : 'Full access to production, inventory, outsourced workshops, and accounting.'}
                        </div>
                      </td>
                      <td className="p-3 text-center font-mono font-bold capitalize text-slate-800">
                        {selectedInvoiceForModal.plan_code}
                      </td>
                      <td className="p-3 text-center text-slate-600">
                        {isAr ? 'دورة اشتراك شهرية' : '1 Month'}
                      </td>
                      <td className="p-3 text-left rtl:text-left font-mono font-bold text-slate-900 text-sm">
                        {Number(selectedInvoiceForModal.amount || selectedInvoiceForModal.amount_paid || 0).toLocaleString()} {selectedInvoiceForModal.currency || 'EGP'}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot className="bg-slate-50 border-t font-bold">
                    <tr>
                      <td colSpan={3} className="p-3 text-right rtl:text-right text-slate-700">
                        {isAr ? 'المبلغ المسدد بالكامل:' : 'Total Amount Paid:'}
                      </td>
                      <td className="p-3 text-left rtl:text-left font-mono text-base font-black text-emerald-700">
                        {Number(selectedInvoiceForModal.amount || selectedInvoiceForModal.amount_paid || 0).toLocaleString()} {selectedInvoiceForModal.currency || 'EGP'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Seal & Verification Note */}
              <div className="pt-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>
                    {isAr
                      ? 'فاتورة إلكترونية معتمدة ومسجلة في قواعد بيانات GarmentOS Cloud برقم مرجعي غير قابل للتعديل.'
                      : 'Digitally verified electronic invoice issued by GarmentOS Cloud platform.'}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  REF: {selectedInvoiceForModal.id}
                </div>
              </div>
            </div>
          )}
        </CModalBody>
        <CModalFooter className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'} border-t flex items-center justify-between`}>
          <CButton
            color="primary"
            size="sm"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 font-bold text-xs"
            style={{ backgroundColor: 'var(--brand-primary)', borderColor: 'var(--brand-primary)' }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isAr ? 'طباعة الفاتورة' : 'Print Invoice'}</span>
          </CButton>

          <CButton
            color="secondary"
            size="sm"
            variant="outline"
            onClick={() => {
              setIsInvoiceModalOpen(false);
              setSelectedInvoiceForModal(null);
            }}
          >
            {isAr ? 'إغلاق' : 'Close'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL: APPROVE MARKETPLACE COMMISSION PAYMENT */}
      <CModal
        visible={isApproveCommModalOpen}
        onClose={() => setIsApproveCommModalOpen(false)}
        alignment="center"
      >
        <CModalHeader className={`${isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border-b`}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>{isAr ? 'تأكيد اعتماد سداد العمولة وإنشاء القيد' : 'Approve Commission Payment'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-5 text-xs space-y-4`}>
          {selectedCommForReview && (
            <>
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 space-y-1">
                <div className="font-bold">{isAr ? 'تنبيه تدقيق المشرف العام:' : 'Auditor Notice:'}</div>
                <div>
                  {isAr
                    ? 'بالضغط على تأكيد الاعتماد، فإنك تقر بأنك راجعت تطبيق إنستاباي وتحققت من وصول المبلغ لحساب المنصة. سيتم تحويل حالة العمولة إلى مدفوعة ونشر قيد محاسبي مزدوج تلقائي.'
                    : 'Confirming means you verified the deposit in the InstaPay application. A double-entry accounting entry will be posted automatically.'}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">{isAr ? 'المصنع / الشركة:' : 'Tenant:'}</span>
                  <span className="font-bold">{selectedCommForReview.tenant?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isAr ? 'مبلغ العمولة:' : 'Commission:'}</span>
                  <span className="font-mono font-black text-rose-500">{Number(selectedCommForReview.commission_amount).toLocaleString()} ج.م</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isAr ? 'الرقم المرجعي:' : 'Transfer Ref:'}</span>
                  <span className="font-mono font-bold">{selectedCommForReview.latest_submission?.transfer_reference || '-'}</span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'ملاحظات المشرف العام (اختياري)' : 'Admin Notes (Optional)'}
                </label>
                <CFormTextarea
                  rows={2}
                  value={commAdminNotes}
                  onChange={(e) => setCommAdminNotes(e.target.value)}
                  placeholder={isAr ? 'مثال: تم تدقيق كشف حساب البنك الأهلي والمطابقة...' : 'Audit notes...'}
                  className="text-xs"
                />
              </div>

              {commActionMsg && (
                <div className={`p-2.5 rounded-lg text-xs font-semibold ${commActionMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
                  {commActionMsg.text}
                </div>
              )}
            </>
          )}
        </CModalBody>
        <CModalFooter className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'} border-t`}>
          <CButton color="secondary" size="sm" variant="ghost" onClick={() => setIsApproveCommModalOpen(false)} disabled={isProcessingCommAction}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </CButton>
          <CButton color="success" size="sm" onClick={handleApproveCommission} disabled={isProcessingCommAction} className="font-bold text-white">
            {isProcessingCommAction ? (isAr ? 'جارِ الاعتماد...' : 'Approving...') : (isAr ? 'تأكيد الاعتماد' : 'Confirm Approval')}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL: REJECT MARKETPLACE COMMISSION PAYMENT */}
      <CModal
        visible={isRejectCommModalOpen}
        onClose={() => setIsRejectCommModalOpen(false)}
        alignment="center"
      >
        <CModalHeader className={`${isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border-b`}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-500" />
            <span>{isAr ? 'رفض إثبات سداد العمولة' : 'Reject Commission Payment'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-5 text-xs space-y-4`}>
          {selectedCommForReview && (
            <>
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300">
                {isAr
                  ? 'سيتم إشعار المصنع برفض الإيصال مع بيان سبب الرفض وإتاحة إعادة رفع إيصال سليم دون فقدان سجل المحاولة السابقة.'
                  : 'The tenant will be notified with the rejection reason and allowed to resubmit without losing audit history.'}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'سبب الرفض الإلزامي *' : 'Mandatory Rejection Reason *'}
                </label>
                <CFormTextarea
                  rows={3}
                  value={commRejectionReason}
                  onChange={(e) => setCommRejectionReason(e.target.value)}
                  placeholder={isAr ? 'مثال: رقم العملية غير ظاهر بالإيصال، أو المبلغ المحول غير مطابق لقيمة العمولة...' : 'e.g. Unclear receipt or amount mismatch...'}
                  className="text-xs"
                  required
                />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[10px] text-slate-400 w-full">{isAr ? 'أسباب شائعة جاهزة:' : 'Quick reasons:'}</span>
                <button
                  type="button"
                  onClick={() => setCommRejectionReason(isAr ? 'صورة الإيصال غير واضحة ورقم المعاملة غير مقروء.' : 'Receipt image is unclear and reference is illegible.')}
                  className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  {isAr ? 'صورة غير واضحة' : 'Unclear image'}
                </button>
                <button
                  type="button"
                  onClick={() => setCommRejectionReason(isAr ? 'المبلغ المحول بالإيصال لا يطابق قيمة العمولة المستحقة بدقة.' : 'Transferred amount does not match the exact commission.')}
                  className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  {isAr ? 'المبلغ غير مطابق' : 'Amount mismatch'}
                </button>
                <button
                  type="button"
                  onClick={() => setCommRejectionReason(isAr ? 'رقم العملية غير موجود أو لم ينعكس بحساب المنصة حتى الآن.' : 'Reference not found in bank statement yet.')}
                  className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  {isAr ? 'لم ينعكس بالحساب' : 'Not received'}
                </button>
              </div>

              {commActionMsg && (
                <div className={`p-2.5 rounded-lg text-xs font-semibold ${commActionMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
                  {commActionMsg.text}
                </div>
              )}
            </>
          )}
        </CModalBody>
        <CModalFooter className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'} border-t`}>
          <CButton color="secondary" size="sm" variant="ghost" onClick={() => setIsRejectCommModalOpen(false)} disabled={isProcessingCommAction}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </CButton>
          <CButton color="danger" size="sm" onClick={handleRejectCommission} disabled={isProcessingCommAction} className="font-bold text-white">
            {isProcessingCommAction ? (isAr ? 'جارِ الرفض...' : 'Rejecting...') : (isAr ? 'تأكيد الرفض' : 'Confirm Rejection')}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL: WAIVE MARKETPLACE COMMISSION */}
      <CModal
        visible={isWaiveCommModalOpen}
        onClose={() => setIsWaiveCommModalOpen(false)}
        alignment="center"
      >
        <CModalHeader className={`${isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border-b`}>
          <CModalTitle className="text-sm font-bold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <span>{isAr ? 'إعفاء عمولة بقرار إداري' : 'Waive Commission'}</span>
          </CModalTitle>
        </CModalHeader>
        <CModalBody className={`${isDark ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-700'} p-5 text-xs space-y-4`}>
          {selectedCommForReview && (
            <>
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300">
                {isAr
                  ? 'سيتم إسقاط الالتزام المالي عن هذا المستأجر وتعيين الحالة "معفى". يتطلب ذلك كتابة المبرر الإداري الرسمي.'
                  : 'This financial obligation will be waived and status set to "waived". Official justification is required.'}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'مبرر الإعفاء الإداري *' : 'Waiver Justification *'}
                </label>
                <CFormTextarea
                  rows={3}
                  value={commAdminNotes}
                  onChange={(e) => setCommAdminNotes(e.target.value)}
                  placeholder={isAr ? 'مثال: تسوية نزاع أو إلغاء الصفقة بالتراضي بين الطرفين...' : 'Justification...'}
                  className="text-xs"
                  required
                />
              </div>

              {commActionMsg && (
                <div className={`p-2.5 rounded-lg text-xs font-semibold ${commActionMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
                  {commActionMsg.text}
                </div>
              )}
            </>
          )}
        </CModalBody>
        <CModalFooter className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'} border-t`}>
          <CButton color="secondary" size="sm" variant="ghost" onClick={() => setIsWaiveCommModalOpen(false)} disabled={isProcessingCommAction}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </CButton>
          <CButton color="warning" size="sm" onClick={handleWaiveCommission} disabled={isProcessingCommAction} className="font-bold text-white">
            {isProcessingCommAction ? (isAr ? 'جارِ الإعفاء...' : 'Waiving...') : (isAr ? 'تأكيد الإعفاء' : 'Confirm Waiver')}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* EXECUTIVE COMMAND PALETTE (CTRL + K) */}
      {isCommandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setIsCommandPaletteOpen(false)}
        >
          <div
            className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
              isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
            }`}
            dir={isAr ? 'rtl' : 'ltr'}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input */}
            <div className={`flex items-center gap-3 p-4 border-b ${isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-100 bg-slate-50/50'}`}>
              <Search className="w-5 h-5 text-indigo-500 shrink-0" />
              <input
                type="text"
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder={isAr ? 'اكتب للبحث أو التنقل السريع في المنظومة (مثال: سداد، مصانع، فواتير)...' : 'Type to search or jump to section...'}
                className="w-full bg-transparent text-sm font-semibold focus:outline-none placeholder-slate-400"
              />
              <kbd
                onClick={() => setIsCommandPaletteOpen(false)}
                className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-200 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700 text-slate-500 cursor-pointer"
              >
                ESC
              </kbd>
            </div>

            {/* Command Palette List */}
            <div className="max-h-80 overflow-y-auto p-2 space-y-1 text-xs">
              {filteredCommandItems.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  {isAr ? 'لا توجد نتائج مطابقة لبحثك' : 'No matching results'}
                </div>
              ) : (
                filteredCommandItems.map((item: any, idx: number) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      item.action();
                      setIsCommandPaletteOpen(false);
                      setCommandQuery('');
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-xl text-start cursor-pointer transition-colors group ${
                      isDark ? 'hover:bg-indigo-950/40' : 'hover:bg-indigo-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg transition-colors group-hover:bg-indigo-600 group-hover:text-white ${
                        isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {item.icon}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white text-xs">{item.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.subtitle}</div>
                      </div>
                    </div>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>

            {/* Footer */}
            <div className={`p-2.5 border-t text-[11px] text-slate-500 flex items-center justify-between ${
              isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-100'
            }`}>
              <span>{isAr ? 'اضغط Enter أو انقر للتنقل الفوري • ESC للإغلاق' : 'Press Enter or click to jump • ESC to close'}</span>
              <span className="font-mono text-[10px] text-indigo-500 font-bold">GarmentOS Spotlight</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
