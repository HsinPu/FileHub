import { useEffect, useState } from 'react';
import { Button, Input, Tag } from 'antd';
import { Type } from 'typebox';
import { AdminUserSchema, type AdminUser } from '@filehub/contracts';
import { AdminList, Editor } from './Editor.js';
import type { SaveSetting, DirtySetting } from './types.js';

export function AccountSettings({users, save, onDirty}: {users: AdminUser[]; save: SaveSetting; onDirty: DirtySetting}) {
  const [editor, setEditor] = useState<'create' | AdminUser>();
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminUser['role']>('member');
  const target = typeof editor === 'object' ? editor : undefined;
  const title = target ? '重設帳號密碼' : '建立帳號';
  useEffect(() => { onDirty('accounts', Boolean(username || password || role !== 'member')); }, [username, password, role, onDirty]);
  function cancel() {
    setEditor(undefined); setUsername(''); setPassword(''); setRole('member');
  }
  const update = (user: AdminUser, value: {enabled?: boolean; role?: AdminUser['role']}) =>
    void save(`/api/admin/users/${user.id}`, AdminUserSchema, value);
  return <>
    <AdminList title="帳號與角色" action={<Button type="primary" onClick={() => setEditor('create')}>建立帳號</Button>}
      rows={users.map(user => <li key={user.id}>
        <div className="admin-identity"><strong>{user.username}</strong>
          <div><Tag>{user.role === 'admin' ? '管理員' : '一般帳號'}</Tag><Tag>{user.enabled ? '啟用中' : '已停用'}</Tag></div>
        </div>
        <div className="admin-actions">
          <Button aria-label={`重設密碼 ${user.username}`} onClick={() => setEditor(user)}>重設密碼</Button>
          <Button aria-label={`${user.role === 'admin' ? '改為一般帳號' : '升為管理員'} ${user.username}`}
            onClick={() => update(user, {role:user.role === 'admin' ? 'member' : 'admin'})}>{user.role === 'admin' ? '改為一般帳號' : '升為管理員'}</Button>
          <Button danger={user.enabled} aria-label={`${user.enabled ? '停用' : '啟用'} ${user.username}`}
            onClick={() => update(user, {enabled:!user.enabled})}>{user.enabled ? '停用' : '啟用'}</Button>
        </div>
      </li>)}>
      停用或角色變更會結束該帳號的既有登入。至少保留一位啟用中的管理員。
    </AdminList>
    <Editor open={!!editor} title={title} submit={title} cancel={cancel}
      disabled={[...password].length < 15 || (!target && !/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/.test(username))}
      onSave={() => target ? save(`/api/admin/users/${target.id}/password`, Type.Null(), {password})
        : save('/api/admin/users', AdminUserSchema, {username, password, role})}>
      {target ? <p>重設密碼的帳號：<strong>{target.username}</strong></p> : <>
        <label htmlFor="admin-create-name">新帳號</label>
        <Input id="admin-create-name" value={username} maxLength={32} autoComplete="off" onChange={event => setUsername(event.target.value)}/>
        <label htmlFor="admin-create-role">初始角色</label>
        <select id="admin-create-role" value={role} onChange={event => setRole(event.target.value === 'admin' ? 'admin' : 'member')}>
          <option value="member">一般帳號</option><option value="admin">管理員</option>
        </select>
      </>}
      <label htmlFor="admin-password">{target ? '重設的新密碼' : '初始密碼'}（15–128 字元）</label>
      <Input.Password id="admin-password" value={password} maxLength={128} autoComplete="new-password" onChange={event => setPassword(event.target.value)}/>
    </Editor>
  </>;
}
