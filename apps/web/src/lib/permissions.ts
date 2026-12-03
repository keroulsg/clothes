import { api } from '../api/client';

/**
 * الصلاحيات المعروضة في الواجهة.
 *
 * المصدر الوحيد للحقيقة هو وسيط الصلاحيات على الخادم (routes/api.php)؛ هذه الخريطة
 * تكرّره فقط لإخفاء الأزرار التي سيرفضها الخادم أصلاً، فلا يضيع وقت المستخدم في
 * إجراء ينتهي بـ 403. لا تُستخدم للسماح بشيء: الخادم يبقى هو الحاكم.
 */
export type Capability =
  | 'hr.employees.manage'
  | 'hr.attendance.manage'
  | 'hr.adjustments.create'
  | 'hr.adjustments.decide'
  | 'hr.piece_rates.manage'
  | 'hr.piece_logs.decide'
  | 'hr.defects.manage'
  | 'hr.payroll.manage';

const CAPABILITY_ROLES: Record<Capability, string[]> = {
  'hr.employees.manage': ['accountant', 'production_manager', 'company_owner'],
  'hr.attendance.manage': ['accountant', 'production_manager', 'company_owner'],
  'hr.adjustments.create': ['accountant', 'production_manager', 'company_owner'],
  'hr.adjustments.decide': ['accountant', 'company_owner'],
  'hr.piece_rates.manage': ['accountant', 'production_manager'],
  'hr.piece_logs.decide': ['production_manager', 'accountant', 'company_owner'],
  'hr.defects.manage': ['production_manager', 'quality_controller', 'accountant', 'company_owner'],
  'hr.payroll.manage': ['accountant', 'company_owner'],
};

export function can(capability: Capability, role?: string | null): boolean {
  if (!role) return false;
  return CAPABILITY_ROLES[capability]?.includes(role) ?? false;
}

export function useCan(): (capability: Capability) => boolean {
  const user = api.auth.getStoredUser() as { role?: string } | null;
  const role = user?.role ?? null;
  return (capability: Capability) => can(capability, role);
}
