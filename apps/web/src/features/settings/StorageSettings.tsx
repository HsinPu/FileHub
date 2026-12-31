import { useEffect, useState } from 'react';
import { Button, Checkbox, Input, Tag } from 'antd';
import { Type } from 'typebox';
import { AdminEntrySchema, type AdminSnapshot, type AdminEntry } from '@filehub/contracts';
import { AdminList, Editor } from './Editor.js';
import type { DirtySetting, SaveSetting } from './types.js';

type Props = { value: AdminSnapshot; save: SaveSetting; onDirty: DirtySetting };
export function StorageSettings({section, ...props}: Props & {section: 'storage' | 'grants'}) {
  return section === 'storage' ? <Entries {...props}/> : <Grants {...props}/>;
}

function Entries({value, save, onDirty}: Props) {
  const [editor, setEditor] = useState<'create' | AdminEntry>();
  const [candidate, setCandidate] = useState(''), [label, setLabel] = useState('');
  const selected = typeof editor === 'object' ? editor : undefined;
  const available = value.candidates.filter(item => item.available);
  const validCandidate = available.some(item => item.id === candidate);
  useEffect(() => { onDirty('storage', Boolean(candidate || label !== (selected?.label ?? ''))); }, [candidate, label, selected, onDirty]);
  function cancel() { setEditor(undefined); setCandidate(''); setLabel(''); }
  return <>
    <AdminList title="入口狀態與寫入" action={<Button type="primary" onClick={() => setEditor('create')}>新增儲存入口</Button>}
      rows={value.entries.map(item => <li key={item.id}>
        <div className="admin-identity"><strong>{item.label}</strong>
          <div><Tag>{item.enabled ? '啟用中' : '已停用'}</Tag><Tag>{item.writable ? '允許寫入' : '唯讀'}</Tag></div>
        </div>
        <div className="admin-actions">
          <Button aria-label={`改名 ${item.label}`} onClick={() => { setEditor(item); setLabel(item.label); }}>改名</Button>
          <Button disabled={!item.enabled || (!value.writeSupported && !item.writable)} aria-label={`${item.writable ? '關閉寫入' : '開啟寫入'} ${item.label}`}
            onClick={() => void save(`/api/admin/entries/${item.id}/writable`, AdminEntrySchema, {enabled:!item.writable})}>{item.writable ? '關閉寫入' : '開啟寫入'}</Button>
          <Button danger={item.enabled} aria-label={`${item.enabled ? '停用入口' : '啟用入口'} ${item.label}`}
            onClick={() => void save(`/api/admin/entries/${item.id}`, AdminEntrySchema, {enabled:!item.enabled})}>{item.enabled ? '停用' : '啟用'}</Button>
        </div>
      </li>)}>
      寫入需入口與目錄授權同時允許。{!value.writeSupported && '目前為 Windows 唯讀開發環境。'}
    </AdminList>
    <Editor open={!!editor} cancel={cancel} title={selected ? '修改入口名稱' : '新增儲存入口'}
      submit={selected ? '儲存入口名稱' : '新增入口'} disabled={!label.trim() || (selected ? label === selected.label : !validCandidate)}
      onSave={() => selected ? save(`/api/admin/entries/${selected.id}`, AdminEntrySchema, {label})
        : save('/api/admin/entries', AdminEntrySchema, {candidateId:candidate, label})}
      {...(validCandidate && !selected ? {remove:() => save(`/api/admin/candidates/${candidate}/remove`, Type.Null(), undefined)} : {})}>
      {selected ? <p>要改名的入口：<strong>{selected.label}</strong></p> : <>
        <p>請先由主機管理者以 entry-offer 登記既有目錄。掛載與實體路徑由 OS／Compose 管理。</p>
        <label htmlFor="admin-candidate">儲存候選項目</label>
        <select id="admin-candidate" value={candidate} onChange={event => setCandidate(event.target.value)}>
          <option value="">{available.length ? '請選擇已登記的目錄' : '目前沒有可用的目錄'}</option>
          {available.map(item => <option key={item.id} value={item.id}>{item.label}（{item.kind === 'managed' ? '內建' : '外部'}）</option>)}
        </select>
      </>}
      <label htmlFor="admin-entry-label">{selected ? '新的入口名稱' : '入口顯示名稱'}</label>
      <Input id="admin-entry-label" value={label} maxLength={80} onChange={event => setLabel(event.target.value)}/>
    </Editor>
  </>;
}

type Grant = AdminSnapshot['grants'][number];
const blank = {userId:'', entryId:'', scope:'', canDownload:true, canWrite:false};
function Grants({value, save, onDirty}: Props) {
  const [editor, setEditor] = useState<'create' | Grant>();
  const [draft, setDraft] = useState(blank);
  const editing = typeof editor === 'object';
  const members = value.users.filter(user => user.enabled && user.role === 'member');
  const entries = value.entries.filter(entry => entry.enabled);
  const eligible = (grant: typeof blank) => members.some(user => user.id === grant.userId) && entries.some(entry => entry.id === grant.entryId);
  useEffect(() => {
    const prior = typeof editor === 'object' ? editor : blank;
    onDirty('grants', draft.userId !== prior.userId || draft.entryId !== prior.entryId || draft.scope !== prior.scope ||
      draft.canDownload !== prior.canDownload || draft.canWrite !== prior.canWrite);
  }, [editor, draft, onDirty]);
  function cancel() { setEditor(undefined); setDraft(blank); }
  return <>
    <AdminList title="現有目錄授權" action={<Button type="primary" onClick={() => setEditor('create')}>新增目錄授權</Button>}
      rows={value.grants.map(item => {
        const {userId, entryId, scope, canDownload, canWrite} = item;
        const username = value.users.find(user => user.id === userId)?.username;
        const label = value.entries.find(entry => entry.id === entryId)?.label;
        const name = `${username} ${label} ${scope || '根目錄'}`;
        return <li key={`${userId}:${entryId}:${scope}`}>
          <div className="admin-identity"><strong>{username}</strong>
            <span>{label} / {scope || '（入口根目錄）'}</span>
            <div><Tag>瀏覽</Tag>{canDownload && <Tag>下載</Tag>}{canWrite && <Tag>寫入</Tag>}</div>
          </div>
          <div className="admin-actions">
            <Button aria-label={`編輯 ${name}`} disabled={!eligible(item)} onClick={() => {
              setEditor(item); setDraft({userId, entryId, scope, canDownload, canWrite});
            }}>編輯</Button>
            <Button danger aria-label={`撤回 ${name}`} onClick={() => void save('/api/admin/grants/revoke', Type.Null(), {userId, entryId, scope})}>撤回</Button>
          </div>
        </li>;
      })}>
      同一帳號的目錄權限會合併。寫入還需在儲存空間開啟入口寫入。
    </AdminList>
    <Editor open={!!editor} cancel={cancel} title="新增或更新目錄授權" submit="儲存目錄授權"
      disabled={!eligible(draft)} onSave={() => save('/api/admin/grants', Type.Null(), draft)}>
      <label htmlFor="admin-grant-user">授權帳號</label>
      <select id="admin-grant-user" disabled={editing} value={draft.userId} onChange={event => setDraft({...draft, userId:event.target.value})}>
        <option value="">{members.length ? '請選擇' : '沒有啟用中的一般帳號'}</option>
        {members.map(item => <option key={item.id} value={item.id}>{item.username}</option>)}
      </select>
      <label htmlFor="admin-grant-entry">授權入口</label>
      <select id="admin-grant-entry" disabled={editing} value={draft.entryId} onChange={event => setDraft({...draft, entryId:event.target.value})}>
        <option value="">{entries.length ? '請選擇' : '沒有啟用中的入口'}</option>
        {entries.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <label htmlFor="admin-grant-scope">授權相對目錄</label>
      <Input id="admin-grant-scope" placeholder="留空代表入口根目錄" readOnly={editing} value={draft.scope} maxLength={1024}
        onChange={event => setDraft({...draft, scope:event.target.value})}/>
      <Checkbox checked={draft.canDownload} onChange={event => setDraft({...draft, canDownload:event.target.checked})}>允許下載</Checkbox>
      <Checkbox checked={draft.canWrite} onChange={event => setDraft({...draft, canWrite:event.target.checked})}>允許寫入（仍需入口開啟寫入）</Checkbox>
      <p>相同帳號、入口及目錄會更新原授權。只保留瀏覽時取消下載與寫入。</p>
    </Editor>
  </>;
}
