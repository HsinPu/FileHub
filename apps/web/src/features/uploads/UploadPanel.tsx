import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { taskGroup, transferEstimate, type TaskFilter } from '../tasks/transfers.js';
import '../../theme/transfers.css';
import { Alert, Button, Dropdown, Progress, Tag } from 'antd';
import { canRetryUpload, UploadController, type UploadJob, type UploadTarget } from './controller.js';
import { ToolIcon } from '../../app/ToolIcon.js';
import { uploadSize } from './model.js';

export function UploadPicker({ controller, target, disabled, onSelected }: { controller: UploadController; target: UploadTarget; disabled: boolean; onSelected(): void }) {
  const files = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null);
  useEffect(() => { folder.current?.setAttribute('webkitdirectory', ''); }, []);
  const [zone, setZone] = useState<HTMLElement>();
  // FilePanel owns the listing; scope drops to the same mounted picker and target.
  useLayoutEffect(() => {
    const panel = files.current?.closest<HTMLElement>('.file-panel');
    if (!panel) return;
    const blocked = () => disabled || Boolean(panel.closest('[inert]') || document.querySelector('[aria-modal="true"]'));
    const over = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = blocked() ? 'none' : 'copy';
      setZone(panel);
    };
    const clear = () => setZone(undefined);
    const leave = (event: DragEvent) => {
      if (!(event.relatedTarget instanceof Node && panel.contains(event.relatedTarget))) clear();
    };
    const drop = (event: DragEvent) => {
      clear();
      const data = event.dataTransfer;
      if (!data?.types.includes('Files')) return;
      event.preventDefault();
      if (blocked()) return;
      const picked = Array.from(data.files);
      const items = Array.from(data.items).filter(item => item.kind === 'file');
      if (!picked.length || items.length > picked.length || items.some(item => item.webkitGetAsEntry?.()?.isDirectory)) controller.rejectDrop();
      else controller.enqueue(picked, false, target);
      onSelected();
    };
    panel.addEventListener('dragover', over);
    panel.addEventListener('dragleave', leave);
    panel.addEventListener('drop', drop);
    window.addEventListener('dragend', clear);
    return () => {
      panel.removeEventListener('dragover', over);
      panel.removeEventListener('dragleave', leave);
      panel.removeEventListener('drop', drop);
      window.removeEventListener('dragend', clear);
    };
  }, [controller, disabled, target, onSelected]);
  const selected = (input: HTMLInputElement, directory: boolean) => { const picked = Array.from(input.files ?? []); input.value = ''; if (!disabled && picked.length) { controller.enqueue(picked, directory, target); onSelected(); } };
  return <>{zone && createPortal(<div className="upload-drop-zone" role="status">
    <ToolIcon name="upload"/>{disabled ? '目前位置無法上傳' : `放開以上傳檔案至 ${target.label} / ${target.parent}`}
  </div>, zone)}<Dropdown disabled={disabled} trigger={['click']} menu={{ items: [{ key: 'files', label: '上傳檔案' }, { key: 'folder', label: '上傳資料夾' }], onClick: ({ key }) => { if (!disabled) (key === 'folder' ? folder : files).current?.click(); } }}><Button type="primary" className="upload-trigger" aria-label="上傳" title={disabled?'目前入口無法上傳':'上傳，或將檔案拖到清單'} disabled={disabled}><ToolIcon name="upload"/><span className="toolbar-label">上傳</span></Button></Dropdown>
    <input ref={files} type="file" hidden multiple disabled={disabled} aria-label="選擇上傳檔案" onChange={(event) => { selected(event.currentTarget, false); }}/>
    <input ref={folder} type="file" hidden multiple disabled={disabled} aria-label="選擇上傳資料夾" onChange={(event) => { selected(event.currentTarget, true); }}/></>;
}
const labels: Record<UploadJob['phase'], string> = { queued: '等待中', preparing: '準備／比對中', uploading: '傳送中', verifying: '驗證與發布中', completed: '已完成', error: '尚未完成', resume: '等待重新選檔', cancelled: '已取消', cancelling: '確認取消中' };
function Estimate({ job }: { job: UploadJob }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick(value => value + 1), 500);
    return () => window.clearInterval(timer);
  }, []);
  const estimate = job.started && transferEstimate(job.started, job.sent, job.size, performance.now());
  if (!estimate) return null;
  const { rate, seconds } = estimate;
  const remaining = seconds < 60 ? `${seconds} 秒` : `${Math.ceil(seconds / 60)} 分鐘`;
  return <p className="transfer-estimate">平均 {uploadSize(Math.max(1, Math.round(rate)))}/秒 · 預估還需 {remaining}</p>;
}
function Item({ job, controller }: { job: UploadJob; controller: UploadController }) {
  const input = useRef<HTMLInputElement>(null), title = useId(), busy = ['preparing', 'uploading', 'verifying', 'cancelling'].includes(job.phase);
  const percent = job.phase === 'completed' ? 100 : job.size ? Math.min(99, Math.floor(job.offset / job.size * 100)) : 0;
  return <li className="upload-item" aria-labelledby={title}>
    <div className="upload-item-heading"><strong id={title}>{job.path}</strong><Tag color={job.phase === 'completed' ? 'success' : job.phase === 'error' ? 'error' : 'default'}>{labels[job.phase]}</Tag></div>
    <p className="subtle upload-location">{job.target.label} / {job.target.parent ? `${job.target.parent}/` : ''}{job.path}</p>
    <Progress percent={percent} size="small" status={job.phase === 'error' ? 'exception' : job.phase === 'completed' ? 'success' : 'normal'} aria-label={`${job.path} 上傳進度`}/>
    <p className="upload-confirmed">已確認 {uploadSize(job.offset)} / {uploadSize(job.size)}{job.sent > job.offset ? `；本段已送出 ${uploadSize(job.sent - job.offset)}` : ''}</p>
    {job.phase === 'uploading' && job.sent < job.size && <Estimate job={job}/>}
    {job.message && <p className={job.phase === 'error' ? 'upload-error' : 'subtle'} role={job.phase === 'error' ? 'alert' : 'status'}>{job.message}</p>}
    {job.phase === 'completed' && job.session?.sha256 && <details className="task-details"><summary>驗證資訊</summary><p className="upload-checksum">SHA-256：{job.session.sha256}</p></details>}
    <div className="upload-item-actions">
      {canRetryUpload(job) && <>{job.file && <Button size="small" onClick={() => { controller.retry(job.id); }}>重試此項</Button>}<Button size="small" onClick={() => input.current?.click()}>重新選檔續傳</Button><input ref={input} type="file" hidden aria-label={`重新選檔 ${job.path}`} onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) controller.retry(job.id, file); event.currentTarget.value = ''; }}/></>}
      {!['completed', 'cancelled'].includes(job.phase) && <>{!job.invalidSelection && <Button size="small" disabled={busy || job.phase === 'queued'} onClick={() => { void controller.check(job.id); }}>查詢狀態</Button>}<Button size="small" disabled={job.phase === 'cancelling'} onClick={() => { void controller.cancel(job.id); }}>取消此項</Button></>}
    </div>
  </li>;
}
export function UploadPanel({ controller, filter = 'all' }: { controller: UploadController; filter?: TaskFilter }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const jobs = snapshot.jobs.filter(job => filter === 'all' || taskGroup(job.phase) === filter);
  if (!jobs.length && !snapshot.notice) return null;
  return <section className="upload-panel" aria-label="上傳面板"><div className="upload-panel-heading"><h2>上傳</h2><Button size="small" disabled={!jobs.some((job) => ['completed', 'cancelled'].includes(job.phase))} onClick={() => { controller.clearFinished(); }}>清除完成項目</Button></div>
    <details className="task-guidance"><summary>上傳限制與續傳</summary><p className="subtle">每檔最多 1 GiB；完成驗證後才發布，同名檔案不覆寫。資料夾僅建立含檔案的階層，空資料夾請另行新建。</p><p className="subtle">切換目錄保留上傳。重新整理後需重新選檔比對，24 小時後無法續傳；取消不會刪除已發布的檔案。</p></details>
    {snapshot.notice && <Alert type="error" title={snapshot.notice} showIcon/>}
    <ul className="upload-list" tabIndex={0} aria-label="上傳項目">{jobs.map((job) => <Item key={job.id} job={job} controller={controller}/>)}</ul>
  </section>;
}
