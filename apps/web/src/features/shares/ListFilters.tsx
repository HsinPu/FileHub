import { Button, Input, type InputRef } from 'antd';
import { useRef } from 'react';
import { ToolIcon } from '../../app/ToolIcon.js';
import '../../theme/sharing.css';

export function ListFilters({ label, options, count, total, query, status, setQuery, setStatus }: {
  label: string; options: string[]; count: number; total: number; query: string; status: string;
  setQuery(value: string): void; setStatus(value: string): void;
}) {
  const input = useRef<InputRef>(null);
  return <div className="record-filters">
    <Input ref={input} type="search" aria-label={`搜尋${label}`} placeholder="搜尋名稱或路徑" prefix={<ToolIcon name="search"/>}
      value={query} onChange={event => setQuery(event.target.value)}/>
    <select aria-label={`${label}狀態`} value={status} onChange={event => setStatus(event.target.value)}>
      <option value="">全部狀態</option>{options.map(option => <option key={option} value={option}>狀態：{option}</option>)}
    </select>
    <span role="status">{count} / {total} 筆</span>
    {(status || query) && <Button type="link" onClick={() => { setQuery(''); setStatus(''); input.current?.focus(); }}>清除篩選</Button>}
  </div>;
}
