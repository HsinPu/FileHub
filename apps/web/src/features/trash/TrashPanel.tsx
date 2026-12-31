import { EmptyState } from '../../app/EmptyState.js';
import { ToolIcon } from '../../app/ToolIcon.js';
import { useState } from 'react';
import { Alert, Button, Pagination, Spin, Tag } from 'antd';
import { TrashResponseSchema, type TrashItem } from '@filehub/contracts';
import { useResource } from '../../lib/useResource.js';
import { errorText } from '../../lib/client.js';
import { TrashDialog } from './TrashDialog.js';

import { ListFilters } from '../shares/ListFilters.js';
import { matchesPath, trashStatus } from '../shares/sharing.js';
import { FileIcon } from '../files/FileIcon.js';

export function TrashPanel({ entry, csrf, onExpired, onBack, standalone=false }: { entry: string; csrf: string; onExpired(): void; onBack(): void; standalone?: boolean }) {
  const [page, setPage] = useState(1), [restore, setRestore] = useState<TrashItem>();
  const result = useResource(`/api/entries/${entry}/trash?offset=${(page - 1) * 50}`, TrashResponseSchema, onExpired);
  const [query, setQuery] = useState(''), [status, setStatus] = useState('');
  const [restored, setRestored] = useState(false);
  const items = result.value?.items ?? [];
  const rows = items.filter(item => matchesPath(query, item.originalPath) && (!status || trashStatus(item) === status));
  return <section className="trash-panel" aria-label="垃圾桶列表">
    <div className="file-toolbar">{!standalone&&<h2>垃圾桶</h2>}<div className="write-actions">{!standalone&&<Button onClick={onBack}>返回檔案列表</Button>}<Button type="text" aria-label="重新整理垃圾桶" title="重新整理垃圾桶" onClick={result.reload} disabled={result.loading}><ToolIcon name="refresh"/></Button></div></div>
    <p className="subtle trash-policy">只顯示目前可見的回收項目。還原會重新驗權限；內容保留至還原，本版不提供永久刪除。</p>
    {restored && <p role="status">已還原項目。</p>}
    {result.loading ? <div role="status"><Spin size="small"/> 正在讀取垃圾桶</div> : result.error ? <Alert type="error" title={errorText(result.error)} action={<Button onClick={result.reload}>重試</Button>}/> : result.value && <>
      {items.length > 0 && <ListFilters label="本頁回收項目" options={['可還原', '無法還原', '處理中', '需要確認']}
        count={rows.length} total={items.length} query={query} status={status} setQuery={setQuery} setStatus={setStatus}/>}
      {result.value.total > 50 && <p className="subtle">共 {result.value.total} 筆，搜尋與篩選只套用到本頁。</p>}
      {!rows.length ? <EmptyState description={items.length ? '本頁沒有符合條件的回收項目' : '垃圾桶目前沒有可見項目。'}/> :
        <ul className="record-list" aria-label="回收項目">{rows.map(item => <li key={item.id}>
          <div className="record-name"><FileIcon resource={{ kind: item.kind, name: item.originalPath }}/><strong>{item.originalPath}</strong></div>
          <span className="record-date">移入：{new Date(item.createdAt).toLocaleString('zh-TW')}</span>
          <Tag>{trashStatus(item)}</Tag>
          <Button aria-label={`還原 ${item.originalPath}`} disabled={!item.canRestore || item.status !== 'available'} onClick={() => { setRestored(false); setRestore(item); }}>還原</Button>
        </li>)}</ul>}
      {result.value.total > 50 && <Pagination simple={{readOnly:true}} current={page} total={result.value.total} pageSize={50} showSizeChanger={false} onChange={setPage}/>}
    </>}
    {restore && <TrashDialog entry={entry} restore={restore} csrf={csrf} onExpired={onExpired} onCancel={() => setRestore(undefined)} onDone={() => {
      setRestore(undefined); setRestored(true);
      if (items.length === 1 && page > 1) setPage(page - 1); else result.reload();
    }}/>}
  </section>;
}
