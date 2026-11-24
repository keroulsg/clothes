import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  Search,
  Plus,
  Star,
  CheckCircle2,
  Phone,
  MapPin,
  Briefcase,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Crown,
  Lock,
  ShieldCheck,
  History,
  Scissors,
  Eye,
  DollarSign,
  Truck,
  Clock,
  XCircle,
  FolderKanban,
  Check,
  ExternalLink,
  Download,
  Copy,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { api } from '../../api/client';
import type { WorkshopProfile, Rfq } from '../../types';
import { CreateCuttingRequestModal } from './CreateCuttingRequestModal';
import { CuttingRequestDetailsModal } from './CuttingRequestDetailsModal';
import { formatArabicDate } from '../../utils/dateUtils';

interface WaslatWorshTabProps {
  isAr?: boolean;
  onNavigateToSubscription?: () => void;
  onNavigateToSubcontracting?: () => void;
  onNavigateToCutting?: () => void;
}

export const WaslatWorshTab: React.FC<WaslatWorshTabProps> = ({
  isAr = true,
  onNavigateToSubscription,
  onNavigateToSubcontracting,
  onNavigateToCutting,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'rfqs' | 'my_rfqs' | 'my_bids' | 'my_operations' | 'workshops' | 'commissions'>('rfqs');
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [myRfqs, setMyRfqs] = useState<Rfq[]>([]);
  const [workshops, setWorkshops] = useState<WorkshopProfile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedServiceFilter, setSelectedServiceFilter] = useState<string>('all');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Waslat Worsh Marketplace Commissions & InstaPay State
  const [commissions, setCommissions] = useState<any[]>([]);
  const [commissionSummary, setCommissionSummary] = useState<any>(null);
  const [isCommissionsLoading, setIsCommissionsLoading] = useState<boolean>(false);
  const [commissionInstructions, setCommissionInstructions] = useState<any>(null);
  const [selectedCommissionForPay, setSelectedCommissionForPay] = useState<any | null>(null);
  const [isSubmitCommissionModalOpen, setIsSubmitCommissionModalOpen] = useState<boolean>(false);
  const [commTransferRef, setCommTransferRef] = useState<string>('');
  const [commTransferDate, setCommTransferDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [commTransferAmount, setCommTransferAmount] = useState<number>(0);
  const [commReceiptFile, setCommReceiptFile] = useState<File | null>(null);
  const [commNotes, setCommNotes] = useState<string>('');
  const [isSubmittingCommPayment, setIsSubmittingCommPayment] = useState<boolean>(false);
  const [commMsg, setCommMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isDownloadingCommReceipt, setIsDownloadingCommReceipt] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // P4: Factory Cutting Workspace Operations & Bids
  const [myBids, setMyBids] = useState<any[]>([]);
  const [isMyBidsLoading, setIsMyBidsLoading] = useState(false);
  const [myOperations, setMyOperations] = useState<any[]>([]);
  const [isMyOperationsLoading, setIsMyOperationsLoading] = useState(false);
  const [isWithdrawingBid, setIsWithdrawingBid] = useState<string | null>(null);
  const [isUpdatingOpStatus, setIsUpdatingOpStatus] = useState<string | null>(null);

  // Stage B: Premium Enterprise Entitlement States
  const [isCheckingEligibility, setIsCheckingEligibility] = useState<boolean>(true);
  const [isViewingHistoryOnly, setIsViewingHistoryOnly] = useState<boolean>(false);
  const [eligibilityData, setEligibilityData] = useState<any>(null);

  // Stage C.3 & C.4: Separate Requester Pack Purchase State
  const [isBuyPackModalOpen, setIsBuyPackModalOpen] = useState(false);
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [paymentInstructions, setPaymentInstructions] = useState<any>(null);
  const [selectedPlanCode, setSelectedPlanCode] = useState('ww_starter_5');
  const [paymentMethod, setPaymentMethod] = useState<'instapay' | 'bank_transfer'>('instapay');
  const [transferRef, setTransferRef] = useState('');
  const [submittedAmount, setSubmittedAmount] = useState(300);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [paymentMsg, setPaymentMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Stage C: Cutting Requests & Drafts state
  const [rfqStatusFilter, setRfqStatusFilter] = useState<'all' | 'published' | 'drafts'>('all');
  const [isCreateCuttingModalOpen, setIsCreateCuttingModalOpen] = useState<boolean>(false);
  const [isCuttingDetailsModalOpen, setIsCuttingDetailsModalOpen] = useState<boolean>(false);
  const [selectedCuttingRfq, setSelectedCuttingRfq] = useState<Rfq | null>(null);
  const [editingDraftRfq, setEditingDraftRfq] = useState<Rfq | null>(null);

  // Modals state
  const [isCreateRfqModalOpen, setIsCreateRfqModalOpen] = useState<boolean>(false);
  const [isSubmitBidModalOpen, setIsSubmitBidModalOpen] = useState<boolean>(false);
  const [isReviewBidsModalOpen, setIsReviewBidsModalOpen] = useState<boolean>(false);
  const [isCreateWorkshopModalOpen, setIsCreateWorkshopModalOpen] = useState<boolean>(false);

  // Selected records for modals
  const [selectedRfq, setSelectedRfq] = useState<Rfq | null>(null);
  const [selectedRfqDetails, setSelectedRfqDetails] = useState<Rfq | null>(null);

  // Form states: Create RFQ
  const [rfqTitle, setRfqTitle] = useState('');
  const [rfqServiceType, setRfqServiceType] = useState<'sewing' | 'cutting' | 'embroidery' | 'printing' | 'full_cmt'>('full_cmt');
  const [rfqQuantity, setRfqQuantity] = useState(1000);
  const [rfqSpecs, setRfqSpecs] = useState('');
  const [rfqDeliveryDate, setRfqDeliveryDate] = useState('');
  const [rfqBudget, setRfqBudget] = useState(25);
  const [rfqFabricResp, setRfqFabricResp] = useState<'seeker_provided' | 'workshop_sourced'>('seeker_provided');
  const [isSubmittingRfq, setIsSubmittingRfq] = useState(false);

  // Form states: Submit Bid
  const [bidWorkshopId, setBidWorkshopId] = useState('');
  const [bidUnitRate, setBidUnitRate] = useState(20);
  const [bidLeadDays, setBidLeadDays] = useState(10);
  const [bidNotes, setBidNotes] = useState('');
  const [isSubmittingBid, setIsSubmittingBid] = useState(false);

  // Form states: Create Workshop Profile
  const [wsName, setWsName] = useState('');
  const [wsSpecialty, setWsSpecialty] = useState<'sewing' | 'cutting' | 'embroidery' | 'printing' | 'finishing' | 'full_cmt'>('full_cmt');
  const [wsMachines, setWsMachines] = useState(12);
  const [wsDailyCapacity, setWsDailyCapacity] = useState(250);
  const [wsGovernorate, setWsGovernorate] = useState('القاهرة');
  const [wsCity, setWsCity] = useState('');
  const [wsPhone, setWsPhone] = useState('');
  const [wsContactPerson, setWsContactPerson] = useState('');
  const [isSubmittingWorkshop, setIsSubmittingWorkshop] = useState(false);

  // Dismissed RFQs state (persistent in localStorage)
  const [dismissedRfqIds, setDismissedRfqIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('garmentos_dismissed_rfqs') || '[]');
    } catch {
      return [];
    }
  });
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [showDismissedRfqs, setShowDismissedRfqs] = useState<boolean>(false);
  const [isDirectAcceptingId, setIsDirectAcceptingId] = useState<string | null>(null);

  const isEnterprise = Boolean(
    eligibilityData?.is_provider_eligible ||
    eligibilityData?.entitlement?.plan_code === 'enterprise' ||
    (() => {
      try {
        const p = JSON.parse(localStorage.getItem('garmentos_tenant_profile') || '{}');
        return p?.plan_tier === 'enterprise';
      } catch {
        return false;
      }
    })()
  );

  const handleDismissRfq = (rfqId: string) => {
    setDismissedRfqIds((prev) => {
      const updated = Array.from(new Set([...prev, rfqId]));
      try {
        localStorage.setItem('garmentos_dismissed_rfqs', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    setStatusMsg({
      type: 'success',
      text: isAr ? 'تم استبعاد وتجاهل الطلب من قائمة الفرص.' : 'RFQ dismissed from your opportunities list.',
    });
  };

  const handleRestoreRfq = (rfqId: string) => {
    setDismissedRfqIds((prev) => {
      const updated = prev.filter((id) => id !== rfqId);
      try {
        localStorage.setItem('garmentos_dismissed_rfqs', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleDirectAccept = async (rfq: Rfq) => {
    if (!confirm(isAr 
      ? `هل تريد تأكيد قبول وتشغيل طلب القص [${rfq.rfq_number || rfq.title}] فوراً وتخصيصه لمصنعك؟\nسيتم إسناد الطلب وحجبه من العرض العام في السوق للمصانع الأخرى.`
      : `Accept and assign cutting order [${rfq.rfq_number || rfq.title}] directly to your factory?`)) {
      return;
    }

    setIsDirectAcceptingId(rfq.id);
    setStatusMsg(null);
    try {
      await api.waslatWorsh.directAcceptRfq(rfq.id);
      setStatusMsg({
        type: 'success',
        text: isAr 
          ? `تهانينا! تم قبول وتشغيل طلب القص [${rfq.rfq_number || rfq.title}] بنجاح، وتم تحويله تلقائياً إلى أمر تشغيل رسمي (Job Order) في قسم [التشغيل للغير CMT] وحجبه من السوق العام.`
          : 'Cutting request successfully accepted and converted to Job Order in CMT Subcontracting!'
      });
      setRfqs(prev => prev.filter(r => r.id !== rfq.id));
      await Promise.all([loadMyOperations(), loadData(true)]);
      setActiveSubTab('my_operations');
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || (isAr ? 'فشل قبول الطلب المباشر' : 'Failed to accept RFQ directly')
      });
    } finally {
      setIsDirectAcceptingId(null);
    }
  };

  // Load Data
  const loadData = async (silent?: boolean | React.MouseEvent) => {
    const isSilent = typeof silent === 'boolean' ? silent : false;
    if (!isSilent) setIsLoading(true);
    try {
      const isDraftsView = rfqStatusFilter === 'drafts';
      let rfqData: any[] = [];
      let wsData: any[] = [];
      let myRfqsData: any[] = [];

      try {
        const [rfqRes, wsRes, myRfqsRes] = await Promise.all([
          api.waslatWorsh.getRfqs({
            service_type: selectedServiceFilter !== 'all' ? selectedServiceFilter : undefined,
            status: isDraftsView ? 'draft' : (rfqStatusFilter === 'published' ? 'published' : undefined),
            search: searchQuery.trim() || undefined,
            my_history: isDraftsView ? 1 : undefined,
          }),
          api.waslatWorsh.getWorkshops({
            specialty_type: selectedServiceFilter !== 'all' ? selectedServiceFilter : undefined,
            search: searchQuery.trim() || undefined,
          }).catch(() => ({ data: [] })),
          api.waslatWorsh.getRfqs({ my_history: 1 }).catch(() => ({ data: [] })),
        ]);
        rfqData = rfqRes.data || [];
        wsData = wsRes.data || [];
        myRfqsData = myRfqsRes.data || [];
      } catch (err: any) {
        // Fallback for non-enterprise factories to safely browse public market opportunities
        try {
          const pubRes = await api.waslatWorsh.getPublicRfqs({
            service_type: selectedServiceFilter !== 'all' ? selectedServiceFilter : undefined,
            search: searchQuery.trim() || undefined,
          });
          rfqData = pubRes.data || [];
        } catch (pubErr) {
          console.error('Failed to load public rfqs fallback:', pubErr);
        }
      }

      setRfqs(rfqData);
      setWorkshops(wsData);
      setMyRfqs(myRfqsData);
      if (wsData && wsData.length > 0 && !bidWorkshopId) {
        setBidWorkshopId(wsData[0].id);
      }
      // P4: Load factory bids and operations if provider eligible
      if (eligibilityData?.is_provider_eligible) {
        loadMyBids();
        loadMyOperations();
      }
    } catch (err: any) {
      console.error('Failed to load Waslat Worsh data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMyBids = async () => {
    setIsMyBidsLoading(true);
    try {
      const res = await api.waslatWorsh.getMyBids();
      setMyBids(res.bids || []);
    } catch (err: any) {
      console.error('Failed to load my bids:', err);
    } finally {
      setIsMyBidsLoading(false);
    }
  };

  const loadMyOperations = async () => {
    setIsMyOperationsLoading(true);
    try {
      const res = await api.waslatWorsh.getMyOperations();
      setMyOperations(res.operations || []);
    } catch (err: any) {
      console.error('Failed to load my operations:', err);
    } finally {
      setIsMyOperationsLoading(false);
    }
  };

  const loadCommissions = async () => {
    setIsCommissionsLoading(true);
    try {
      const [commData, instData] = await Promise.all([
        api.waslatWorsh.getMyCommissions(),
        api.waslatWorsh.getCommissionInstructions().catch(() => ({ instructions: null })),
      ]);
      setCommissions(commData.commissions || []);
      setCommissionSummary(commData.summary || null);
      if (instData?.instructions) {
        setCommissionInstructions(instData.instructions);
      }
    } catch (err: any) {
      console.error('Failed to load commissions:', err);
    } finally {
      setIsCommissionsLoading(false);
    }
  };

  const handleOpenCommissionPay = (comm: any) => {
    setSelectedCommissionForPay(comm);
    setCommTransferRef('');
    setCommTransferDate(new Date().toISOString().slice(0, 10));
    setCommTransferAmount(Number(comm.commission_amount));
    setCommReceiptFile(null);
    setCommNotes('');
    setCommMsg(null);
    setIsSubmitCommissionModalOpen(true);
  };

  const handleSubmitCommissionProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCommissionForPay) return;
    if (!commTransferRef.trim()) {
      setCommMsg({ type: 'error', text: isAr ? 'يرجى إدخال رقم العملية أو الرقم المرجعي للتحويل' : 'Please enter transfer reference number' });
      return;
    }
    if (!commReceiptFile) {
      setCommMsg({ type: 'error', text: isAr ? 'يرجى إرفاق صورة أو مستند إيصال السداد' : 'Please upload transfer receipt document' });
      return;
    }

    try {
      setIsSubmittingCommPayment(true);
      setCommMsg(null);
      const fd = new FormData();
      fd.append('transfer_reference', commTransferRef.trim());
      fd.append('transfer_date', commTransferDate);
      fd.append('transfer_amount', String(commTransferAmount));
      fd.append('receipt_file', commReceiptFile);
      if (commNotes.trim()) fd.append('notes', commNotes.trim());

      const res = await api.waslatWorsh.submitCommissionPayment(selectedCommissionForPay.id, fd);
      setCommMsg({ type: 'success', text: res.message || (isAr ? 'تم تقديم إثبات السداد بنجاح وهو قيد مراجعة المشرف العام.' : 'Proof submitted successfully and is pending review.') });
      setTimeout(() => {
        setIsSubmitCommissionModalOpen(false);
        loadCommissions();
      }, 1400);
    } catch (err: any) {
      setCommMsg({ type: 'error', text: err?.message || (isAr ? 'حدث خطأ أثناء رفع إثبات السداد' : 'Error submitting proof') });
    } finally {
      setIsSubmittingCommPayment(false);
    }
  };

  const handleDownloadCommissionReceipt = async (commId: string) => {
    try {
      setIsDownloadingCommReceipt(commId);
      const blob = await api.waslatWorsh.downloadCommissionReceipt(commId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `commission_receipt_${commId}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert(err?.message || (isAr ? 'تعذر تنزيل إيصال السداد' : 'Could not download receipt'));
    } finally {
      setIsDownloadingCommReceipt(null);
    }
  };

  const handleCopyField = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleWithdrawBid = async (bidId: string) => {
    if (!confirm(isAr ? 'هل أنت متأكد من سحب هذا العرض؟' : 'Are you sure you want to withdraw this bid?')) return;
    setIsWithdrawingBid(bidId);
    try {
      await api.waslatWorsh.withdrawBid(bidId);
      setStatusMsg({ type: 'success', text: isAr ? 'تم سحب عرض السعر بنجاح.' : 'Bid withdrawn successfully.' });
      await loadMyBids();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || (isAr ? 'فشل سحب العرض' : 'Failed to withdraw bid') });
    } finally {
      setIsWithdrawingBid(null);
    }
  };

  const handleUpdateOperationStatus = async (rfqId: string, status: string, notes?: string) => {
    setIsUpdatingOpStatus(rfqId);
    try {
      await api.waslatWorsh.updateOperationStatus(rfqId, status, notes);
      setStatusMsg({ type: 'success', text: isAr ? 'تم تحديث الحالة التشغيلية لطلب القص بنجاح.' : 'Operation status updated successfully.' });
      await Promise.all([loadMyOperations(), loadData()]);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || (isAr ? 'فشل تحديث الحالة التشغيلية' : 'Failed to update operation status') });
    } finally {
      setIsUpdatingOpStatus(null);
    }
  };

  const checkEligibility = async () => {
    setIsCheckingEligibility(true);
    try {
      const res = await api.waslatWorsh.getEligibility();
      setEligibilityData(res);
      if (!res.is_provider_eligible && (res.is_requester_eligible || res.requester_subscription)) {
        setActiveSubTab('my_rfqs');
      }
      await loadData();
    } catch {
      await loadData();
    } finally {
      setIsCheckingEligibility(false);
    }
  };

  const loadSubscriptionPlans = async () => {
    try {
      const res = await api.waslatWorsh.getSubscriptionPlans();
      setAvailablePlans(res.plans || []);
      setPaymentInstructions(res.payment_instructions || null);
    } catch (err) {
      console.error('Failed loading plans in tab:', err);
    }
  };

  const handleBuyPackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentMsg(null);
    if (!transferRef.trim() || !receiptFile) {
      setPaymentMsg({ type: 'error', text: isAr ? 'يرجى إدخال مرجع التحويل وإرفاق صورة الإيصال' : 'Reference and receipt are required' });
      return;
    }
    setIsSubmittingPayment(true);
    try {
      const fd = new FormData();
      fd.append('product_type', 'waslat_worsh');
      fd.append('plan_code', selectedPlanCode);
      fd.append('payment_method', paymentMethod);
      fd.append('transfer_reference', transferRef.trim());
      fd.append('submitted_amount', String(submittedAmount));
      fd.append('receipt', receiptFile);

      const res = await api.waslatWorsh.submitPaymentRequest(fd);
      setPaymentMsg({ type: 'success', text: res.message || (isAr ? 'تم إرسال طلب السداد للاعتماد المالي' : 'Submitted for review') });
      await checkEligibility();
      setTimeout(() => {
        setIsBuyPackModalOpen(false);
        setPaymentMsg(null);
        setReceiptFile(null);
        setTransferRef('');
      }, 2000);
    } catch (err: any) {
      setPaymentMsg({ type: 'error', text: err?.message || (isAr ? 'فشل إرسال إثبات السداد' : 'Failed to submit') });
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  useEffect(() => {
    checkEligibility();
    loadSubscriptionPlans();

    // Fast polling every 5s for real-time cutting order arrival & instant status sync
    const interval = setInterval(() => {
      loadData(true);
    }, 5000);

    const onFocus = () => {
      loadData(true);
    };
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [selectedServiceFilter, rfqStatusFilter]);

  // Handlers
  const handleCreateRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingRfq(true);
    setStatusMsg(null);
    try {
      await api.waslatWorsh.createRfq({
        title: rfqTitle,
        service_type: rfqServiceType,
        target_quantity: Number(rfqQuantity),
        specifications: rfqSpecs,
        expected_delivery_date: rfqDeliveryDate,
        max_budget_per_piece: Number(rfqBudget),
        fabric_responsibility: rfqFabricResp,
      });
      setStatusMsg({
        type: 'success',
        text: isAr ? 'تم نشر طلب التشغيل في سوق منصة وصلة ورش بنجاح!' : 'RFQ published successfully!',
      });
      setIsCreateRfqModalOpen(false);
      setRfqTitle('');
      setRfqSpecs('');
      await loadData();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || (isAr ? 'فشل نشر الطلب' : 'Failed to publish RFQ'),
      });
    } finally {
      setIsSubmittingRfq(false);
    }
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRfq) return;
    setIsSubmittingBid(true);
    setStatusMsg(null);
    try {
      await api.waslatWorsh.submitBid(selectedRfq.id, {
        workshop_profile_id: bidWorkshopId,
        unit_rate: Number(bidUnitRate),
        promised_lead_days: Number(bidLeadDays),
        notes: bidNotes,
      });
      setStatusMsg({
        type: 'success',
        text: isAr ? 'تم تقديم عرض السعر للطلب بنجاح!' : 'Bid submitted successfully!',
      });
      setIsSubmitBidModalOpen(false);
      setBidNotes('');
      await loadData();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || (isAr ? 'فشل تقديم العرض' : 'Failed to submit bid'),
      });
    } finally {
      setIsSubmittingBid(false);
    }
  };

  const handleOpenReviewBids = async (rfq: Rfq) => {
    setSelectedRfq(rfq);
    try {
      const details = await api.waslatWorsh.getRfq(rfq.id);
      setSelectedRfqDetails(details);
    } catch {
      setSelectedRfqDetails(rfq);
    }
    setIsReviewBidsModalOpen(true);
  };

  const handleAcceptBid = async (rfqId: string, bidId: string) => {
    if (!confirm(isAr ? 'هل أنت متأكد من قبول هذا العرض وترسيته؟ سيتم تحويله تلقائياً إلى أمر تشغيل رسمي JobOrder واحتساب عمولة المنصة 3%.' : 'Award this bid? It will convert into an official JobOrder with a 3% platform commission.')) {
      return;
    }
    try {
      await api.waslatWorsh.acceptBid(rfqId, bidId);
      setStatusMsg({
        type: 'success',
        text: isAr ? 'تمت ترسية العرض وتحويله إلى أمر تشغيل رسمي JobOrder بنجاح!' : 'Bid awarded and converted to JobOrder!',
      });
      setIsReviewBidsModalOpen(false);
      await loadData();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || (isAr ? 'فشلت ترسية العرض' : 'Failed to award bid'),
      });
    }
  };

  const handleCreateWorkshop = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingWorkshop(true);
    setStatusMsg(null);
    try {
      await api.waslatWorsh.createWorkshop({
        workshop_name: wsName,
        specialty_type: wsSpecialty,
        active_machines_count: Number(wsMachines),
        daily_capacity_pieces: Number(wsDailyCapacity),
        governorate: wsGovernorate,
        city: wsCity,
        phone: wsPhone,
        contact_person: wsContactPerson,
      });
      setStatusMsg({
        type: 'success',
        text: isAr ? 'تم تسجيل ورشة التصنيع في دليل المنصة بنجاح!' : 'Workshop registered successfully!',
      });
      setIsCreateWorkshopModalOpen(false);
      setWsName('');
      setWsPhone('');
      await loadData();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || (isAr ? 'فشل تسجيل الورشة' : 'Failed to register workshop'),
      });
    } finally {
      setIsSubmittingWorkshop(false);
    }
  };

  const getServiceBadge = (type: string) => {
    switch (type) {
      case 'cutting':
        return <Badge variant="brand">{isAr ? 'قص للغير' : 'Cutting'}</Badge>;
      case 'sewing':
        return <Badge variant="neutral">{isAr ? 'خياطة وتجميع' : 'Sewing'}</Badge>;
      case 'embroidery':
        return <Badge variant="success">{isAr ? 'تطريز آلي' : 'Embroidery'}</Badge>;
      case 'printing':
        return <Badge variant="warning">{isAr ? 'طباعة سلك سكرين' : 'Printing'}</Badge>;
      default:
        return <Badge variant="brand">{isAr ? 'تصنيع كامل (CMT)' : 'Full CMT'}</Badge>;
    }
  };

  if (isCheckingEligibility) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4 min-h-[400px]">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm text-slate-500 font-medium">
          {isAr ? 'جاري التحقق من أهلية باقة المصنع لسوق وصلة ورش...' : 'Checking factory subscription entitlement for Waslat Worsh...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Enterprise Exclusivity Notice for Non-Enterprise Subscribers */}
      {!isEnterprise && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-slate-900/40 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm animate-fade-in">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-xs">
              <div className="font-bold flex items-center gap-2">
                <span>{isAr ? 'سوق وصلة ورش الصناعي لخدمات القص والتشغيل (وضع الاستعراض)' : 'Waslat Worsh Industrial Marketplace (Viewing Mode)'}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                  {isAr ? 'حصرية باقة المجموعات الصناعية الكبرى' : 'Enterprise Exclusive'}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAr
                  ? 'يمكنك تصفح الفرص والمواصفات الفنية للطلبات المطروحة. قبول الطلبات وتقديم عروض الأسعار محصور حصرياً في باقة المجموعات الصناعية الكبرى (Enterprise - 8,900 ج.م/شهرياً).'
                  : 'You can explore all RFQ opportunities. Bidding and contract acceptance is exclusively available to Enterprise tier subscribers (8,900 EGP/mo).'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsUpgradeModalOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
            >
              <Crown className="w-3.5 h-3.5 me-1.5" />
              {isAr ? 'ترقية المصنع لباقة 8,900 ج.م' : 'Upgrade to Enterprise'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsBuyPackModalOpen(true)}
              className="text-xs"
            >
              <Scissors className="w-3.5 h-3.5 me-1 text-rose-500" />
              {isAr ? 'باقة طالبي القص' : 'Requester Pack'}
            </Button>
          </div>
        </div>
      )}
      {/* Historical View Alert Banner if applicable */}
      {isViewingHistoryOnly && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-800 dark:text-amber-300 text-xs">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'أنت تتصفح سجلات طلباتك التاريخية في وضع القراءة فقط. للمشاركة وطرح طلبات جديدة أو تقديم عروض، يلزم ترقية الاشتراك لباقة Enterprise.'
                : 'You are viewing your historical records in read-only mode. Enterprise subscription is required for new participation.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => (onNavigateToSubscription ? onNavigateToSubscription() : (window.location.hash = '#/subscription'))}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              <Crown className="w-3.5 h-3.5 me-1" />
              <span>{isAr ? 'ترقية الآن' : 'Upgrade Now'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsViewingHistoryOnly(false)}>
              {isAr ? 'العودة لصفحة الميزة' : 'Back to Feature'}
            </Button>
          </div>
        </div>
      )}

      {/* Stage C.5 & P5: Requester Quota Strip & Progress */}
      {(eligibilityData?.requester_subscription || eligibilityData?.remaining_rfq_quota !== undefined || eligibilityData?.requester?.remaining_quota !== undefined) && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 border border-slate-700/80 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold shrink-0">
              <Scissors className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-300 font-medium">
                {isAr ? 'حصة باقة طلبات القص المتاحة للمستأجر (Waslat Worsh Quota):' : 'Waslat Worsh RFQ Quota:'}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
                <span className="text-white">
                  {isAr ? 'المتبقي:' : 'Remaining:'}{' '}
                  <strong className="text-emerald-400 font-mono text-base font-black">
                    {eligibilityData.requester_subscription?.remaining_rfq_count ?? eligibilityData.remaining_rfq_quota ?? eligibilityData.requester?.remaining_quota ?? 0}
                  </strong>
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-300 text-xs">
                  {isAr ? 'المستهلك:' : 'Consumed:'}{' '}
                  <span className="font-mono font-semibold text-slate-200">
                    {eligibilityData.requester_subscription?.consumed_rfq_count ?? 0}
                  </span>
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-300 text-xs">
                  {isAr ? 'الإجمالي:' : 'Allowed:'}{' '}
                  <span className="font-mono font-semibold text-slate-200">
                    {eligibilityData.requester_subscription?.allowed_rfq_count ?? (
                      (eligibilityData.requester_subscription?.consumed_rfq_count ?? 0) +
                      (eligibilityData.requester_subscription?.remaining_rfq_count ?? eligibilityData.remaining_rfq_quota ?? 0)
                    )}
                  </span>
                </span>
                {eligibilityData.requester_subscription?.expires_at && (
                  <>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-400 text-xs flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" />
                      {isAr ? 'صالحة حتى:' : 'Valid until:'}{' '}
                      <span className="font-mono text-slate-200">
                        {new Date(eligibilityData.requester_subscription.expires_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                      </span>
                    </span>
                  </>
                )}
              </div>
              {eligibilityData.requester_subscription?.allowed_rfq_count > 0 && (
                <div className="w-full max-w-xs bg-slate-700/60 rounded-full h-2 mt-2 overflow-hidden">
                  <div
                    className="bg-indigo-500 h-2 rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round(((eligibilityData.requester_subscription.consumed_rfq_count || 0) / eligibilityData.requester_subscription.allowed_rfq_count) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsBuyPackModalOpen(true)}
              className="border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/20 text-xs"
            >
              <Plus className="w-3.5 h-3.5 me-1" />
              <span>{isAr ? 'شحن باقة طلبات إضافية' : 'Buy Quota Pack'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* 1. Ultra-Modern Hero Header & Control Center */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#000000] via-[#180508] to-[#000000] text-white p-6 sm:p-8 shadow-2xl border border-[#7F1625]/40">
        {/* Ambient Glows */}
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-[#7F1625]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-64 h-64 bg-[#9E2A3B]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#7F1625]/30 text-[#ff8ba0] border border-[#7F1625]/50 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {isAr ? 'بورصة وصلة ورش الصناعية B2B' : 'Waslat Worsh B2B Hub'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-slate-300 border border-white/10">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                {isAr ? 'عقود موثقة وضمان جودة الحياكة والقص' : 'Certified Workshops Network'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-3">
              <Building2 className="w-7 h-7 text-[#E05265] shrink-0" />
              <span>{isAr ? 'منصة وصلة ورش (Waslat Worsh B2B)' : 'Waslat Worsh Industrial Marketplace'}</span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isAr
                ? 'سوق تبادل الطاقة الإنتاجية الفائضة بين مصانع الملابس، مشاغل الخياطة، وصالات القص المعتمدة، مع طرح طلبات التسعير (RFQ) وترسية العروض.'
                : 'Integrated B2B capacity exchange connecting garment brands with specialized workshops.'}
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {!isViewingHistoryOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingDraftRfq(null);
                    setIsCreateCuttingModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#7F1625] hover:bg-[#961b2c] text-white text-xs font-black shadow-lg shadow-[#7F1625]/35 transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                >
                  <Scissors className="w-4 h-4" />
                  <span>{isAr ? 'طرح طلب قص فني' : 'New Cutting RFQ'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCreateWorkshopModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold border border-white/15 backdrop-blur-md transition-all cursor-pointer"
                >
                  <Building2 className="w-4 h-4 text-sky-400" />
                  <span>{isAr ? 'تسجيل مشغل / ورشة' : 'Register Workshop'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold border border-white/15 backdrop-blur-md transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-3 border shadow-xs ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />}
            <span className="font-medium">{statusMsg.text}</span>
          </div>

          {statusMsg.type === 'success' && (
            <div className="flex items-center gap-2">
              {onNavigateToSubcontracting && (
                <button
                  type="button"
                  onClick={onNavigateToSubcontracting}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                >
                  <span>{isAr ? 'الانتقال للتشغيل للغير CMT' : 'Go to Subcontracting CMT'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
              {onNavigateToCutting && (
                <button
                  type="button"
                  onClick={onNavigateToCutting}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{isAr ? 'صالة القص' : 'Cutting Floor'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* P4 & P5: Workspace Counters (Provider vs Requester View) */}
      {eligibilityData?.is_provider_eligible === false ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card
            onClick={() => setActiveSubTab('my_rfqs')}
            className={`p-4 cursor-pointer transition-all border ${
              activeSubTab === 'my_rfqs'
                ? 'border-indigo-500/50 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'إجمالي طلباتي للقص' : 'My Total RFQs'}</span>
              <FolderKanban className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myRfqs.length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'كل طلبات القص المطروحة والمسودة' : 'All your cutting requests'}</span>
          </Card>

          <Card
            onClick={() => setActiveSubTab('my_rfqs')}
            className="p-4 cursor-pointer transition-all border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'عروض مستلمة للدراسة' : 'Received Bids'}</span>
              <DollarSign className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myRfqs.reduce((acc, r) => acc + (r.bids?.length || 0), 0)}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'عروض مقدمة من صالات القص' : 'Bids submitted by workshops'}</span>
          </Card>

          <Card
            onClick={() => setActiveSubTab('my_rfqs')}
            className="p-4 cursor-pointer transition-all border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'قيد التشغيل والتوريد' : 'In Execution'}</span>
              <Truck className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myRfqs.filter((r) => ['offer_selected', 'awarded', 'in_progress', 'delivered'].includes(r.status)).length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'طلبات تم اختيار عرضها وجاري تنفيذها' : 'Awarded work in execution'}</span>
          </Card>

          <Card
            onClick={() => setActiveSubTab('my_rfqs')}
            className="p-4 cursor-pointer transition-all border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'طلبات مكتملة ومستلمة' : 'Completed Requests'}</span>
              <CheckCircle2 className="w-4 h-4 text-primary" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myRfqs.filter((r) => r.status === 'completed').length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'طلبات تم استلام قطعها وإنهاؤها' : 'Delivered & finalized orders'}</span>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card
            onClick={() => setActiveSubTab('rfqs')}
            className={`p-4 cursor-pointer transition-all border ${
              activeSubTab === 'rfqs'
                ? 'border-indigo-500/50 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'الطلبات المتاحة للقص' : 'Available Cutting Requests'}</span>
              <Scissors className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {rfqs.filter((r) => r.status === 'open' || r.status === 'published').length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'جاهزة لتقديم عروض الأسعار' : 'Open for bidding'}</span>
          </Card>

          <Card
            onClick={() => {
              setActiveSubTab('my_bids');
              loadMyBids();
            }}
            className={`p-4 cursor-pointer transition-all border ${
              activeSubTab === 'my_bids'
                ? 'border-amber-500/50 bg-amber-50/20 dark:bg-amber-950/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'عروضي المقدمة' : 'My Submitted Offers'}</span>
              <DollarSign className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myBids.length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'عروض أسعار مرسلة للطلبات' : 'Offers submitted to RFQs'}</span>
          </Card>

          <Card
            onClick={() => {
              setActiveSubTab('my_operations');
              loadMyOperations();
            }}
            className={`p-4 cursor-pointer transition-all border ${
              activeSubTab === 'my_operations'
                ? 'border-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'عمليات التشغيل المسندة' : 'Selected Operations'}</span>
              <Truck className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myOperations.filter((op) => ['offer_selected', 'awarded', 'in_progress', 'delivered'].includes(op.status)).length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'طلبات فازت ورشتك بتنفيذها' : 'Awarded work in execution'}</span>
          </Card>

          <Card
            onClick={() => {
              setActiveSubTab('my_operations');
              loadMyOperations();
            }}
            className="p-4 cursor-pointer transition-all border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">{isAr ? 'العمليات المكتملة' : 'Completed Operations'}</span>
              <CheckCircle2 className="w-4 h-4 text-primary" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {myOperations.filter((op) => op.status === 'completed').length}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{isAr ? 'أوامر قص تم تسليمها بنجاح' : 'Delivered & finalized orders'}</span>
          </Card>
        </div>
      )}

      {/* 2. Sub-Tabs & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="p-1.5 bg-slate-100 dark:bg-[#0a0204] rounded-2xl border border-slate-200/80 dark:border-[#2d080e] flex items-center gap-1.5 overflow-x-auto shadow-inner text-xs font-bold w-fit">
          <button
            onClick={() => setActiveSubTab('my_rfqs')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeSubTab === 'my_rfqs'
                ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#180608]'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>{isAr ? 'طلباتي للقص' : 'My Requests'}</span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${activeSubTab === 'my_rfqs' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#22070c] text-slate-700 dark:text-slate-300'}`}>
              {myRfqs.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('rfqs')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeSubTab === 'rfqs'
                ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#180608]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>{isAr ? 'الطلبات المتاحة' : 'Available RFQs'}</span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${activeSubTab === 'rfqs' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#22070c] text-slate-700 dark:text-slate-300'}`}>
              {rfqs.length}
            </span>
          </button>

          {eligibilityData?.is_provider_eligible !== false && (
            <>
              <button
                onClick={() => {
                  setActiveSubTab('my_bids');
                  loadMyBids();
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  activeSubTab === 'my_bids'
                    ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#180608]'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>{isAr ? 'عروضي المقدمة' : 'My Bids'}</span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${activeSubTab === 'my_bids' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#22070c] text-slate-700 dark:text-slate-300'}`}>
                  {myBids.length}
                </span>
              </button>

              <button
                onClick={() => {
                  setActiveSubTab('my_operations');
                  loadMyOperations();
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  activeSubTab === 'my_operations'
                    ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#180608]'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>{isAr ? 'العمليات المسندة' : 'My Operations'}</span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${activeSubTab === 'my_operations' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#22070c] text-slate-700 dark:text-slate-300'}`}>
                  {myOperations.length}
                </span>
              </button>
            </>
          )}

          <button
            onClick={() => setActiveSubTab('workshops')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeSubTab === 'workshops'
                ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#180608]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'دليل الورش' : 'Workshops'}</span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${activeSubTab === 'workshops' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#22070c] text-slate-700 dark:text-slate-300'}`}>
              {workshops.length}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveSubTab('commissions');
              loadCommissions();
            }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeSubTab === 'commissions'
                ? 'bg-[#7F1625] text-white shadow-md shadow-[#7F1625]/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#180608]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isAr ? 'عمولات المنصة (إنستاباي)' : 'Commissions & InstaPay'}</span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${activeSubTab === 'commissions' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#22070c] text-slate-700 dark:text-slate-300'}`}>
              {commissions.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSubTab === 'rfqs' && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setRfqStatusFilter('all')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  rfqStatusFilter === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isAr ? 'الكل' : 'All'}
              </button>
              <button
                type="button"
                onClick={() => setRfqStatusFilter('published')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  rfqStatusFilter === 'published'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isAr ? 'السوق النشط' : 'Active Market'}
              </button>
              <button
                type="button"
                onClick={() => setRfqStatusFilter('drafts')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  rfqStatusFilter === 'drafts'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isAr ? 'مسوداتي الخاصة' : 'My Drafts'}
              </button>
            </div>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'بحث في الطلبات أو الورش...' : 'Search...'}
              className="ps-8 pe-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-48 text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={selectedServiceFilter}
            onChange={(e) => setSelectedServiceFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-1.5 px-3 text-xs text-slate-900 dark:text-white"
          >
            <option value="all">{isAr ? 'جميع التخصصات' : 'All Specialties'}</option>
            <option value="full_cmt">{isAr ? 'تصنيع كامل (CMT)' : 'Full CMT'}</option>
            <option value="sewing">{isAr ? 'خياطة وتجميع' : 'Sewing'}</option>
            <option value="cutting">{isAr ? 'قص للغير' : 'Cutting'}</option>
            <option value="embroidery">{isAr ? 'تطريز آلي' : 'Embroidery'}</option>
            <option value="printing">{isAr ? 'طباعة سلك سكرين' : 'Printing'}</option>
          </select>
        </div>
      </div>

      {/* 3. Operational Integrity Banner */}
      <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <Sparkles className="w-4 h-4 text-primary shrink-0" />
          <span>
            {isAr
              ? 'الترسية المباشرة: قبول أي عرض يحوله تلقائياً إلى أمر تشغيل رسمي JobOrder داخل حسابك مع عزل أمانات الأقمشة وعمولة منصة 3% فقط.'
              : 'Seamless ERP Conversion: Awarding a bid generates an isolated JobOrder under your CMT custody ledger (3% commission).'}
          </span>
        </div>
      </div>

      {/* 4. P5: MY CUTTING REQUESTS (REQUESTER MINI DASHBOARD VIEW) */}
      {activeSubTab === 'my_rfqs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0f1523]/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-indigo-500" />
                <span>{isAr ? 'طلبات القص الخاصة بي ومتابعة العروض' : 'My Cutting Requests & Offer Tracking'}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'استعرض جميع طلباتك، قارن عروض الأسعار المقدمة، وأدر الترسية والتسليم النهائي.'
                  : 'Track your cutting RFQs, review incoming bids, and manage awards and final deliveries.'}
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingDraftRfq(null);
                setIsCreateCuttingModalOpen(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <Scissors className="w-3.5 h-3.5 me-1.5" />
              <span>{isAr ? 'طرح طلب قص فني جديد' : 'New Cutting RFQ'}</span>
            </Button>
          </div>

          {myRfqs.length === 0 ? (
            <Card className="p-12 text-center text-slate-400 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800">
              <FolderKanban className="w-12 h-12 mx-auto mb-3 opacity-30 text-indigo-500" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'لم تقم بطرح أي طلبات قص بعد' : 'No cutting requests created yet'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {isAr
                  ? 'اطرح طلب قص جديد لموديلاتك بدقة لاستقبال عروض الأسعار من صالات القص المعتمدة.'
                  : 'Post a new cutting request with technical specifications to receive quotes from verified workshops.'}
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingDraftRfq(null);
                  setIsCreateCuttingModalOpen(true);
                }}
                className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Scissors className="w-3.5 h-3.5 me-1.5" />
                {isAr ? 'طرح أول طلب قص فني' : 'Create First Cutting RFQ'}
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myRfqs.map((rfq) => {
                const bidsCount = rfq.bids_count ?? (rfq.bids?.length || 0);
                const isDelivered = rfq.status === 'delivered';
                const isAwarded = ['offer_selected', 'awarded', 'in_progress', 'delivered', 'completed'].includes(rfq.status);
                const winningBid = rfq.bids?.find((b: any) => b.status === 'accepted' || b.is_selected);

                return (
                  <Card
                    key={rfq.id}
                    className="p-4 sm:p-5 flex flex-col justify-between bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all rounded-2xl shadow-xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1">
                              {rfq.title}
                            </h3>
                          </div>
                          <span className="text-[11px] font-mono text-slate-400 mt-0.5 block">
                            #{rfq.rfq_number || rfq.id.slice(0, 8)} •{' '}
                            {new Date(rfq.created_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                          </span>
                        </div>

                        {/* Status Badge */}
                        <div>
                          {rfq.status === 'draft' && (
                            <Badge variant="neutral" className="text-[10px]">
                              {isAr ? 'مسودة خاصة' : 'Draft'}
                            </Badge>
                          )}
                          {(rfq.status === 'open' || rfq.status === 'published') && (
                            <Badge variant="info" className="text-[10px]">
                              {isAr ? 'منشور بالسوق' : 'Published'}
                            </Badge>
                          )}
                          {(rfq.status === 'offer_selected' || rfq.status === 'awarded') && (
                            <Badge variant="warning" className="text-[10px]">
                              {isAr ? 'تم اختيار العرض' : 'Offer Selected'}
                            </Badge>
                          )}
                          {rfq.status === 'in_progress' && (
                            <Badge variant="purple" className="text-[10px]">
                              {isAr ? 'جاري التشغيل والقص' : 'In Progress'}
                            </Badge>
                          )}
                          {rfq.status === 'delivered' && (
                            <Badge variant="success" className="text-[10px]">
                              {isAr ? 'تم التوريد والتسليم' : 'Delivered'}
                            </Badge>
                          )}
                          {rfq.status === 'completed' && (
                            <Badge variant="success" className="text-[10px]">
                              {isAr ? 'مكتمل ومغلق' : 'Completed'}
                            </Badge>
                          )}
                          {rfq.status === 'cancelled' && (
                            <Badge variant="danger" className="text-[10px]">
                              {isAr ? 'ملغي' : 'Cancelled'}
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Specs */}
                      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-[11px] text-slate-600 dark:text-slate-400">
                        <div>
                          <span className="text-slate-400 block text-[10px]">{isAr ? 'الكمية المطلوبة' : 'Quantity'}</span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono">
                            {Number(rfq.target_quantity).toLocaleString()} {isAr ? 'قطعة' : 'pcs'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">{isAr ? 'نوع القماش' : 'Fabric Type'}</span>
                          <span className="font-bold text-slate-900 dark:text-white line-clamp-1">
                            {rfq.fabric_type || (isAr ? 'حسب المواصفات' : 'As per specs')}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">{isAr ? 'موعد التسليم المطلوب' : 'Target Date'}</span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono">
                            {rfq.delivery_target_date || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">{isAr ? 'العروض المستلمة' : 'Bids Received'}</span>
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                            {bidsCount} {isAr ? 'عرض' : 'bids'}
                          </span>
                        </div>
                      </div>

                      {/* Awarded Info if offer is selected */}
                      {isAwarded && (
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-emerald-500" />
                            <span>
                              {isAr ? 'الورشة المنفذة:' : 'Workshop:'}{' '}
                              <strong>{winningBid?.workshop?.workshop_name || (isAr ? 'ورشة معتمدة' : 'Verified Workshop')}</strong>
                            </span>
                          </div>
                          {winningBid?.unit_rate && (
                            <span className="font-mono font-bold">
                              {winningBid.unit_rate} {isAr ? 'ج.م/قطعة' : 'EGP/pc'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedCuttingRfq(rfq);
                          setIsCuttingDetailsModalOpen(true);
                        }}
                        className="text-xs"
                      >
                        <Eye className="w-3.5 h-3.5 me-1 text-slate-500" />
                        <span>{isAr ? 'تفاصيل الطلب والعروض' : 'Details & Bids'}</span>
                        {bidsCount > 0 && (
                          <span className="ms-1.5 px-1.5 py-0.2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full font-mono font-bold text-[10px]">
                            {bidsCount}
                          </span>
                        )}
                      </Button>

                      <div className="flex items-center gap-2">
                        {rfq.status === 'draft' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingDraftRfq(rfq);
                                setIsCreateCuttingModalOpen(true);
                              }}
                              className="text-xs"
                            >
                              {isAr ? 'تعديل' : 'Edit'}
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={async () => {
                                try {
                                  await api.waslatWorsh.publishRfq(rfq.id, { accept_terms: true });
                                  setStatusMsg({
                                    type: 'success',
                                    text: isAr ? 'تم نشر طلب القص في السوق بنجاح!' : 'Cutting RFQ published!',
                                  });
                                  await loadData();
                                } catch (err: any) {
                                  setStatusMsg({ type: 'error', text: err?.message || 'فشل النشر' });
                                }
                              }}
                              className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                            >
                              {isAr ? 'نشر في السوق' : 'Publish'}
                            </Button>
                          </>
                        )}

                        {isDelivered && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleUpdateOperationStatus(rfq.id, 'completed')}
                            disabled={isUpdatingOpStatus === rfq.id}
                            className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تأكيد استلام الطلب وإنهاء العملية' : 'Confirm Delivery & Complete'}</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. RFQs TAB CONTENT */}
      {activeSubTab === 'rfqs' && (
        <div className="space-y-4">
          {/* Subtoolbar with dismissed toggle */}
          {dismissedRfqIds.length > 0 && (
            <div className="flex items-center justify-between px-2 text-xs text-slate-500">
              <span>
                {isAr ? `يوجد ${dismissedRfqIds.length} طلبات تم تجاهلها أو استبعادها` : `${dismissedRfqIds.length} dismissed RFQs`}
              </span>
              <button
                type="button"
                onClick={() => setShowDismissedRfqs(!showDismissedRfqs)}
                className="text-primary hover:underline font-medium cursor-pointer"
              >
                {showDismissedRfqs
                  ? (isAr ? 'إخفاء الطلبات المستبعدة' : 'Hide dismissed RFQs')
                  : (isAr ? 'إظهار الطلبات المستبعدة' : 'Show dismissed RFQs')}
              </button>
            </div>
          )}

          {rfqs.filter((r) => showDismissedRfqs || !dismissedRfqIds.includes(r.id)).length === 0 ? (
            <Card className="p-12 text-center text-slate-400 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800">
              <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30 text-primary" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'لا توجد طلبات تشغيل مطروحة حالياً' : 'No active RFQs found'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {isAr ? 'كن أول من يطرح طلب تشغيل لاستقبال عروض الأسعار من الورش.' : 'Be the first to publish an RFQ.'}
              </p>
              <Button variant="primary" size="sm" onClick={() => setIsCreateRfqModalOpen(true)} className="mt-4">
                <Plus className="w-3.5 h-3.5 me-1.5" />
                {isAr ? 'طرح طلب تشغيل جديد' : 'Publish New RFQ'}
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rfqs
                .filter((r) => showDismissedRfqs || !dismissedRfqIds.includes(r.id))
                .map((rfq) => {
                  const isDismissed = dismissedRfqIds.includes(rfq.id);
                  return (
                    <Card
                      key={rfq.id}
                      className={`p-5 bg-white dark:bg-[#0f1523]/90 border space-y-4 flex flex-col justify-between transition-all ${
                        isDismissed
                          ? 'opacity-60 border-dashed border-slate-300 dark:border-slate-700'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] font-bold text-primary">
                                {rfq.rfq_number}
                              </span>
                              {getServiceBadge(rfq.service_type)}
                              <Badge
                                variant={
                                  rfq.status === 'draft'
                                    ? 'neutral'
                                    : (rfq.status === 'open' || rfq.status === 'published')
                                    ? 'success'
                                    : rfq.status === 'cancelled'
                                    ? 'danger'
                                    : 'brand'
                                }
                                className="text-[10px]"
                              >
                                {rfq.status === 'draft'
                                  ? (isAr ? 'مسودة خاصة' : 'Draft')
                                  : (rfq.status === 'open' || rfq.status === 'published')
                                  ? (isAr ? 'مفتوح للعروض' : 'Open')
                                  : rfq.status === 'cancelled'
                                  ? (isAr ? 'ملغي' : 'Cancelled')
                                  : (isAr ? 'تمت الترسية' : 'Awarded')}
                              </Badge>
                              {rfq.is_owner && (
                                <span className="text-[10px] bg-primary/10 text-primary font-bold px-1.5 py-0.5 rounded">
                                  {isAr ? 'طلبي' : 'Mine'}
                                </span>
                              )}
                              {isDismissed && (
                                <span className="text-[10px] bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold px-1.5 py-0.5 rounded">
                                  {isAr ? 'مستبعد' : 'Dismissed'}
                                </span>
                              )}
                            </div>
                            <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                              {rfq.title}
                            </h3>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                          {rfq.specifications}
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] pt-3 border-t border-slate-100 dark:border-slate-800 text-slate-500">
                          <div>
                            <span className="block text-slate-400">{isAr ? 'الكمية المطلوبة' : 'Quantity'}</span>
                            <span className="font-bold text-slate-900 dark:text-white font-mono">
                              {rfq.target_quantity.toLocaleString()} {isAr ? 'قطعة' : 'pcs'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-slate-400">{isAr ? 'الموعد الأقصى' : 'Deadline'}</span>
                            <span className="font-bold text-slate-900 dark:text-white font-mono">
                              {formatArabicDate(rfq.expected_delivery_date, isAr)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-slate-400">{isAr ? 'الميزانية التقديرية' : 'Max Budget'}</span>
                            <span className="font-bold text-slate-900 dark:text-white font-mono">
                              {rfq.max_budget_per_piece ? `${rfq.max_budget_per_piece} ${isAr ? 'ج.م' : 'EGP'}` : (isAr ? 'تفاوض حر' : 'Open')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{rfq.bids ? rfq.bids.length : 0} {isAr ? 'عروض مقدمة' : 'Bids'}</span>
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedCuttingRfq(rfq);
                              setIsCuttingDetailsModalOpen(true);
                            }}
                            className="text-xs"
                          >
                            <Eye className="w-3.5 h-3.5 me-1 text-primary" />
                            {isAr ? 'المواصفات' : 'Specs'}
                          </Button>

                          {rfq.status === 'draft' && rfq.is_owner ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingDraftRfq(rfq);
                                  setIsCreateCuttingModalOpen(true);
                                }}
                                className="text-xs"
                              >
                                {isAr ? 'تعديل' : 'Edit'}
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={async () => {
                                  try {
                                    await api.waslatWorsh.publishRfq(rfq.id, { accept_terms: true });
                                    setStatusMsg({
                                      type: 'success',
                                      text: isAr ? 'تم نشر الطلب في السوق بنجاح!' : 'Published successfully!',
                                    });
                                    await loadData();
                                  } catch (err: any) {
                                    setStatusMsg({ type: 'error', text: err.message || 'فشل النشر' });
                                  }
                                }}
                                className="text-xs"
                              >
                                {isAr ? 'نشر' : 'Publish'}
                              </Button>
                            </>
                          ) : (
                            <>
                              {rfq.is_owner && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenReviewBids(rfq)}
                                  className="text-xs"
                                >
                                  {isAr ? 'العروض' : 'Bids'}
                                </Button>
                              )}

                              {!rfq.is_owner && (rfq.status === 'open' || rfq.status === 'published') && (
                                <>
                                  {isDismissed ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleRestoreRfq(rfq.id)}
                                      className="text-xs text-slate-500 hover:text-slate-800"
                                      title={isAr ? 'إلغاء الاستبعاد واستعادة الطلب' : 'Restore RFQ'}
                                    >
                                      {isAr ? 'استعادة' : 'Restore'}
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleDismissRfq(rfq.id)}
                                      className="text-xs text-rose-600 hover:text-rose-700 hover:border-rose-300"
                                      title={isAr ? 'استبعاد وتجاهل الطلب' : 'Dismiss this RFQ'}
                                    >
                                      <XCircle className="w-3.5 h-3.5 me-1 text-rose-500" />
                                      {isAr ? 'رفض / تجاهل' : 'Dismiss'}
                                    </Button>
                                  )}

                                  {isEnterprise ? (
                                    <div className="flex items-center gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        disabled={isDirectAcceptingId === rfq.id}
                                        onClick={() => handleDirectAccept(rfq)}
                                        className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                                        title={isAr ? 'قبول الطلب فوراً وتخصيصه لمصنعك والبدء في التشغيل' : 'Accept immediately as VIP Enterprise'}
                                      >
                                        <Check className="w-3.5 h-3.5 me-1" />
                                        {isDirectAcceptingId === rfq.id
                                          ? (isAr ? 'جاري القبول...' : 'Accepting...')
                                          : (isAr ? 'قبول وتشغيل فوراً (VIP)' : 'Accept Directly (VIP)')}
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          setSelectedRfq(rfq);
                                          setIsSubmitBidModalOpen(true);
                                        }}
                                        className="text-xs border-emerald-600/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 font-medium"
                                        title={isAr ? 'تقديم عرض سعر ومهلة تسليم مخصصة' : 'Submit custom bid'}
                                      >
                                        <Scissors className="w-3.5 h-3.5 me-1" />
                                        {isAr ? 'عرض مخصص' : 'Custom Bid'}
                                      </Button>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setIsUpgradeModalOpen(true)}
                                      className="text-xs border-amber-500/60 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 font-bold"
                                    >
                                      <Lock className="w-3.5 h-3.5 me-1 text-amber-500" />
                                      {isAr ? '🔒 متاح لباقة Enterprise (8,900 ج.م)' : '🔒 Enterprise Only (8,900 EGP)'}
                                    </Button>
                                  )}
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* 5. WORKSHOP DIRECTORY CONTENT */}
      {activeSubTab === 'workshops' && (
        <div className="space-y-4">
          {eligibilityData?.provider?.is_eligible === false && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  {isAr
                    ? 'تسجيل صالات القص وتقديم عروض الأسعار محصور حصرياً في مصانع الملابس المشتركة في باقة Enterprise والموثقة إدارياً.'
                    : 'Registering cutting workshops and submitting bids is exclusive to verified Enterprise apparel factories.'}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => (onNavigateToSubscription ? onNavigateToSubscription() : (window.location.hash = '#/subscription'))}
                className="border-amber-500 text-amber-400 hover:bg-amber-500/10 text-xs shrink-0"
              >
                {isAr ? 'ترقية لباقة Enterprise' : 'Upgrade to Enterprise'}
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workshops.map((ws) => (
            <Card
              key={ws.id}
              className="p-5 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        {ws.workshop_name}
                      </h3>
                      {ws.is_verified && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {getServiceBadge(ws.specialty_type)}
                      <div className="flex items-center gap-1 text-xs font-bold text-amber-500 font-mono">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>{ws.rating_average}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2 text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{ws.governorate} {ws.city ? `• ${ws.city}` : ''}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{ws.contact_person}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{ws.phone}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-3 border-t border-slate-100 dark:border-slate-800 text-slate-500">
                  <div>
                    <span className="block text-slate-400">{isAr ? 'عدد الماكينات' : 'Machines'}</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">{ws.active_machines_count} {isAr ? 'ماكينة' : 'units'}</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">{isAr ? 'الطاقة اليومية' : 'Daily Output'}</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">{ws.daily_capacity_pieces} {isAr ? 'قطعة/يوم' : 'pcs/day'}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>{ws.completed_jobs_count} {isAr ? 'أمر منجز بنجاح' : 'jobs completed'}</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{isAr ? 'ورشة جاهزة للتشغيل' : 'Ready'}</span>
              </div>
            </Card>
          ))}
          </div>
        </div>
      )}

      {/* P4: SUB-TAB: MY SUBMITTED OFFERS */}
      {activeSubTab === 'my_bids' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-amber-500" />
              <span>{isAr ? 'عروض الأسعار المقدمة من مصنعي' : 'My Submitted Cutting Offers'}</span>
            </h2>
            <Button size="sm" variant="outline" onClick={loadMyBids} disabled={isMyBidsLoading}>
              <RefreshCw className={`w-3.5 h-3.5 me-1.5 ${isMyBidsLoading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </Button>
          </div>

          {isMyBidsLoading ? (
            <div className="py-16 text-center text-slate-400">
              <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs">{isAr ? 'جارِ جلب عروض الأسعار...' : 'Loading offers...'}</p>
            </div>
          ) : myBids.length === 0 ? (
            <Card className="p-12 text-center text-slate-400 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800">
              <DollarSign className="w-12 h-12 mx-auto mb-3 opacity-30 text-amber-500" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'لم تقدم أي عروض أسعار بعد.' : 'No bids submitted yet.'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {isAr ? 'تصفح طلبات القص المفتوحة في السوق وقدم عروض أسعار منافسة.' : 'Browse active cutting requests and submit competitive bids.'}
              </p>
              <Button variant="primary" size="sm" onClick={() => setActiveSubTab('rfqs')} className="mt-4">
                <Scissors className="w-3.5 h-3.5 me-1.5" />
                {isAr ? 'تصفح طلبات القص المتاحة' : 'Browse Available Requests'}
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBids.map((bid) => (
                <Card
                  key={bid.id}
                  className="p-5 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-primary">
                          {bid.rfq_number || 'RFQ'}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                          {bid.rfq_title}
                        </h3>
                      </div>
                      <Badge
                        variant={
                          bid.is_winner
                            ? 'success'
                            : bid.lost_to_another
                            ? 'danger'
                            : bid.status === 'withdrawn'
                            ? 'neutral'
                            : 'warning'
                        }
                      >
                        {bid.is_winner
                          ? (isAr ? 'عرض فائز (تمت الترسية)' : 'Winning Bid')
                          : bid.lost_to_another
                          ? (isAr ? 'تم اختيار عرض آخر' : 'Lost to Another')
                          : bid.status === 'withdrawn'
                          ? (isAr ? 'مسحوب' : 'Withdrawn')
                          : (isAr ? 'قيد المراجعة' : 'Under Review')}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-slate-400 block text-[10px]">{isAr ? 'سعر القطعة المعروض:' : 'Unit Rate:'}</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                          {bid.unit_rate} {isAr ? 'ج.م' : 'EGP'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">{isAr ? 'إجمالي العرض التقديري:' : 'Total Amount:'}</span>
                        <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">
                          {bid.total_amount?.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">{isAr ? 'مدة التوريد المتعهد بها:' : 'Lead Days:'}</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300 font-mono">
                          {bid.promised_lead_days} {isAr ? 'أيام' : 'days'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">{isAr ? 'الورشة التابعة:' : 'Workshop:'}</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {bid.workshop_name || '-'}
                        </span>
                      </div>
                    </div>

                    {bid.notes && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/40 p-2 rounded-lg line-clamp-2">
                        {bid.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 font-mono">
                      {isAr ? 'تاريخ التقديم: ' : 'Submitted: '}{bid.created_at ? new Date(bid.created_at).toLocaleDateString() : ''}
                    </span>

                    {bid.can_withdraw && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleWithdrawBid(bid.id)}
                        disabled={isWithdrawingBid === bid.id}
                        className="text-xs text-rose-600 hover:text-rose-700 hover:border-rose-300"
                      >
                        <XCircle className="w-3.5 h-3.5 me-1" />
                        <span>{isWithdrawingBid === bid.id ? (isAr ? 'جارِ السحب...' : 'Withdrawing...') : (isAr ? 'سحب العرض' : 'Withdraw')}</span>
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* P4: SUB-TAB: SELECTED OPERATIONS */}
      {activeSubTab === 'my_operations' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-500" />
              <span>{isAr ? 'عمليات التشغيل والقص المسندة لمصنعي' : 'Awarded Operations & Cutting Work'}</span>
            </h2>
            <Button size="sm" variant="outline" onClick={loadMyOperations} disabled={isMyOperationsLoading}>
              <RefreshCw className={`w-3.5 h-3.5 me-1.5 ${isMyOperationsLoading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </Button>
          </div>

          {isMyOperationsLoading ? (
            <div className="py-16 text-center text-slate-400">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs">{isAr ? 'جارِ جلب العمليات التشغيلية...' : 'Loading operations...'}</p>
            </div>
          ) : myOperations.length === 0 ? (
            <Card className="p-12 text-center text-slate-400 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800">
              <Truck className="w-12 h-12 mx-auto mb-3 opacity-30 text-emerald-500" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'لا توجد عمليات تشغيل مسندة لورشتك حالياً.' : 'No active awarded operations.'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {isAr ? 'عند اختيار أحد عروضك من قبل صاحب الطلب، ستظهر العملية هنا لمتابعة مراحل التشغيل والتسليم.' : 'When a requester selects your offer, the cutting job order will appear here.'}
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {myOperations.map((op) => (
                <Card
                  key={op.id}
                  className="p-5 bg-white dark:bg-[#0f1523]/90 border border-slate-200 dark:border-slate-800 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-primary">{op.rfq_number}</span>
                        <Badge
                          variant={
                            op.status === 'completed'
                              ? 'success'
                              : op.status === 'delivered'
                              ? 'brand'
                              : op.status === 'in_progress'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {op.status === 'completed'
                            ? (isAr ? 'مكتمل ومؤكد' : 'Completed')
                            : op.status === 'delivered'
                            ? (isAr ? 'تم تسليم القص' : 'Delivered')
                            : op.status === 'in_progress'
                            ? (isAr ? 'قيد التشغيل والقص' : 'In Progress')
                            : (isAr ? 'تم اختيار العرض' : 'Offer Selected')}
                        </Badge>
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">{op.title}</h3>
                    </div>

                    <div className="text-end font-mono">
                      <span className="text-xs text-slate-400 block">{isAr ? 'القيمة المتفق عليها:' : 'Agreed Total:'}</span>
                      <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                        {op.agreed_total_price?.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-normal">
                        ({op.unit_rate} {isAr ? 'ج.م / قطعة' : 'EGP / pc'})
                      </span>
                    </div>
                  </div>

                  {/* Operation Details */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'الكمية المطلوبة' : 'Quantity'}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {op.target_quantity?.toLocaleString()} {isAr ? 'قطعة' : 'pcs'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'موعد التسليم المتعهد به' : 'Deadline'}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {op.expected_delivery_date || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'موقع الاستلام' : 'Pickup'}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {op.logistics_summary?.pickup_governorate || '-'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'الورشة المنفذة' : 'Workshop'}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {op.workshop_name || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Operational Status Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs text-slate-500">
                      {op.status === 'offer_selected' || op.status === 'awarded' ? (
                        <span className="text-amber-500 font-bold">{isAr ? 'الخطوة التالية: بدء التشغيل الفعلي واستلام الخامات' : 'Next: Start processing & fabric receipt'}</span>
                      ) : op.status === 'in_progress' ? (
                        <span className="text-indigo-500 font-bold">{isAr ? 'الخطوة التالية: إتمام القص وتسجيل التسليم' : 'Next: Complete cutting & mark delivered'}</span>
                      ) : op.status === 'delivered' ? (
                        <span className="text-emerald-500 font-bold">{isAr ? 'تم التسليم: بانتظار فحص صاحب الطلب وتأكيد الاستلام النهائي' : 'Delivered: Waiting for requester sign-off'}</span>
                      ) : (
                        <span className="text-slate-400 font-bold">{isAr ? 'العملية مكتملة ومغلقة بنجاح' : 'Order completed and finalized'}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {(op.status === 'offer_selected' || op.status === 'awarded') && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleUpdateOperationStatus(op.id, 'in_progress')}
                          disabled={isUpdatingOpStatus === op.id}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        >
                          <Scissors className="w-3.5 h-3.5 me-1" />
                          <span>{isUpdatingOpStatus === op.id ? (isAr ? 'جارِ التحديث...' : 'Updating...') : (isAr ? 'بدء التشغيل والقص' : 'Start Cutting')}</span>
                        </Button>
                      )}

                      {op.status === 'in_progress' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleUpdateOperationStatus(op.id, 'delivered')}
                          disabled={isUpdatingOpStatus === op.id}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                          <Truck className="w-3.5 h-3.5 me-1" />
                          <span>{isUpdatingOpStatus === op.id ? (isAr ? 'جارِ التسجيل...' : 'Recording...') : (isAr ? 'تسجيل تسليم القص' : 'Mark Delivered')}</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* P5: Waslat Worsh Marketplace Commissions & InstaPay Settlement */}
      {activeSubTab === 'commissions' && (
        <div className="space-y-6">
          {/* Header & Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#7F1625]" />
                <span>{isAr ? 'عمولات منصة وصلة ورش والتحويل عبر إنستاباي' : 'Waslat Worsh Commissions & InstaPay Settlement'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isAr
                  ? 'يتم احتساب عمولة قدرها 3% لطالب التشغيل و3% لمنفذ التشغيل على القيمة الإجمالية للطلب عند الترسية.'
                  : 'A 3% commission is calculated for both requester and workshop on gross order value upon award.'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadCommissions}
              disabled={isCommissionsLoading}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCommissionsLoading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </Button>
          </div>

          {/* InstaPay Official Receiving Details Card */}
          <Card className="p-4 sm:p-5 border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-slate-900/5 to-transparent dark:from-amber-500/10 dark:via-slate-900/40">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="warning" className="text-[10px] font-bold">
                    {isAr ? 'بيانات التحويل الرسمي المعتمد' : 'Official InstaPay Settlement'}
                  </Badge>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {commissionInstructions?.provider_name || 'InstaPay / البنك المركزي المصري'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{isAr ? 'معرّف إنستاباي (IPA):' : 'InstaPay IPA:'}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-amber-400">
                      {commissionInstructions?.instapay_id || 'instapay@garmentos.com'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyField(commissionInstructions?.instapay_id || 'instapay@garmentos.com', 'ipa')}
                      className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors text-slate-500 hover:text-amber-500"
                      title={isAr ? 'نسخ المعرف' : 'Copy IPA'}
                    >
                      {copiedField === 'ipa' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{isAr ? 'اسم المستلم:' : 'Account Name:'}</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {commissionInstructions?.account_name || 'شركة جارمنت أو إس لتقنية المعلومات'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t md:border-t-0 md:border-s border-slate-200 dark:border-slate-800 pt-3 md:pt-0 md:ps-4 max-w-sm">
                <div className="font-bold text-slate-700 dark:text-slate-200 mb-1">{isAr ? 'خطوات السداد:' : 'Payment Steps:'}</div>
                <ol className="list-decimal list-inside space-y-0.5 leading-relaxed">
                  <li>{isAr ? 'حوّل مبلغ العمولة المحدد بدقة عبر تطبيق إنستاباي' : 'Transfer exact commission amount via InstaPay'}</li>
                  <li>{isAr ? 'احتفظ بلقطة شاشة أو إيصال السداد والرقم المرجعي' : 'Save receipt screenshot and reference number'}</li>
                  <li>{isAr ? 'اضغط "سداد عبر إنستاباي" وارفع الإيصال للاعتماد' : 'Click "Pay via InstaPay" and submit receipt'}</li>
                </ol>
              </div>
            </div>
          </Card>

          {/* Summary Metric Cards */}
          {commissionSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <span className="text-[11px] font-bold text-slate-500 block">{isAr ? 'إجمالي العمولات المستحقة' : 'Total Commissions'}</span>
                <span className="text-xl font-black text-slate-900 dark:text-white mt-1 block font-mono">
                  {Number(commissionSummary.total_commission_amount || 0).toLocaleString()} <span className="text-xs font-normal">ج.م</span>
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{commissionSummary.total_count || 0} {isAr ? 'معاملة مسجلة' : 'records'}</span>
              </div>
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5">
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 block">{isAr ? 'بانتظار السداد' : 'Pending Payment'}</span>
                <span className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 block font-mono">
                  {Number(commissionSummary.pending_amount || 0).toLocaleString()} <span className="text-xs font-normal">ج.م</span>
                </span>
                <span className="text-[10px] text-amber-500/80 block mt-0.5">{commissionSummary.pending_count || 0} {isAr ? 'بانتظار التحويل' : 'pending'}</span>
              </div>
              <div className="p-3.5 rounded-xl border border-sky-500/30 bg-sky-500/5">
                <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 block">{isAr ? 'قيد مراجعة الإدارة' : 'Under Review'}</span>
                <span className="text-xl font-black text-sky-600 dark:text-sky-400 mt-1 block font-mono">
                  {Number(commissionSummary.submitted_amount || 0).toLocaleString()} <span className="text-xs font-normal">ج.م</span>
                </span>
                <span className="text-[10px] text-sky-500/80 block mt-0.5">{commissionSummary.submitted_count || 0} {isAr ? 'تم رفع الإثبات' : 'submitted'}</span>
              </div>
              <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block">{isAr ? 'معتمد ومسدد' : 'Verified & Paid'}</span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block font-mono">
                  {Number(commissionSummary.paid_amount || 0).toLocaleString()} <span className="text-xs font-normal">ج.م</span>
                </span>
                <span className="text-[10px] text-emerald-500/80 block mt-0.5">{commissionSummary.paid_count || 0} {isAr ? 'معاملة معتمدة' : 'approved'}</span>
              </div>
            </div>
          )}

          {/* Commissions List */}
          {isCommissionsLoading ? (
            <div className="p-12 text-center text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#7F1625]" />
              <p className="text-xs font-semibold">{isAr ? 'جارِ تحميل سجل العمولات المستحقة...' : 'Loading commission records...'}</p>
            </div>
          ) : commissions.length === 0 ? (
            <Card className="p-12 text-center">
              <ShieldCheck className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm mb-1">
                {isAr ? 'لا توجد عمولات مستحقة حالياً' : 'No commission obligations yet'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {isAr
                  ? 'يتم احتساب العمولات تلقائياً عند قبول طلبات التشغيل وترسيتها بنجاح بين طالبي التشغيل وورش القص.'
                  : 'Commissions are automatically calculated when RFQs are awarded between parties.'}
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {commissions.map((comm) => {
                const isPaid = comm.status === 'paid';
                const isSubmitted = comm.status === 'payment_submitted' || comm.status === 'under_review';
                const isRejected = comm.status === 'rejected';
                const isPending = comm.status === 'pending';
                const isProvisional = comm.status === 'provisional';
                const isCancelled = comm.status === 'cancelled';
                const isWaived = comm.status === 'waived';
                const latestSub = comm.latest_submission || (comm.submissions && comm.submissions[0]);

                return (
                  <Card key={comm.id} className="p-4 sm:p-5 transition-all hover:border-[#7F1625]/40">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      {/* Left: Info */}
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {comm.rfq?.title || (isAr ? 'طلب تشغيل للغير' : 'Manufacturing RFQ')}
                          </span>
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {comm.rfq?.rfq_number || comm.id.slice(0, 8)}
                          </span>
                          <Badge
                            variant={comm.payer_type === 'requester' ? 'info' : 'neutral'}
                            className="text-[10px] font-bold"
                          >
                            {comm.payer_type === 'requester'
                              ? (isAr ? 'طالب التشغيل (3%)' : 'Requester (3%)')
                              : (isAr ? 'ورشة التشغيل (3%)' : 'Workshop (3%)')}
                          </Badge>

                          {/* Status Badge */}
                          {isProvisional && (
                            <Badge variant="neutral" className="text-[10px] font-bold flex items-center gap-1 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              <Clock className="w-3 h-3" />
                              <span>{isAr ? 'مشروطة بإتمام التشغيل' : 'Provisional (On Completion)'}</span>
                            </Badge>
                          )}
                          {isPaid && (
                            <Badge variant="success" className="text-[10px] font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isAr ? 'معتمد ومدفوع' : 'Verified & Paid'}</span>
                            </Badge>
                          )}
                          {isSubmitted && (
                            <Badge variant="info" className="text-[10px] font-bold flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{isAr ? 'تم تقديم الإثبات - قيد المراجعة' : 'Payment Submitted (Reviewing)'}</span>
                            </Badge>
                          )}
                          {isRejected && (
                            <Badge variant="danger" className="text-[10px] font-bold flex items-center gap-1">
                              <XCircle className="w-3 h-3" />
                              <span>{isAr ? 'مرفوض - يرجى تصحيح السداد' : 'Rejected'}</span>
                            </Badge>
                          )}
                          {isPending && (
                            <Badge variant="warning" className="text-[10px] font-bold flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              <span>{isAr ? 'مستحق السداد' : 'Pending Payment'}</span>
                            </Badge>
                          )}
                          {isCancelled && (
                            <Badge variant="neutral" className="text-[10px] font-bold">
                              {isAr ? 'ملغاة' : 'Cancelled'}
                            </Badge>
                          )}
                          {isWaived && (
                            <Badge variant="neutral" className="text-[10px] font-bold">
                              {isAr ? 'معفى بقرار إداري' : 'Waived'}
                            </Badge>
                          )}
                        </div>

                        {/* Breakdown */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <div>
                            <span className="text-[10px] text-slate-400 block">{isAr ? 'قيمة أمر التشغيل' : 'Gross Amount'}</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                              {Number(comm.gross_amount).toLocaleString()} ج.م
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">{isAr ? 'نسبة العمولة' : 'Rate'}</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                              {Number(comm.commission_rate)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">{isAr ? 'مبلغ العمولة المستحق' : 'Commission Amount'}</span>
                            <span className="font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                              {Number(comm.commission_amount).toLocaleString()} ج.م
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">{isAr ? 'تاريخ الاستحقاق' : 'Due Date'}</span>
                            <span className="font-mono text-slate-700 dark:text-slate-300">
                              {comm.due_date ? new Date(comm.due_date).toLocaleDateString() : (isProvisional ? (isAr ? 'عند الاستلام' : 'On Receipt') : '-')}
                            </span>
                          </div>
                        </div>

                        {/* Overdue Warning */}
                        {comm.is_overdue && (
                          <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
                            <span>
                              {isAr
                                ? `تجاوزت هذه العمولة موعد الاستحقاق بـ ${comm.days_overdue || 0} يوم. ${comm.escalation_level === 'restricted' ? 'تم تقييد تقديم عروض وطلبات جديدة لحين السداد.' : ''}`
                                : `Overdue by ${comm.days_overdue || 0} days.`}
                            </span>
                          </div>
                        )}

                        {/* If rejection reason exists */}
                        {isRejected && comm.rejection_reason && (
                          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400">
                            <span className="font-bold">{isAr ? 'سبب الرفض من الإدارة: ' : 'Rejection Reason: '}</span>
                            <span>{comm.rejection_reason}</span>
                          </div>
                        )}

                        {/* If latest submission details exist */}
                        {latestSub && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3 pt-1">
                            <span>{isAr ? 'المرجع:' : 'Ref:'} <strong className="font-mono text-slate-700 dark:text-slate-300">{latestSub.transfer_reference}</strong></span>
                            <span>{isAr ? 'تاريخ التحويل:' : 'Date:'} <strong className="font-mono text-slate-700 dark:text-slate-300">{latestSub.transfer_date ? new Date(latestSub.transfer_date).toLocaleDateString() : '-'}</strong></span>
                            <span>{isAr ? 'المبلغ المحول:' : 'Amount:'} <strong className="font-mono text-slate-700 dark:text-slate-300">{Number(latestSub.transfer_amount).toLocaleString()} ج.م</strong></span>
                          </div>
                        )}
                      </div>

                      {/* Right: Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {(isPending || isRejected) && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleOpenCommissionPay(comm)}
                            className="bg-[#7F1625] hover:bg-[#60101c] text-white font-bold text-xs"
                          >
                            <DollarSign className="w-3.5 h-3.5 me-1" />
                            <span>{isRejected ? (isAr ? 'إعادة تقديم الإثبات' : 'Resubmit Proof') : (isAr ? 'سداد عبر إنستاباي' : 'Pay via InstaPay')}</span>
                          </Button>
                        )}

                        {latestSub && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadCommissionReceipt(comm.id)}
                            disabled={isDownloadingCommReceipt === comm.id}
                            className="text-xs flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {isDownloadingCommReceipt === comm.id
                                ? (isAr ? 'جارِ التحميل...' : 'Downloading...')
                                : (isAr ? 'تنزيل الإيصال' : 'Receipt')}
                            </span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL: SUBMIT INSTAPAY COMMISSION PROOF */}
      <Modal
        isOpen={isSubmitCommissionModalOpen}
        onClose={() => setIsSubmitCommissionModalOpen(false)}
        title={isAr ? 'تقديم إثبات سداد عمولة سوق وصلة ورش' : 'Submit Marketplace Commission Proof'}
      >
        {selectedCommissionForPay && (
          <form onSubmit={handleSubmitCommissionProof} className="space-y-4 text-xs">
            {/* Obligation Summary */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{isAr ? 'رقم الطلب:' : 'RFQ Number:'}</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {selectedCommissionForPay.rfq?.rfq_number || selectedCommissionForPay.id.slice(0, 8)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{isAr ? 'صفة الالتزام:' : 'Payer Role:'}</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedCommissionForPay.payer_type === 'requester' ? (isAr ? 'طالب التشغيل (3%)' : 'Requester (3%)') : (isAr ? 'ورشة التشغيل (3%)' : 'Workshop (3%)')}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-1">
                <span className="font-bold text-slate-700 dark:text-slate-300">{isAr ? 'مبلغ العمولة المستحق بدقة:' : 'Required Commission Amount:'}</span>
                <span className="font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                  {Number(selectedCommissionForPay.commission_amount).toLocaleString()} ج.م
                </span>
              </div>
            </div>

            {/* Official Receiving Target Alert */}
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-slate-700 dark:text-slate-300 text-[11px] space-y-1">
              <div>
                <strong>{isAr ? 'معرف إنستاباي المعتمد: ' : 'Official IPA: '}</strong>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{commissionInstructions?.instapay_id || 'instapay@garmentos.com'}</span>
              </div>
              <div>
                <strong>{isAr ? 'اسم المستلم: ' : 'Account Name: '}</strong>
                <span>{commissionInstructions?.account_name || 'شركة جارمنت أو إس لتقنية المعلومات'}</span>
              </div>
            </div>

            {/* Form Inputs */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'الرقم المرجعي للعملية (InstaPay Ref) *' : 'Transfer Reference *'}
              </label>
              <input
                type="text"
                value={commTransferRef}
                onChange={(e) => setCommTransferRef(e.target.value)}
                placeholder={isAr ? 'مثال: REF-998811 أو رقم المعاملة من تطبيق إنستاباي' : 'e.g. REF-998811'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white font-mono"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'تاريخ ووقت التحويل *' : 'Transfer Date *'}
                </label>
                <input
                  type="date"
                  value={commTransferDate}
                  onChange={(e) => setCommTransferDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'المبلغ المحول (ج.م) *' : 'Transfer Amount (EGP) *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={commTransferAmount}
                  readOnly
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 p-2.5 text-xs text-slate-900 dark:text-white font-mono font-bold cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'إيصال التحويل (صورة أو PDF) *' : 'Transfer Receipt (Image or PDF) *'}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setCommReceiptFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#7F1625] file:text-white hover:file:bg-[#60101c] cursor-pointer"
                required
              />
              <span className="text-[10px] text-slate-400 block mt-1">
                {isAr ? 'صيغ مسموحة: JPG, PNG, PDF بحد أقصى 5 ميجابايت' : 'Max 5MB. Formats: JPG, PNG, PDF'}
              </span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'ملاحظات إضافية' : 'Notes'}
              </label>
              <textarea
                value={commNotes}
                onChange={(e) => setCommNotes(e.target.value)}
                rows={2}
                placeholder={isAr ? 'اسم البنك المحول منه أو أي تفاصيل مساعدة للإدارة...' : 'Optional transfer notes...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              />
            </div>

            {commMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  commMsg.type === 'success'
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                }`}
              >
                {commMsg.text}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsSubmitCommissionModalOpen(false)}
                disabled={isSubmittingCommPayment}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmittingCommPayment}
                className="bg-[#7F1625] hover:bg-[#60101c] text-white font-bold"
              >
                {isSubmittingCommPayment ? (
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{isAr ? 'جارِ الإرسال...' : 'Submitting...'}</span>
                  </span>
                ) : (
                  <span>{isAr ? 'تأكيد وتقديم الإثبات' : 'Confirm & Submit'}</span>
                )}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL 1: CREATE RFQ */}
      <Modal
        isOpen={isCreateRfqModalOpen}
        onClose={() => setIsCreateRfqModalOpen(false)}
        title={isAr ? 'طرح طلب تشغيل للغير (New RFQ)' : 'Publish Manufacturing RFQ'}
      >
        <form onSubmit={handleCreateRfq} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'عنوان الطلب والموديل *' : 'RFQ Title *'}
            </label>
            <input
              type="text"
              value={rfqTitle}
              onChange={(e) => setRfqTitle(e.target.value)}
              placeholder={isAr ? 'مثال: تشغيل 3000 قطعة سويت شيرت ميلتون' : 'e.g. 3,000 Pcs Fleece Hoodies'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'نوع التشغيل المطلوب *' : 'Service Type *'}
              </label>
              <select
                value={rfqServiceType}
                onChange={(e) => setRfqServiceType(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="full_cmt">{isAr ? 'تصنيع كامل (CMT)' : 'Full CMT'}</option>
                <option value="sewing">{isAr ? 'خياطة وتجميع' : 'Sewing Only'}</option>
                <option value="cutting">{isAr ? 'قص للغير' : 'Contract Cutting'}</option>
                <option value="embroidery">{isAr ? 'تطريز آلي' : 'Embroidery'}</option>
                <option value="printing">{isAr ? 'طباعة سلك سكرين' : 'Screen Printing'}</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'الكمية المستهدفة (قطعة) *' : 'Target Quantity (pcs) *'}
              </label>
              <input
                type="number"
                min="10"
                value={rfqQuantity}
                onChange={(e) => setRfqQuantity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'أقصى ميزانية للقطعة (اختياري)' : 'Max Budget / Pc (EGP)'}
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={rfqBudget}
                onChange={(e) => setRfqBudget(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'تاريخ التسليم الأقصى *' : 'Delivery Deadline *'}
              </label>
              <input
                type="date"
                value={rfqDeliveryDate}
                onChange={(e) => setRfqDeliveryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'مسؤولية توفير الأقمشة *' : 'Fabric Custody *'}
            </label>
            <select
              value={rfqFabricResp}
              onChange={(e) => setRfqFabricResp(e.target.value as any)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="seeker_provided">{isAr ? 'قماش أمانة من طرف صاحب العمل (Seeker Provided)' : 'Customer Provided Fabric'}</option>
              <option value="workshop_sourced">{isAr ? 'توريد القماش على عاتق الورشة (Workshop Sourced)' : 'Workshop Sourced Fabric'}</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'المواصفات الفنية وشروط الجودة *' : 'Specifications & Quality Notes *'}
            </label>
            <textarea
              rows={3}
              value={rfqSpecs}
              onChange={(e) => setRfqSpecs(e.target.value)}
              placeholder={isAr ? 'اكتب تفاصيل الخامة، مراحل الحياكة المطلوبة، والمقاسات...' : 'Details about seams, samples, fabric weight...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              required
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setIsCreateRfqModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmittingRfq}>
              {isSubmittingRfq ? (isAr ? 'جارِ النشر...' : 'Publishing...') : (isAr ? 'نشر الطلب في السوق' : 'Publish RFQ')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: SUBMIT BID */}
      <Modal
        isOpen={isSubmitBidModalOpen}
        onClose={() => setIsSubmitBidModalOpen(false)}
        title={isAr ? `تقديم عرض سعر: ${selectedRfq?.title || ''}` : `Submit Quotation: ${selectedRfq?.title || ''}`}
      >
        <form onSubmit={handleSubmitBid} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'اختر الورشة / المشغل التابع لك *' : 'Select Workshop *'}
            </label>
            <select
              value={bidWorkshopId}
              onChange={(e) => setBidWorkshopId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              required
            >
              {workshops.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.workshop_name} ({ws.governorate} - {ws.daily_capacity_pieces} قط/يوم)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'سعر تشغيل القطعة (ج.م) *' : 'Unit Rate (EGP/pc) *'}
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={bidUnitRate}
                onChange={(e) => setBidUnitRate(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'مدة التوريد المتعهد بها (أيام) *' : 'Promised Lead Time (Days) *'}
              </label>
              <input
                type="number"
                min="1"
                max="120"
                value={bidLeadDays}
                onChange={(e) => setBidLeadDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'ملاحظات العرض والعينات' : 'Quotation Notes & Samples'}
            </label>
            <textarea
              rows={3}
              value={bidNotes}
              onChange={(e) => setBidNotes(e.target.value)}
              placeholder={isAr ? 'مستعدون لتقديم عينة فحص مطابقة وتأكيد إمكانية العمل بورديتين...' : 'Notes on machinery, sample dispatch...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setIsSubmitBidModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmittingBid}>
              {isSubmittingBid ? (isAr ? 'جارِ الإرسال...' : 'Submitting...') : (isAr ? 'إرسال العرض' : 'Submit Bid')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: REVIEW BIDS & AWARD JOB ORDER */}
      <Modal
        isOpen={isReviewBidsModalOpen}
        onClose={() => setIsReviewBidsModalOpen(false)}
        title={isAr ? `العروض المقدمة للطلب: ${selectedRfqDetails?.rfq_number || ''}` : `Review Bids: ${selectedRfqDetails?.rfq_number || ''}`}
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs">
            <h4 className="font-bold text-slate-900 dark:text-white">{selectedRfqDetails?.title}</h4>
            <div className="flex gap-4 text-slate-500 mt-1">
              <span>{isAr ? 'الكمية:' : 'Qty:'} <strong className="text-slate-700 dark:text-slate-200">{selectedRfqDetails?.target_quantity.toLocaleString()}</strong></span>
              <span>{isAr ? 'الموعد:' : 'Deadline:'} <strong className="text-slate-700 dark:text-slate-200">{selectedRfqDetails?.expected_delivery_date}</strong></span>
            </div>
          </div>

          <div className="space-y-3">
            <h5 className="font-bold text-xs text-slate-900 dark:text-white">
              {isAr ? `العروض المقدمة (${selectedRfqDetails?.bids?.length || 0}):` : `Bids (${selectedRfqDetails?.bids?.length || 0}):`}
            </h5>

            {!selectedRfqDetails?.bids || selectedRfqDetails.bids.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {isAr ? 'لم يتم تقديم عروض أسعار لهذا الطلب حتى الآن.' : 'No bids submitted yet.'}
              </div>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {selectedRfqDetails.bids.map((bid) => {
                  const isAccepted = bid.status === 'accepted';
                  return (
                    <div
                      key={bid.id}
                      className={`p-3.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-4 ${
                        isAccepted
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {bid.workshop?.workshop_name || 'ورشة تصنيع'}
                          </span>
                          {bid.workshop?.is_verified && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          )}
                          <span className="text-[10px] text-amber-500 font-bold font-mono">
                            ★ {bid.workshop?.rating_average || '5.0'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isAr ? 'مدة التوريد:' : 'Lead Time:'} <strong className="text-slate-700 dark:text-slate-300">{bid.promised_lead_days} {isAr ? 'أيام' : 'days'}</strong>
                          {bid.notes ? ` • "${bid.notes}"` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-end">
                          <div className="text-base font-black text-primary font-mono">
                            {bid.unit_rate} <span className="text-[10px] font-normal text-slate-400">{isAr ? 'ج.م/قطعة' : 'EGP/pc'}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {isAr ? 'الإجمالي:' : 'Total:'} {(bid.unit_rate * (selectedRfqDetails?.target_quantity || 1)).toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                          </div>
                        </div>

                        {selectedRfqDetails?.status === 'open' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleAcceptBid(selectedRfqDetails.id, bid.id)}
                            className="text-xs"
                          >
                            {isAr ? 'قبول وترسية' : 'Award'}
                          </Button>
                        )}

                        {isAccepted && (
                          <Badge variant="success" className="text-xs">
                            {isAr ? 'العرض الفائز' : 'Awarded'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* MODAL 4: CREATE WORKSHOP */}
      <Modal
        isOpen={isCreateWorkshopModalOpen}
        onClose={() => setIsCreateWorkshopModalOpen(false)}
        title={isAr ? 'تسجيل ورشة / مشغل في دليل وصلة ورش' : 'Register Workshop in Directory'}
      >
        <form onSubmit={handleCreateWorkshop} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'اسم الورشة أو المشغل *' : 'Workshop Name *'}
            </label>
            <input
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder={isAr ? 'مثال: مشغل الفردوس لتطريز الملابس' : 'e.g. Al-Ferdous Embroidery'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'التخصص الصناعي *' : 'Specialty *'}
              </label>
              <select
                value={wsSpecialty}
                onChange={(e) => setWsSpecialty(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="full_cmt">{isAr ? 'تصنيع كامل (CMT)' : 'Full CMT'}</option>
                <option value="sewing">{isAr ? 'خياطة وتجميع' : 'Sewing'}</option>
                <option value="cutting">{isAr ? 'قص للغير' : 'Cutting'}</option>
                <option value="embroidery">{isAr ? 'تطريز آلي' : 'Embroidery'}</option>
                <option value="printing">{isAr ? 'طباعة سلك سكرين' : 'Printing'}</option>
                <option value="finishing">{isAr ? 'كي وتشطيب وتعبئة' : 'Finishing & Packing'}</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'المحافظة *' : 'Governorate *'}
              </label>
              <select
                value={wsGovernorate}
                onChange={(e) => setWsGovernorate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="القاهرة">القاهرة</option>
                <option value="الجيزة">الجيزة</option>
                <option value="القليوبية (شبرا الخيمة)">القليوبية (شبرا الخيمة)</option>
                <option value="الغربية (المحلة الكبرى)">الغربية (المحلة الكبرى)</option>
                <option value="الإسكندرية">الإسكندرية</option>
                <option value="بورسعيد">بورسعيد</option>
                <option value="الشرقية (العاشر من رمضان)">الشرقية (العاشر من رمضان)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'المدينة / الحي' : 'City / District'}
              </label>
              <input
                type="text"
                value={wsCity}
                onChange={(e) => setWsCity(e.target.value)}
                placeholder={isAr ? 'مثال: مدينة نصر، شبرا...' : 'e.g. Nasr City, Shubra...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'عدد الماكينات الشغالة *' : 'Active Machines *'}
              </label>
              <input
                type="number"
                min="1"
                value={wsMachines}
                onChange={(e) => setWsMachines(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'الطاقة الإنتاجية اليومية (قطعة) *' : 'Daily Output (pcs) *'}
              </label>
              <input
                type="number"
                min="10"
                value={wsDailyCapacity}
                onChange={(e) => setWsDailyCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'رقم الهاتف للتواصل *' : 'Phone *'}
              </label>
              <input
                type="text"
                value={wsPhone}
                onChange={(e) => setWsPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'اسم المسؤول / الأسطى *' : 'Contact Person *'}
              </label>
              <input
                type="text"
                value={wsContactPerson}
                onChange={(e) => setWsContactPerson(e.target.value)}
                placeholder={isAr ? 'الأسطى أحمد' : 'Ahmed'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setIsCreateWorkshopModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmittingWorkshop}>
              {isSubmittingWorkshop ? (isAr ? 'جارِ التسجيل...' : 'Registering...') : (isAr ? 'تسجيل الورشة' : 'Register Workshop')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* STAGE C MODALS: CUTTING REQUEST CREATION & TECHNICAL DETAILS */}
      <CreateCuttingRequestModal
        isOpen={isCreateCuttingModalOpen}
        onClose={() => {
          setIsCreateCuttingModalOpen(false);
          setEditingDraftRfq(null);
        }}
        isAr={isAr}
        editingRfq={editingDraftRfq}
        onSuccess={(_savedRfq, published) => {
          setStatusMsg({
            type: 'success',
            text: published
              ? (isAr ? 'تم طرح ونشر طلب القص في سوق وصلة ورش بنجاح!' : 'Cutting RFQ published!')
              : (isAr ? 'تم حفظ مسودة طلب القص بنجاح.' : 'Cutting draft saved.'),
          });
          loadData();
        }}
      />

      <CuttingRequestDetailsModal
        isOpen={isCuttingDetailsModalOpen}
        onClose={() => {
          setIsCuttingDetailsModalOpen(false);
          setSelectedCuttingRfq(null);
        }}
        rfq={selectedCuttingRfq}
        isAr={isAr}
        isEnterpriseProvider={isEnterprise}
        onDirectAccept={handleDirectAccept}
        onUpgradeClick={() => setIsUpgradeModalOpen(true)}
        onPublishSuccess={() => {
          setIsCuttingDetailsModalOpen(false);
          loadData();
        }}
        onCancelSuccess={() => {
          setIsCuttingDetailsModalOpen(false);
          loadData();
        }}
        onOpenBidModal={(rfqToBid) => {
          setIsCuttingDetailsModalOpen(false);
          setSelectedRfq(rfqToBid);
          setIsSubmitBidModalOpen(true);
        }}
        onEditDraft={(draftToEdit) => {
          setIsCuttingDetailsModalOpen(false);
          setEditingDraftRfq(draftToEdit);
          setIsCreateCuttingModalOpen(true);
        }}
        onAcceptBid={async (rfqId, bidId) => {
          await handleAcceptBid(rfqId, bidId);
          setIsCuttingDetailsModalOpen(false);
        }}
        onCompleteOrder={async (rfqId) => {
          await handleUpdateOperationStatus(rfqId, 'completed');
          setIsCuttingDetailsModalOpen(false);
        }}
      />

      {/* ENTERPRISE UPGRADE MODAL */}
      <Modal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        title={isAr ? 'ترقية المصنع لباقة المجموعات الصناعية الكبرى' : 'Upgrade to Enterprise Apparel Group Tier'}
        maxWidth="lg"
      >
        <div className="space-y-6 text-xs text-slate-800 dark:text-slate-200">
          <div className="p-5 rounded-2xl bg-linear-to-br from-slate-900 via-indigo-950 to-slate-900 text-white space-y-4 border border-indigo-500/30">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>{isAr ? 'باقة المجموعات الصناعية الكبرى' : 'Enterprise Apparel Group'}</span>
              </span>
              <div className="text-end font-mono">
                <span className="text-2xl font-black text-amber-400">8,900</span>
                <span className="text-xs text-slate-400 ms-1">{isAr ? 'ج.م / شهرياً' : 'EGP / mo'}</span>
              </div>
            </div>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              {isAr
                ? 'للمصانع الكبرى والمصدرين: فروع متعددة ومستودعات غير محدودة وسيرفر مخصص، مع الصلاحية الكاملة لقبول وتشغيل طلبات سوق وصلة ورش.'
                : 'For major garment groups & exporters: multiple branches, unlimited warehouses, dedicated server, and full bidding rights on Waslat Worsh.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'قبول والتقديم على كافة طلبات وصلة ورش' : 'Accept & bid on all Waslat Worsh RFQs'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'إدارة المخزون والمستودعات غير المحدودة' : 'Unlimited inventory & warehouses'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'المشتريات وفواتير الموردين' : 'Procurement & vendor invoices'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'تخطيط الإنتاج وتتبع الحزم بالباركود' : 'Production planning & bundle barcodes'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'أوامر القص وتخطيط فرش الأقمشة' : 'Cutting orders & fabric markers'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'المبيعات ونقاط البيع والفواتير' : 'Sales, POS & billing'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'دليل الحسابات والقيود ومراكز التكلفة' : 'Chart of accounts & cost centers'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isAr ? 'سيرفر سحابي مخصص وعزل بيانات كامل' : 'Dedicated cloud server & data isolation'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsUpgradeModalOpen(false)}>
              {isAr ? 'إغلاق' : 'Close'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setIsUpgradeModalOpen(false);
                if (onNavigateToSubscription) {
                  onNavigateToSubscription();
                } else {
                  window.location.hash = '#/subscription';
                }
              }}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              <Crown className="w-4 h-4 me-1.5" />
              {isAr ? 'ترقية المصنع الآن لباقة 8,900 ج.م' : 'Upgrade Factory to Enterprise Now'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL: BUY WASLAT WORSH RFQ PACK */}
      <Modal
        isOpen={isBuyPackModalOpen}
        onClose={() => setIsBuyPackModalOpen(false)}
        title={isAr ? 'شراء باقة طلبات قص منفصلة — سوق وصلة ورش' : 'Buy Waslat Worsh RFQ Quota Pack'}
        maxWidth="lg"
      >
        <form onSubmit={handleBuyPackSubmit} className="space-y-4 text-xs">
          {paymentMsg && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold ${
                paymentMsg.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              }`}
            >
              {paymentMsg.text}
            </div>
          )}

          <div className="space-y-2">
            <label className="font-bold block text-slate-800 dark:text-slate-200">
              {isAr ? 'اختر باقة طلبات القص المطلوبة:' : 'Select Cutting RFQ Pack:'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(availablePlans.length > 0 ? availablePlans : [
                { code: 'ww_starter_5', name_ar: 'باقة تجربة البداية', quota_rfq_count: 5, monthly_price: 300 },
                { code: 'ww_pro_15', name_ar: 'باقة التشغيل الاحترافي', quota_rfq_count: 15, monthly_price: 800 },
                { code: 'ww_enterprise_50', name_ar: 'باقة العلامات الكبرى', quota_rfq_count: 50, monthly_price: 2200 },
              ]).map((plan: any) => {
                const isSelected = selectedPlanCode === plan.code;
                return (
                  <div
                    key={plan.code}
                    onClick={() => {
                      setSelectedPlanCode(plan.code);
                      setSubmittedAmount(Number(plan.monthly_price));
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-rose-500 bg-rose-500/10 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-slate-900 dark:text-white mb-1">{plan.name_ar || plan.name_en || plan.code}</div>
                    <div className="text-base font-black text-rose-600 dark:text-rose-400 font-mono">
                      {Number(plan.monthly_price).toLocaleString()} EGP
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {isAr ? `تتضمن ${plan.quota_rfq_count} طلبات قص` : `${plan.quota_rfq_count} RFQs`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Transfer Instructions */}
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <span className="font-bold block text-slate-800 dark:text-slate-200">{isAr ? 'بيانات التحويل الرسمي:' : 'Transfer Details:'}</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500 block">InstaPay:</span>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{paymentInstructions?.instapay_address || 'garmentos@instapay'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">{isAr ? 'حساب بنكي CIB:' : 'Bank Account:'}</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{paymentInstructions?.account_number || '100049281729'}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAr ? 'طريقة السداد' : 'Payment Method'} *</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="instapay">InstaPay</option>
                <option value="bank_transfer">{isAr ? 'تحويل بنكي' : 'Bank Transfer'}</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAr ? 'رقم أو مرجع التحويل' : 'Reference'} *</label>
              <input
                type="text"
                required
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
                placeholder="REF-12345678"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAr ? 'صورة إيصال التحويل' : 'Receipt Image'} *</label>
            <input
              type="file"
              required
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-600 dark:text-slate-400 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-slate-200 dark:file:bg-slate-800 file:text-xs"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsBuyPackModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmittingPayment} className="bg-rose-600 hover:bg-rose-500 text-white">
              {isSubmittingPayment ? (isAr ? 'جارِ الإرسال...' : 'Submitting...') : (isAr ? 'إرسال إثبات السداد' : 'Submit Proof')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
