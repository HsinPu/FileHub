import { EmptyState } from '../../app/EmptyState.js';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Button, Spin, Tag, Modal } from 'antd';
import { ShareListSchema, ShareSchema, type Share } from '@filehub/contracts';
import { ToolIcon } from '../../app/ToolIcon.js';
import { FileIcon } from '../files/FileIcon.js';
import { useResource } from '../../lib/useResource.js';
import { api, errorText } from '../../lib/client.js';
import { ApiClientError } from '../../lib/api.js';
import type { RegisterNavigationGuard } from '../files/navigation.js';

import { ListFilters } from './ListFilters.js';
import { matchesPath, shareStatus } from './sharing.js';

export function ShareManagementPage({ navigation, csrf, registerGuard, onExpired, onBack }: { navigation:ReactNode; csrf: string; registerGuard: RegisterNavigationGuard; onExpired(): void; onBack(): void }) {
  const list = useResource('/api/shares', ShareListSchema, onExpired, true), [pending, setPending] = useState<string>(), pendingRef = useRef<string | undefined>(undefined), [error, setError] = useState<string>(), [notice, setNotice] = useState<string>();
  const [query, setQuery] = useState(''), [status, setStatus] = useState('');
  const [target, setTarget] = useState<Share>(), [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const items = list.value?.items ?? [];
  const rows = items.filter(item => matchesPath(query, item.path, item.name) && (!status || status === shareStatus(item, now)));
  useLayoutEffect(() => registerGuard(() => { if (!pendingRef.current) return true; setNotice('正在撤銷，完成後才能離開。'); return false; }), [registerGuard]);
  useEffect(() => { if (!pending) return; const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload', unload); return () => window.removeEventListener('beforeunload', unload); }, [pending]);
  const revoke = async (id: string) => {
    if (pendingRef.current) return;
    pendingRef.current = id; setPending(id); setError(undefined); setNotice(undefined);
    try { const updated = await api(`/api/shares/${id}/revoke`, ShareSchema, { method: 'POST', csrf }); list.replace({ items: items.map(item => item.id === id ? updated : item) }); setNotice('已撤銷分享，原連結已失效。'); list.reload(); }
    catch (reason) { setNotice(undefined); if (reason instanceof ApiClientError && reason.status === 401) onExpired(); else setError(errorText(reason)); }
    finally { pendingRef.current = undefined; setPending(undefined); }
  };
  return <section className="share-management" aria-label="分享管理頁面"><header className="management-heading"><h1>分享管理</h1><p>管理已建立的公開連結與到期狀態。</p></header>
    <div className="management-topline">{navigation}<div className="management-buttons"><Button type="text" aria-label="返回檔案" title="返回檔案" onClick={onBack}><ToolIcon name="back"/></Button></div></div>
    <div className="management-card"><div className="management-card-heading"><h2>分享項目</h2><Button type="text" aria-label="重新整理分享" title="重新整理分享" disabled={Boolean(pending)} loading={list.loading} onClick={() => { setNotice(undefined); setError(undefined); list.reload(); }}><ToolIcon name="refresh"/></Button></div><p className="management-note">顯示最近 100 筆；完整連結僅在建立時顯示，撤銷後無法再啟用。</p>
    {(list.error || error) && <Alert type="error" showIcon title={error ?? errorText(list.error)}/>}{notice && <Alert type="info" showIcon title={notice}/>}
    {list.loading && !list.value ? <div className="files-feedback" role="status"><Spin size="small"/> 正在讀取分享</div> : !items.length ? !list.error && <EmptyState description="尚無公開分享"/> : <>
      <ListFilters label="分享" options={['密碼保護', '連結存取', '已到期', '已撤銷']} count={rows.length} total={items.length}
        query={query} setQuery={setQuery} status={status} setStatus={setStatus}/>
      {!rows.length ? <EmptyState description="沒有符合條件的分享"/> : <ul className="record-list" aria-label="分享項目">
        {rows.map(item => <li key={item.id}>
          <div className="record-name"><FileIcon resource={item}/><div><strong>{item.name}</strong>
            {item.path !== item.name && <small>{item.path || '入口根目錄'}</small>}</div></div>
          <span className="record-date">到期：{new Date(item.expiresAt).toLocaleString('zh-TW')}</span>
          <Tag>{shareStatus(item, now)}</Tag>
          <Button type="text" danger disabled={Boolean(pending) || list.loading || item.revoked || Boolean(list.error)} loading={pending === item.id}
            aria-label={`撤銷 ${item.name}`} onClick={() => setTarget(item)}>撤銷</Button>
        </li>)}
      </ul>}
    </>}
    <Modal centered width={400} className="file-action-dialog" open={Boolean(target)} title="撤銷公開分享" onCancel={() => setTarget(undefined)}
      footer={<><Button onClick={() => setTarget(undefined)}>取消</Button>
        <Button type="primary" danger onClick={() => { if (target) { setTarget(undefined); void revoke(target.id); } }}>確認撤銷</Button></>}>
      <p className="share-name">{target?.path || target?.name}</p>
      {target && <p>建立時間：{new Date(target.createdAt).toLocaleString('zh-TW')}</p>}
      <p>所有持有此連結的人都將無法再存取。撤銷後無法復原，原始檔案不受影響。</p>
    </Modal>
    </div>
  </section>;
}
