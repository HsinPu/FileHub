import { describe, expect, it } from 'vitest';
import { matchesPath, shareStatus, trashStatus } from '../../src/features/shares/sharing.js';

describe('分享與垃圾桶清單', () => {
  it('依路徑或檔名搜尋，不區分英文大小寫', () => {
    expect(matchesPath('  NAS ', '文件/Nas/報告')).toBe(true);
    expect(matchesPath('報告', '入口', '報告.pdf')).toBe(true);
    expect(matchesPath(' ', '文件')).toBe(true);
    expect(matchesPath('分享', '文件')).toBe(false);
  });
  it('撤銷優先於到期，密碼不代表仍有效', () => {
    const item = { revoked: false, passwordProtected: true, expiresAt: '2030-01-01T00:00:00Z' };
    const end = Date.parse(item.expiresAt);
    expect(shareStatus(item, end - 1)).toBe('密碼保護');
    expect(shareStatus({ ...item, passwordProtected: false }, end - 1)).toBe('連結存取');
    expect(shareStatus(item, end)).toBe('已到期');
    expect(shareStatus({ ...item, revoked: true }, end)).toBe('已撤銷');
  });
  it('不把無還原權限的項目標成可還原', () => {
    expect(trashStatus({ status: 'available', canRestore: false })).toBe('無法還原');
    expect(trashStatus({ status: 'available', canRestore: true })).toBe('可還原');
    expect(trashStatus({ status: 'needs_review', canRestore: false })).toBe('需要確認');
  });
});
