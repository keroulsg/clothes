import React, { useState, useEffect } from 'react';
import {
  Scissors,
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  TrendingUp,
  Receipt,
  Users,
  Store,
  Settings,
  Building2,
  Globe,
  Search,
  LogOut,
  LogIn,
  Layers,
  Shield,
  Menu,
  X,
  Wrench,
  Shirt,
  CreditCard,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { SmartNotificationCenter } from '../notifications/SmartNotificationCenter';
import type { Language, Direction } from '../../types';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  disabled?: boolean;
  colorGradient: string;
  colorShadow: string;
  colorBg: string;
}

interface NavGroup {
  groupCode: string;
  groupTitle: string;
  items: NavItem[];
}

interface AppLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  lang: Language;
  onToggleLang: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
  tenantName: string;
  tenantCode: string;
  tenantSlug?: string;
  branchName: string;
  onOpenNewCompanyModal: () => void;
  userName?: string;
  userRole?: string;
  isAuthenticated?: boolean;
  onLogout?: () => void;
  onOpenLoginModal?: () => void;
  onSwitchToPublic?: () => void;
  onSwitchToAdmin?: () => void;
  isDataLoading?: boolean;
  inventoryItems?: any[];
  productionOrders?: any[];
  tenantProfile?: any;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  activeTab,
  onTabChange,
  lang,
  onToggleLang,
  isDark = false,
  onToggleTheme,
  tenantName,
  tenantCode,
  tenantSlug,
  branchName,
  onOpenNewCompanyModal,
  userName: propUserName,
  userRole = 'company_owner',
  isAuthenticated = true,
  onLogout,
  onOpenLoginModal,
  onSwitchToPublic,
  onSwitchToAdmin,
  isDataLoading = false,
  inventoryItems = [],
  productionOrders = [],
  tenantProfile,
}) => {
  const dir: Direction = lang === 'ar' ? 'rtl' : 'ltr';
  const isAr = lang === 'ar';
  const userName = propUserName || (isAr ? 'مالك المصنع' : 'Factory Owner');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garmentos_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('garmentos_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('navbar-quick-search');
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const isTabAllowedForRole = (tabId: string, role: string): boolean => {
    if (role === 'company_owner' || role === 'platform_admin') return true;
    switch (role) {
      case 'production_manager':
        return ['dashboard', 'models', 'cutting', 'subcontracting', 'waslat_worsh', 'maintenance', 'inventory', 'purchasing', 'piece_rate'].includes(tabId);
      case 'accountant':
        return ['dashboard', 'inventory', 'purchasing', 'sales', 'costing', 'piece_rate', 'subscription'].includes(tabId);
      case 'sales_rep':
        return ['dashboard', 'sales', 'storefront', 'models', 'inventory'].includes(tabId);
      case 'worker':
        return ['cutting', 'piece_rate'].includes(tabId);
      default:
        return true;
    }
  };

  const navGroups: NavGroup[] = [
    {
      groupCode: '01',
      groupTitle: isAr ? 'الإنتاج والتشغيل' : 'Production Floor',
      items: [
        {
          id: 'dashboard',
          label: isAr ? 'لوحة القيادة والمصنع' : 'Factory Command',
          icon: <LayoutDashboard className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('dashboard', userRole),
          colorGradient: 'bg-gradient-to-br from-blue-500 via-indigo-600 to-blue-700',
          colorShadow: 'rgba(59, 130, 246, 0.45)',
          colorBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20',
        },
        {
          id: 'models',
          label: isAr ? 'الموديلات وشجرة BOM' : 'Models & BOMs',
          icon: <Shirt className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('models', userRole),
          colorGradient: 'bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-700',
          colorShadow: 'rgba(139, 92, 246, 0.45)',
          colorBg: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20',
        },
        {
          id: 'cutting',
          label: isAr ? 'صالة القص والتشغيل' : 'Cutting & Bundles',
          icon: <Scissors className="w-4 h-4" />,
          badge: isAr ? 'نشط' : 'Live',
          disabled: !isTabAllowedForRole('cutting', userRole),
          colorGradient: 'bg-gradient-to-br from-amber-500 via-orange-600 to-red-600',
          colorShadow: 'rgba(245, 158, 11, 0.45)',
          colorBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
        },
        {
          id: 'subcontracting',
          label: isAr ? 'التشغيل للغير CMT' : 'Subcontracting CMT',
          icon: <Boxes className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('subcontracting', userRole),
          colorGradient: 'bg-gradient-to-br from-cyan-500 via-teal-600 to-emerald-700',
          colorShadow: 'rgba(6, 182, 212, 0.45)',
          colorBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20',
        },
        {
          id: 'waslat_worsh',
          label: isAr ? 'منصة وصلة ورش B2B' : 'Waslat Worsh B2B',
          icon: <Building2 className="w-4 h-4" />,
          badge: isAr ? 'سوق' : 'Market',
          disabled: !isTabAllowedForRole('waslat_worsh', userRole),
          colorGradient: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-green-700',
          colorShadow: 'rgba(16, 185, 129, 0.45)',
          colorBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
        },
        {
          id: 'maintenance',
          label: isAr ? 'صيانة الماكينات والأصول' : 'Machine Assets',
          icon: <Wrench className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('maintenance', userRole),
          colorGradient: 'bg-gradient-to-br from-rose-500 via-red-600 to-pink-700',
          colorShadow: 'rgba(244, 63, 94, 0.45)',
          colorBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20',
        },
      ],
    },
    {
      groupCode: '02',
      groupTitle: isAr ? 'المخازن والتوريد' : 'Logistics',
      items: [
        {
          id: 'inventory',
          label: isAr ? 'المخازن والأقمشة' : 'Fabric Inventory',
          icon: <Layers className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('inventory', userRole),
          colorGradient: 'bg-gradient-to-br from-sky-500 via-blue-600 to-cyan-700',
          colorShadow: 'rgba(14, 165, 233, 0.45)',
          colorBg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20',
        },
        {
          id: 'purchasing',
          label: isAr ? 'المشتريات والموردين' : 'Procurement & POs',
          icon: <ShoppingCart className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('purchasing', userRole),
          colorGradient: 'bg-gradient-to-br from-indigo-500 via-blue-600 to-indigo-800',
          colorShadow: 'rgba(99, 102, 241, 0.45)',
          colorBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20',
        },
      ],
    },
    {
      groupCode: '03',
      groupTitle: isAr ? 'المالية والمبيعات' : 'Commercial',
      items: [
        {
          id: 'sales',
          label: isAr ? 'المبيعات ونقطة البيع' : 'Sales & POS',
          icon: <TrendingUp className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('sales', userRole),
          colorGradient: 'bg-gradient-to-br from-emerald-400 via-green-600 to-teal-700',
          colorShadow: 'rgba(16, 185, 129, 0.45)',
          colorBg: 'bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20',
        },
        {
          id: 'costing',
          label: isAr ? 'التكاليف والمالية' : 'Costing & Accounts',
          icon: <Receipt className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('costing', userRole),
          colorGradient: 'bg-gradient-to-br from-teal-500 via-emerald-600 to-green-700',
          colorShadow: 'rgba(20, 184, 166, 0.45)',
          colorBg: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20',
        },
        {
          id: 'piece_rate',
          label: isAr ? 'أجور القطعة والعمال' : 'Piece-Rate & HR',
          icon: <Users className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('piece_rate', userRole),
          colorGradient: 'bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-600',
          colorShadow: 'rgba(251, 191, 36, 0.45)',
          colorBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
        },
        {
          id: 'storefront',
          label: isAr ? 'المتجر الإلكتروني' : 'B2B Storefront',
          icon: <Store className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('storefront', userRole),
          colorGradient: 'bg-gradient-to-br from-pink-500 via-rose-600 to-purple-700',
          colorShadow: 'rgba(236, 72, 153, 0.45)',
          colorBg: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/20',
        },
      ],
    },
    {
      groupCode: '04',
      groupTitle: isAr ? 'إدارة النظام' : 'System',
      items: [
        {
          id: 'subscription',
          label: isAr ? 'الاشتراك وسعة المصنع' : 'Subscription',
          icon: <CreditCard className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('subscription', userRole),
          colorGradient: 'bg-gradient-to-br from-purple-500 via-indigo-600 to-violet-800',
          colorShadow: 'rgba(168, 85, 247, 0.45)',
          colorBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20',
        },
        {
          id: 'settings',
          label: isAr ? 'إعدادات الشركة' : 'Settings',
          icon: <Settings className="w-4 h-4" />,
          disabled: !isTabAllowedForRole('settings', userRole),
          colorGradient: 'bg-gradient-to-br from-slate-600 via-zinc-700 to-slate-900',
          colorShadow: 'rgba(100, 116, 139, 0.45)',
          colorBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20',
        },
      ],
    },
  ];

  const handleSelectTab = (tabId: string) => {
    onTabChange(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div
      dir={dir}
      className="h-screen max-h-screen w-full max-w-full overflow-hidden bg-slate-50 dark:bg-[var(--bg-app)] text-slate-900 dark:text-slate-100 flex flex-col antialiased selection:bg-[var(--brand-primary)] selection:text-white transition-colors duration-200 relative"
    >
      {/* Discreet, ultra-thin top sync indicator (0px layout impact, non-blocking) */}
      {isDataLoading && (
        <div className="fixed top-0 inset-x-0 h-[2.5px] bg-indigo-500/10 z-[100] pointer-events-none overflow-hidden">
          <div className="h-full bg-gradient-to-r from-transparent via-indigo-500 to-transparent w-full animate-pulse" />
        </div>
      )}

      {/* Platform Admin ERP Showcase Demo Mode Top Banner */}
      {userRole === 'platform_admin' && (
        <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white px-3 sm:px-6 py-2 text-xs font-bold flex flex-wrap items-center justify-between border-b border-indigo-500/30 z-50 shrink-0 gap-2 shadow-inner">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-lg bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-indigo-300">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            </div>
            <span>
              {isAr
                ? 'وضع العرض التوضيحي المباشر للمصنع (ERP Showcase Demo) — استعراض حر لكافة الشاشات والعمليات'
                : 'Platform Super Admin ERP Showcase Demo — Live Navigation & Operations for Clients'}
            </span>
          </div>
          {onSwitchToAdmin && (
            <button
              onClick={onSwitchToAdmin}
              className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/30 border border-indigo-400/30 active:scale-95"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{isAr ? 'العودة للوحة تحكم المنصة (Admin)' : 'Return to Admin Dashboard'}</span>
            </button>
          )}
        </div>
      )}

      {/* ───── Top Navbar: Masterpiece Nano-Glass Floating Bar ───── */}
      <header className="h-16 shrink-0 relative z-50 px-3 sm:px-6 flex items-center justify-between bg-white/80 dark:bg-[#0a0d14]/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/10 max-w-full overflow-visible shadow-xs">
        {/* Left: Jewel Logo + Live Nano-Pill */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden h-9 w-9 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Gleaming Jewel Brand Logo */}
          <div className="flex items-center gap-2.5 group cursor-default">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#9E2A3B] via-[#7F1625] to-[#450a0a] text-white shadow-md shadow-[#7F1625]/30 shrink-0 transition-transform group-hover:scale-105">
              <Scissors className="w-4 h-4 -rotate-45 relative z-10" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-base sm:text-lg bg-gradient-to-r from-slate-950 via-slate-800 to-slate-900 dark:from-white dark:via-slate-100 dark:to-slate-300 bg-clip-text text-transparent font-sans tracking-tight">
                GarmentOS
              </span>
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-2xs hidden sm:inline-flex items-center gap-0.5 font-mono">
                <Sparkles className="w-2.5 h-2.5" />
                PRO
              </span>
            </div>
          </div>

          {/* Futuristic Factory Beacon Nano-Pill */}
          <div
            className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-100/70 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50 transition-colors cursor-default"
            title={`${tenantName} • ${tenantCode} • ${branchName}`}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            </span>
            <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate max-w-[130px] lg:max-w-[180px]">
              {tenantName}
            </span>
          </div>
        </div>

        {/* Center: Cyber Glass Floating Search Capsule */}
        <div className="hidden lg:flex items-center relative max-w-xs w-full mx-4">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 pointer-events-none" />
          <input
            id="navbar-quick-search"
            type="text"
            placeholder={isAr ? 'بحث سريع... (Ctrl+K)' : 'Quick search... (Ctrl+K)'}
            className="w-full bg-slate-100/70 hover:bg-slate-100 focus:bg-white dark:bg-slate-800/50 dark:hover:bg-slate-800/80 dark:focus:bg-slate-900 border border-slate-200/70 dark:border-slate-700/60 focus:border-indigo-500 rounded-xl text-xs py-1.5 ps-8 pe-12 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
          />
          <kbd className="absolute end-2.5 hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono font-medium text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-2xs pointer-events-none">
            Ctrl+K
          </kbd>
        </div>

        {/* Right: Sleek Action Dock Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Super Admin Quick Icon */}
          {userRole === 'platform_admin' && onSwitchToAdmin && (
            <button
              onClick={onSwitchToAdmin}
              className="h-9 px-2.5 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/60 dark:border-indigo-800/50 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
              title={isAr ? 'إدارة المنصة (Super Admin)' : 'Platform Admin'}
            >
              <Shield className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          {/* Luminous Storefront Quick Icon */}
          <button
            onClick={() => {
              const targetSlug = tenantSlug || tenantCode || 'alisa';
              window.open(`#/store/${targetSlug}`, '_blank');
            }}
            className="relative h-9 px-2.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/60 dark:border-emerald-800/50 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            title={isAr ? `معاينة حية لمتجر المصنع (${tenantName})` : `Visit Storefront`}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            </span>
            <Store className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">{isAr ? 'المتجر' : 'Store'}</span>
          </button>

          {/* Smart In-App Real-Time Notification Center */}
          <SmartNotificationCenter
            isAr={isAr}
            inventoryItems={inventoryItems}
            productionOrders={productionOrders}
            tenantProfile={tenantProfile}
            onTabChange={onTabChange}
          />

          {/* Theme Orb Switcher */}
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              className="h-9 w-9 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all flex items-center justify-center cursor-pointer"
              title={isDark ? (isAr ? 'الوضع المضيء' : 'Light Mode') : (isAr ? 'الوضع الداكن' : 'Dark Mode')}
              aria-label={isDark ? (isAr ? "تفعيل الوضع الفاتح" : "Switch to light mode") : (isAr ? "تفعيل الوضع الداكن" : "Switch to dark mode")}
              aria-pressed={isDark}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          )}

          {/* Language Switcher */}
          <button
            onClick={onToggleLang}
            className="h-9 px-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
            title={isAr ? 'Switch to English' : 'التحويل للعربية'}
          >
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] font-mono">{isAr ? 'EN' : 'عربي'}</span>
          </button>

          {/* User Profile Avatar */}
          {isAuthenticated ? (
            <div className="relative ms-0.5">
              <button
                onClick={() => setUserMenuOpen(prev => !prev)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-xs font-bold shadow-xs hover:scale-105 transition-transform cursor-pointer focus:outline-none"
                aria-expanded={userMenuOpen}
                title={userName}
              >
                <span>{userName.charAt(0) || (isAr ? 'م' : 'U')}</span>
              </button>

              {/* User Dropdown Menu */}
              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute left-0 rtl:left-0 rtl:right-auto ltr:right-0 ltr:left-auto mt-2 w-60 rounded-2xl bg-white dark:bg-[#0c0d12] backdrop-blur-2xl border border-slate-200/90 dark:border-white/10 shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{userName}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tenantName} • {branchName}
                      </div>
                    </div>

                    <div className="py-1 px-1.5 space-y-0.5">
                      {onSwitchToPublic && (
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            onSwitchToPublic();
                          }}
                          className="w-full text-start px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5 text-slate-400" />
                          <span>{isAr ? 'الموقع التسويقي العام' : 'Public Marketing Site'}</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenNewCompanyModal();
                        }}
                        className="w-full text-start px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{isAr ? 'تسجيل مصنع جديد' : 'Register New Factory'}</span>
                      </button>
                    </div>

                    {onLogout && (
                      <div className="pt-1 px-1.5 border-t border-slate-100 dark:border-slate-800">
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            setIsLogoutModalOpen(true);
                          }}
                          className="w-full text-start px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5 text-rose-500" />
                          <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            onOpenLoginModal && (
              <Button
                variant="primary"
                size="sm"
                onClick={onOpenLoginModal}
                className="btn-brand-primary text-xs font-bold rounded-xl px-3"
                icon={<LogIn className="w-4 h-4" />}
              >
                <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
              </Button>
            )
          )}
        </div>
      </header>

      {/* ───── Mobile Drawer ───── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] glass-panel h-full p-4 flex flex-col justify-between overflow-y-auto shadow-2xl z-10 animate-in slide-in-from-right duration-200 border-e border-white/20">
            <div>
              <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9E2A3B] to-[#7F1625] text-white shadow-md">
                    <Scissors className="w-4 h-4" />
                  </div>
                  <span className="font-black text-base text-slate-900 dark:text-white font-sans">GarmentOS</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Navigation */}
              <nav className="space-y-3">
                {navGroups.map((group, gi) => (
                  <div key={gi}>
                    <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 px-2 uppercase mb-1 tracking-wider">
                      {group.groupTitle}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            disabled={item.disabled}
                            onClick={() => handleSelectTab(item.id)}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                              item.disabled
                                ? 'opacity-30 cursor-not-allowed'
                                : isActive
                                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50 shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                  isActive
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                {item.icon}
                              </div>
                              <span>{item.label}</span>
                            </div>
                            {item.badge && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              {onLogout && (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsLogoutModalOpen(true);
                  }}
                  className="w-full py-2.5 px-3 rounded-2xl border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ───── Main Workspace Body ───── */}
      <div className="flex-1 flex min-w-0 w-full max-w-full overflow-hidden">
        {/* ───── Sleek Minimal Modern Sidebar ───── */}
        <aside
          className={`bg-white/80 dark:bg-[#0c0f17]/90 backdrop-blur-xl border-e border-slate-200/70 dark:border-white/10 p-2 hidden md:flex flex-col justify-between shrink-0 overflow-y-auto transition-all duration-300 ease-out shadow-xs ${
            sidebarCollapsed ? 'w-[68px]' : 'w-60'
          }`}
        >
          <div className="space-y-2.5">
            {/* Collapse Toggle Switcher Header */}
            <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} pb-2 border-b border-slate-100 dark:border-slate-800/60`}>
              {!sidebarCollapsed && (
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest font-mono">
                    {isAr ? 'لوحة التحكم' : 'NAVIGATION'}
                  </span>
                </div>
              )}
              <button
                onClick={handleToggleSidebar}
                className="h-7 w-7 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center cursor-pointer"
                title={sidebarCollapsed ? (isAr ? 'توسيع القائمة' : 'Expand Sidebar') : (isAr ? 'طي القائمة' : 'Collapse Sidebar')}
              >
                {sidebarCollapsed ? (
                  isAr ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />
                ) : (
                  isAr ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Navigation Sections */}
            <nav className="space-y-2">
              {navGroups.map((group, gi) => (
                <div key={gi} className="space-y-0.5">
                  {!sidebarCollapsed ? (
                    <div className="px-2 pt-2 pb-0.5">
                      <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        {group.groupTitle}
                      </span>
                    </div>
                  ) : (
                    <div className="w-4 mx-auto my-1.5 border-t border-slate-200/60 dark:border-slate-800" />
                  )}

                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          disabled={item.disabled}
                          onClick={() => !item.disabled && onTabChange(item.id)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={`group relative w-full flex items-center rounded-xl transition-all duration-150 cursor-pointer ${
                            sidebarCollapsed
                              ? 'h-9 justify-center'
                              : 'h-9 px-2.5 justify-between'
                          } ${
                            item.disabled
                              ? 'opacity-30 cursor-not-allowed'
                              : isActive
                              ? 'bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/60 dark:border-indigo-800/50 shadow-2xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 font-medium'
                          }`}
                        >
                          {/* Active Accent Bar */}
                          {!sidebarCollapsed && isActive && (
                            <span className="absolute start-0 top-2 bottom-2 w-1 rounded-e-full bg-indigo-600 dark:bg-indigo-400" />
                          )}

                          <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? 'justify-center' : 'ps-1'}`}>
                            {/* Icon */}
                            <div
                              className={`w-5 h-5 flex items-center justify-center shrink-0 transition-colors ${
                                isActive
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                              }`}
                            >
                              {item.icon}
                            </div>

                            {/* Label */}
                            {!sidebarCollapsed && (
                              <span className="text-xs truncate transition-colors">
                                {item.label}
                              </span>
                            )}
                          </div>

                          {/* Badge when Expanded */}
                          {!sidebarCollapsed && item.badge && (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                                isActive
                                  ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}

                          {/* Dot when Collapsed & has Badge */}
                          {sidebarCollapsed && item.badge && (
                            <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </div>

          {/* ───── Sleek Sidebar Footer ───── */}
          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
            {!sidebarCollapsed ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                  <span>{isAr ? 'حالة النظام' : 'SYSTEM'}</span>
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                    </span>
                    <span>{isAr ? 'متصل' : 'ONLINE'}</span>
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {onSwitchToPublic && (
                    <button
                      type="button"
                      onClick={onSwitchToPublic}
                      className="flex-1 py-1.5 px-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      title={isAr ? 'الموقع العام' : 'Public Site'}
                    >
                      <Globe className="w-3.5 h-3.5 text-slate-400" />
                      <span>{isAr ? 'الموقع' : 'Site'}</span>
                    </button>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => setIsLogoutModalOpen(true)}
                      className="py-1.5 px-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                      title={isAr ? 'تسجيل الخروج' : 'Sign Out'}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isAr ? 'خروج' : 'Exit'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-1">
                <span className="relative flex h-2 w-2" title={isAr ? 'النظام متصل' : 'Online'}>
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                </span>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => setIsLogoutModalOpen(true)}
                    className="h-8 w-8 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors flex items-center justify-center cursor-pointer"
                    title={isAr ? 'تسجيل الخروج' : 'Sign Out'}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* ───── Main Content Area ───── */}
        <main className="flex-1 h-full min-w-0 max-w-full w-full overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 lg:p-8 bg-slate-50/70 dark:bg-[var(--bg-app)]">
          <div className="max-w-7xl mx-auto space-y-6 w-full min-w-0">{children}</div>
        </main>
      </div>

      {/* ───── Logout Confirmation Modal ───── */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-150">
          <div className="glass-panel rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-white/60 dark:border-white/10">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shadow-[0_4px_16px_rgba(244,63,94,0.25)]">
                <LogOut className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                  {isAr ? 'تأكيد تسجيل الخروج' : 'Confirm Sign Out'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'إنهاء جلسة العمل الحالية' : 'Terminate current active session'}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
              {isAr
                ? 'هل أنت متأكد من رغبتك في تسجيل الخروج من منظومة GarmentOS؟ سيتم إبطال رمز الجلسة ومسح بيانات المصنع الحالية بأمان.'
                : 'Are you sure you want to sign out of GarmentOS? Your session token will be revoked and tenant workspace data cleared securely.'}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200/50 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutModalOpen(false);
                  if (onLogout) onLogout();
                }}
                className="px-5 py-2.5 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-700 hover:to-red-800 shadow-[0_4px_16px_rgba(225,29,72,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <LogOut className="w-4 h-4" />
                <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};