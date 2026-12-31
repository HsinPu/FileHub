import { useRef, useState } from 'react';
import { matchesType, typeLabels, type SearchType } from './model.js';
import { FileIcon } from '../files/FileIcon.js';
import { EmptyState } from '../../app/EmptyState.js';
import { Alert, Button, List, Spin } from 'antd';
import { SearchResponseSchema, type ResourceMetadata } from '@filehub/contracts';
import { useResource } from '../../lib/useResource.js';
import { errorText } from '../../lib/client.js';

const reasons = { depth: '深度上限', scan: '掃描數量上限', results: '結果數量上限', time: '時間上限', unavailable: '部分位置無法讀取', changed: '搜尋期間內容已變動' };
export function SearchPanel({ entry, path, query, onExpired, open }: { entry: string; path: string; query: string; onExpired(): void; open(resource: ResourceMetadata): void }) {
  const result = useResource(query ? `/api/entries/${entry}/search?${new URLSearchParams({ path, query })}` : null, SearchResponseSchema, onExpired);
  const [type, setType] = useState<SearchType>('all');
  const select = useRef<HTMLSelectElement>(null);
  const items = result.value?.items.filter(item => matchesType(item, type)) ?? [];
  return <section className="search-results" aria-label="遞迴搜尋結果">
    {result.loading && <p role="status"><Spin size="small"/> 正在搜尋，可取消或送出新查詢。</p>}
    {!!result.error && <Alert type="error" title={errorText(result.error)} action={<Button onClick={result.reload}>重試搜尋</Button>}/>}
    {result.value && <>
      <p role="status">找到 {result.value.items.length} 項；掃描 {result.value.scanned} 項，{result.value.elapsedMs} ms。{type !== 'all' && `篩選後顯示 ${items.length} 項。`}</p>
      {result.value.partial && <Alert type="warning" title={`部分結果：${result.value.reasons.map(reason => reasons[reason]).join('、')}。請縮小搜尋範圍。`}/>}
      {result.value.items.length > 0 && <div className="search-scope-controls result-types">
        <label htmlFor="search-type">結果類型</label>
        <select ref={select} id="search-type" value={type} onChange={event => setType(event.target.value as SearchType)}>
          {Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <small>只篩選本次回傳的結果，檔案格式依副檔名判斷。</small>
      </div>}
      {!items.length && type !== 'all' ? <div className="search-no-match">
        <p>已回傳的結果中沒有這個類型。</p>
        <Button onClick={() => { setType('all'); select.current?.focus(); }}>顯示所有類型</Button>
      </div> : <List dataSource={items} locale={{ emptyText: <EmptyState description="沒有符合名稱的項目。"/> }} renderItem={item => {
        const action = item.kind === 'directory' ? '開啟資料夾' : item.kind === 'file' && item.canDownload ? '預覽' : '前往所在資料夾';
        return <List.Item><Button type="link" className="search-result" aria-label={item.path} aria-description={action} onClick={() => open(item)}>
          <FileIcon resource={item}/>
          <span className="search-result-copy"><strong>{item.name}</strong><small>{item.path}</small></span>
          <span className="search-result-action">{action}</span>
        </Button></List.Item>;
      }}/>}
    </>}
  </section>;
}
