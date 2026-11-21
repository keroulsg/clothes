/**
 * Utility functions for clean date formatting across GarmentOS & Waslat Worsh.
 * Ensures consistent, human-readable Arabic and English dates without leaking raw ISO timestamps.
 */

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export const formatArabicDate = (dateStr?: string | null, isAr: boolean = true): string => {
  if (!dateStr) return isAr ? 'غير محدد' : 'Not specified';

  try {
    const cleanStr = String(dateStr).trim();
    const d = new Date(cleanStr);
    if (isNaN(d.getTime())) return cleanStr;

    if (isAr) {
      const day = d.getDate();
      const month = ARABIC_MONTHS[d.getMonth()];
      const year = d.getFullYear();
      return `${day} ${month} ${year}`;
    }

    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
};
