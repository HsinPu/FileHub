import '../../theme/sharing.css';
import { useEffect,useRef,useState } from 'react';
import { Alert,Button,Input,Modal } from 'antd';
import { ShareSchema,type Share,type ShareCreate,type ResourceMetadata } from '@filehub/contracts';
import { api,errorText } from '../../lib/client.js';
import { ApiClientError } from '../../lib/api.js';
import { appHref } from '../../lib/paths.js';
import { browserUuid } from '../../lib/uuid.js';
export function ShareDialog({entry,resource,csrf,onExpired,onClose}:{entry:string;resource:ResourceMetadata;csrf:string;onExpired():void;onClose():void}){
  const [password,setPassword]=useState(''),[days,setDays]=useState(1),[attempt,setAttempt]=useState<Pick<ShareCreate, 'id' | 'secret'>>(),[result,setResult]=useState<Share>(),[pending,setPending]=useState(false),[error,setError]=useState<string>(),[open,setOpen]=useState(true);
  const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const failed=(reason:unknown)=>{if(!alive.current)return;if(reason instanceof ApiClientError&&reason.status===401)onExpired();else setError(errorText(reason));};
  const submit=async()=>{if(pending||attempt)return;const secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');const body:ShareCreate={id:browserUuid(),entryId:entry,path:resource.path,version:resource.version,secret,expiresAt:new Date(Date.now()+days*86400000).toISOString(),...(password?{password}:{})};setAttempt({ id: body.id, secret });setPending(true);setError(undefined);setPassword('');try{const value=await api('/api/shares',ShareSchema,{method:'POST',csrf,body});if(alive.current)setResult(value);}catch(reason){failed(reason);}finally{if(alive.current)setPending(false);}};
  const query=async()=>{if(!attempt||pending)return;setPending(true);setError(undefined);try{const value=await api(`/api/shares/${attempt.id}`,ShareSchema);if(alive.current)setResult(value);}catch(reason){failed(reason);}finally{if(alive.current)setPending(false);}};
  const link=attempt&&result?`${window.location.origin}${appHref(`/?share=${result.id}#${attempt.secret}`)}`:'';
  const [copyMessage, setCopyMessage] = useState('');
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      if (alive.current) setCopyMessage('已複製分享連結。');
    } catch {
      if (!alive.current) return;
      const field = document.querySelector<HTMLTextAreaElement>('#share-link');
      field?.focus(); field?.select();
      setCopyMessage('已選取連結，請手動複製。');
    }
  };
  const shortPassword = Boolean(password && [...password].length < 15);
  return <Modal centered width={400} className="file-action-dialog" open={open} title="建立公開分享" onCancel={()=>setOpen(false)} afterClose={onClose} keyboard={!pending} closable={!pending} maskClosable={!pending} footer={<><Button onClick={()=>setOpen(false)} disabled={pending}>關閉</Button>{!result&&(attempt?<Button aria-label="查詢建立結果" aria-busy={pending} disabled={pending} onClick={()=>void query()} loading={pending}>查詢建立結果</Button>:<Button type="primary" aria-label="建立分享" aria-busy={pending} onClick={()=>void submit()} disabled={pending || shortPassword} loading={pending}>建立分享</Button>)}</>}>
    <div className="share-form share-create">
      <strong className="share-name">{resource.name}</strong>
      {error && <Alert type="error" showIcon title={error}/>}
      {result ? <>
        <Alert type="success" title="分享已建立" description="請保存連結，關閉後無法再次取得完整連結。"/>
        <label htmlFor="share-link">分享連結</label>
        <Input.TextArea id="share-link" value={link} readOnly autoSize={{minRows:3,maxRows:5}}/>
        <Button type="primary" autoFocus onClick={() => void copy()}>複製連結</Button>
        {copyMessage && <p role="status">{copyMessage}</p>}
        <p>到期：{new Date(result.expiresAt).toLocaleString('zh-TW')}<br/>
          {result.passwordProtected ? '已設定密碼，建議分開傳送密碼和連結。' : '未設定密碼，持有連結即可存取。'}</p>
      </> : attempt ? <p role="status">請求已送出。結果未確認時請查詢狀態，勿另外建立相同分享。</p> : <>
        <p>持有連結的人可瀏覽及下載{resource.kind === 'directory' ? '此資料夾內的檔案' : '此檔案'}。可隨時到「分享管理」撤銷。</p>
        <label htmlFor="share-days">有效期間</label>
        <select id="share-days" value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={1}>1 天</option><option value={7}>7 天</option><option value={30}>30 天</option>
        </select>
        <label htmlFor="share-password">分享密碼（選填，15–128 字元）</label>
        <Input.Password id="share-password" value={password} maxLength={128} autoComplete="new-password" aria-invalid={shortPassword}
          aria-describedby="share-password-hint" onChange={event => setPassword(event.target.value)}/>
        <p className="subtle" id="share-password-hint" role="status">{shortPassword ? '密碼至少需要 15 個字元。' : password ? '開啟時須輸入密碼。' : '留空則不需密碼。'}</p>
      </>}
    </div>
  </Modal>;
}
