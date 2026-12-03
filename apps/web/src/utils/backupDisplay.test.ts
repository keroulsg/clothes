import { describe, expect, it } from 'vitest';
import { getBackupDisplay } from './backupDisplay';

describe('getBackupDisplay', () => {
  it('reports no backup when there is no date', () => {
    expect(getBackupDisplay(null).hasBackup).toBe(false);
    expect(getBackupDisplay(undefined).hasBackup).toBe(false);
    expect(getBackupDisplay('').hasBackup).toBe(false);
  });
  it('trims a real date to minutes', () => {
    expect(getBackupDisplay('2026-12-03 01:30:12')).toEqual({ hasBackup: true, label: '2026-12-03 01:30' });
  });
});
