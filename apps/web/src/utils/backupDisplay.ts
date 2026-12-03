export function getBackupDisplay(latest: string | null | undefined): { hasBackup: boolean; label: string } {
  if (!latest) return { hasBackup: false, label: '' };
  return { hasBackup: true, label: latest.slice(0, 16) };
}
