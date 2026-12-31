import type { Share, TrashItem } from '@filehub/contracts';

export function matchesPath(query: string, ...fields: string[]) {
  const text = query.trim().toLowerCase();
  return fields.some(field => field.toLowerCase().includes(text));
}

export function shareStatus(item: Pick<Share, 'revoked' | 'expiresAt' | 'passwordProtected'>, now: number) {
  if (item.revoked) return '已撤銷';
  if (Date.parse(item.expiresAt) <= now) return '已到期';
  return item.passwordProtected ? '密碼保護' : '連結存取';
}

export function trashStatus(item: Pick<TrashItem, 'status' | 'canRestore'>) {
  if (item.status === 'needs_review') return '需要確認';
  if (item.status !== 'available') return '處理中';
  return item.canRestore ? '可還原' : '無法還原';
}
