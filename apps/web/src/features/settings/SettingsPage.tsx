import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Button, Spin } from 'antd';
import type { TSchema } from 'typebox';
import { AdminSnapshotSchema, PreferencesSchema, UPLOAD_LIMITS, type Preferences, type SessionResponse } from '@filehub/contracts';
import { api, errorText } from '../../lib/client.js';
import { ApiClientError } from '../../lib/api.js';
import { useResource } from '../../lib/useResource.js';
import { type Location, type RegisterNavigationGuard } from '../files/navigation.js';
import { ToolIcon } from '../../app/ToolIcon.js';
import { PersonalSettings } from './PersonalSettings.js';
import { AccountSettings } from './AccountSettings.js';
import { StorageSettings } from './StorageSettings.js';

export function SettingsPage({ navigation, preferences, onPreferencesSaved, session, location, navigate, registerGuard, onExpired, onPasswordChanged, onChanged, onBack }: {
  preferences: ReturnType<typeof useResource<typeof PreferencesSchema>>; onPreferencesSaved(value: Preferences): void;
  navigation: ReactNode; session: SessionResponse; location: Location; navigate(next: Location, replace?: boolean): boolean; registerGuard: RegisterNavigationGuard;
  onExpired(): void; onPasswordChanged(): void; onChanged(): void; onBack(): void;
}) {
  const administrator = session.user.role === 'admin', section = location.section ?? 'personal';
  const denied = !administrator && section !== 'personal';

  const admin = useResource(administrator && section !== 'personal' ? '/api/admin' : null, AdminSnapshotSchema, onExpired, true);
  const [busy, setBusy] = useState(false), busyRef = useRef(false), [error, setError] = useState<string>(), [notice, setNotice] = useState<string>(), [dirty, setDirty] = useState<Record<string, boolean>>({});
  const resource = section === 'personal' ? preferences : admin;
  useEffect(() => {
    if (!notice || busy) return;
    const timer = window.setTimeout(() => setNotice(undefined), 3500);
    return () => window.clearTimeout(timer);
  }, [notice, busy]);
  const unsaved = Object.values(dirty).some(Boolean);
  const onDirty = useCallback((key: string, value: boolean) => { if (value) setNotice(undefined); setDirty(prior => prior[key] === value ? prior : { ...prior, [key]: value }); }, []);
  useLayoutEffect(() => { setDirty({}); setError(undefined); setNotice(undefined); }, [section]);
  useLayoutEffect(() => registerGuard(() => {
    if (busyRef.current) { setNotice('正在儲存，完成後才能離開。'); return false; }
    return !unsaved || window.confirm('仍有未儲存的輸入，確定捨棄並離開？');
  }), [registerGuard, unsaved]);
  useEffect(() => {
    if (!unsaved && !busy) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', unload); return () => window.removeEventListener('beforeunload', unload);
  }, [unsaved, busy]);
  const save = async (url: string, schema: TSchema, body: unknown, options?: { refresh?: boolean }) => {
    if (busyRef.current) return false;
    busyRef.current = true; setBusy(true); setError(undefined); setNotice(undefined);
    try {
      const request = { method: 'POST' as const, csrf: session.csrfToken, ...(body === undefined ? {} : { body }) };
      if (url === '/api/settings') {
        onPreferencesSaved(await api(url, PreferencesSchema, request));
      } else {
        await api(url, schema, request);
        if (options?.refresh !== false) { admin.reload(); onChanged(); }
      }
      setNotice('設定已儲存。');
      return true;
    } catch (reason) {
      setNotice(undefined);
      if (reason instanceof ApiClientError && reason.status === 401) onExpired();
      else setError(reason instanceof ApiClientError && reason.code === 'FORBIDDEN' && url === '/api/settings/password' ? '目前密碼不正確，請重新輸入。' : reason instanceof ApiClientError && reason.code === 'CONFLICT' ? '名稱重複、資料狀態已變更，或此操作會移除最後一位管理員。請重新整理後確認。' : errorText(reason));
      return false;
    } finally { busyRef.current = false; setBusy(false); }
  };
  return <section className="settings-page" aria-label="設定頁面">
    <header className="settings-title"><h1>設定</h1>
      <div className="management-buttons">
        <Button type="text" aria-label="重新整理設定" title="重新整理設定" disabled={busy || denied} loading={resource.loading}
          onClick={()=>{resource.reload();setError(undefined);setNotice(undefined);}}><ToolIcon name="refresh"/></Button>
        <Button onClick={onBack}><ToolIcon name="back"/>返回檔案</Button>
      </div>
    </header>
    <div className="settings-center">{navigation}<div className="settings-content" onChangeCapture={() => setNotice(undefined)}>
    {denied ? <Alert type="warning" showIcon title="沒有權限開啟這個設定分類" action={<Button onClick={() => navigate({ ...location, section: 'personal' })}>前往個人設定</Button>}/> : <>
      <div className="settings-feedback" aria-live="polite">
        {error || resource.error ? <Alert type="error" showIcon title={error ?? errorText(resource.error)}/>
          : notice && (busy || !unsaved) ? <Alert type="info" showIcon title={notice}/> : null}
      </div>
      <div className="settings-save-status" role="status">
        {busy ? <span><Spin size="small"/> 正在儲存</span> : unsaved ? <span>有尚未儲存的變更</span> : null}
      </div>
      {resource.loading && !resource.value && <Spin size="small"/>}
      <fieldset disabled={busy} aria-busy={busy} className={`settings-fieldset settings-section-${section}`} key={section}>
        {section === 'personal' && preferences.value && <PersonalSettings value={preferences.value} save={save} onDirty={onDirty} onPasswordChanged={onPasswordChanged}/>}
        {administrator && section === 'personal' && <details className="settings-info">
          <summary>系統資訊與上傳限制</summary>
          <p>FileHub v{__FILEHUB_VERSION__} · 目前版本的固定限制，無法在網頁修改。</p>
          <ul>
            <li>單檔上限：{UPLOAD_LIMITS.fileBytes / 1024 ** 3} GiB</li>
            <li>分段大小：{UPLOAD_LIMITS.chunkBytes / 1024 ** 2} MiB</li>
            <li>個人暫存上限：{UPLOAD_LIMITS.userBytes / 1024 ** 3} GiB</li>
          </ul>
        </details>}
        {section === 'accounts' && admin.value && <AccountSettings users={admin.value.users} save={save} onDirty={onDirty}/>}
        {(section === 'storage' || section === 'grants') && admin.value && <StorageSettings section={section} value={admin.value} save={save} onDirty={onDirty}/>}
      </fieldset>
    </>}
    </div></div>
  </section>;
}