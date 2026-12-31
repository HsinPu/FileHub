import { useId, useState, type ReactNode } from 'react';
import { Button, Drawer, Pagination } from 'antd';
import { cssVariables } from '../../theme/index.js';

export function AdminList({ title, action, children, rows }: {
  title: string; action: ReactNode; children: ReactNode; rows: ReactNode[];
}) {
  const [page, setPage] = useState(1);
  const size = 5, current = Math.min(page, Math.ceil(rows.length / size) || 1);
  return <section className="admin-list" aria-label={title}>
    <div className="admin-heading"><h2>{title}</h2>{action}</div>
    <p>{children}</p>
    {rows.length ? <ul>{rows.slice((current - 1) * size, current * size)}</ul> : <p>目前沒有資料。</p>}
    <Pagination simple={{readOnly:true}} hideOnSinglePage current={current} pageSize={size}
      total={rows.length} showSizeChanger={false} onChange={setPage}/>
  </section>;
}

export function Editor({ title, open, cancel, submit, disabled, children, onSave, remove }: {
  title: string; open: boolean; cancel(): void; submit: string; disabled: boolean;
  children: ReactNode; onSave(): Promise<boolean>; remove?: () => Promise<boolean>;
}) {
  const formId = useId();
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<boolean>) {
    if (busy) return;
    setBusy(true);
    try { if (await action()) cancel(); } finally { setBusy(false); }
  }
  return <Drawer open={open} destroyOnHidden title={title} aria-label={title} size="min(420px, 100vw)"
    rootClassName="admin-editor" styles={{root:cssVariables}} closable={false} mask={{closable:false}}
    onClose={() => { if (!busy) cancel(); }}
    footer={<div className="admin-actions">
      <Button disabled={busy} onClick={cancel}>取消</Button>
      <Button type="primary" htmlType="submit" form={formId} disabled={busy || disabled}>{submit}</Button>
    </div>}>
    <form id={formId} aria-busy={busy} onSubmit={event => {
      event.preventDefault();
      if (!disabled) void run(onSave);
    }}>
      <fieldset disabled={busy} className="settings-form">
        {children}
        {remove && <Button danger onClick={() => void run(remove)}>移除所選候選</Button>}
      </fieldset>
    </form>
  </Drawer>;
}