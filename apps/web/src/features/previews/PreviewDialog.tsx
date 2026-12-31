import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Spin } from 'antd';
import { TEXT_PAGE_BYTES, PreviewResponseSchema, type ResourceMetadata } from '@filehub/contracts';
import { useResource } from '../../lib/useResource.js';
import { errorText } from '../../lib/client.js';
import { ApiClientError } from '../../lib/api.js';
import { appHref } from '../../lib/paths.js';
import { previewBytes } from './binary.js';
import { ToolIcon } from '../../app/ToolIcon.js';
import { PdfPages } from './PdfPages.js';
import { galleryImages } from './gallery.js';
import '../../theme/gallery.css';

export function PreviewDialog({ entry, resource, items, onSwitch, onExpired, onCancel }: { items: readonly ResourceMetadata[]; onSwitch(item: ResourceMetadata): void; entry: string; resource: ResourceMetadata; onExpired(): void; onCancel(): void }) {
  const [open, setOpen] = useState(true), [attempt, setAttempt] = useState(0), [details,setDetails]=useState(false);
  const [loadedImage,setLoadedImage] = useState<string>();
  const [zoom,setZoom] = useState(100);
  const images = galleryImages(items);
  const index = images.findIndex(item => item.path === resource.path && item.version === resource.version);
  const adjacent = index >= 0 && images.length > 1;
  const move = (step: number) => {
    const next = images[index+step];
    if (!adjacent || !next) return;
    setDetails(false); setLoadedImage(undefined); setZoom(100); onSwitch(next);
  };
  useEffect(() => {
    if (!open || !adjacent || details || zoom > 100) return;
    const handle = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    document.addEventListener('keydown',handle);
    return () => document.removeEventListener('keydown',handle);
  });
  const query = new URLSearchParams({ path: resource.path, version: resource.version });
  const base = `/api/entries/${entry}/preview`, info = useResource(open ? `${base}?${query}` : null, PreviewResponseSchema, onExpired);
  const close = () => { setOpen(false); };
  return <Modal open={open} title={<span title={resource.name}>預覽 {resource.name}</span>} rootClassName="preview-root" className={`preview-dialog${info.value?.kind==='text'?' text-preview':''}`} width="100%" closable={false} onCancel={close} afterClose={onCancel} destroyOnHidden footer={null}>
    <div className="preview-tools" role="group" aria-label="預覽工具列"><Button type="text" aria-label="關閉預覽" title="關閉預覽" onClick={close}><ToolIcon name="close"/></Button><div className="preview-actions"><Button type="text" aria-label="重試預覽" title="重試預覽" onClick={()=>{setLoadedImage(undefined);setZoom(100);setAttempt(value=>value+1);info.reload();}}><ToolIcon name="refresh"/></Button><Button type="text" aria-label="下載原檔" title="下載原檔" href={appHref(`/api/entries/${entry}/download?${query}`)}><ToolIcon name="download"/></Button><Button type="text" aria-label="預覽資訊" title="預覽資訊" aria-expanded={details} aria-controls="preview-details" onClick={()=>setDetails(!details)}><ToolIcon name="info"/></Button></div></div>
    <div id="preview-details" className="preview-details" hidden={!details}><p className="preview-path" tabIndex={0} aria-label="預覽相對路徑">{resource.path}</p><p>安全預覽；文字唯讀，PDF 最多預覽前 100 頁。完整內容請下載原檔。</p></div>
    {info.loading && <p role="status"><Spin size="small"/> 正在檢查預覽。</p>}
    {!!info.error && <Alert type="error" title={errorText(info.error)}/>}
    {info.value?.kind === 'unsupported' && <Alert type="info" title={info.value.reason === 'size' ? '檔案超過預覽上限，請下載原檔。' : '目前無法預覽此格式或內容，請下載原檔。'}/>}
    {open && info.value && info.value.kind !== 'unsupported' && <PagedPreview onImageReady={()=>setLoadedImage(resource.path)} zoom={zoom} key={`${entry}:${resource.path}:${resource.version}:${attempt}`} size={info.value.resource.size ?? 0} url={`${base}/content?${query}`} kind={info.value.kind} name={resource.name} onExpired={onExpired}/>}
    {(adjacent || loadedImage === resource.path) && <nav className="media-controls" aria-label="圖片工具">
      {adjacent && <>
        <Button type="text" aria-label="上一張" disabled={index===0} onClick={()=>move(-1)}>‹</Button>
        <span aria-live="polite" title="本頁圖片">{index+1} / {images.length}</span>
        <Button type="text" aria-label="下一張" disabled={index===images.length-1} onClick={()=>move(1)}>›</Button>
      </>}
      {loadedImage === resource.path && <>
        <Button type="text" aria-label="縮小圖片" disabled={zoom<=50} onClick={()=>setZoom(zoom-25)}>−</Button>
        <Button type="text" aria-label="重設縮放" title="重設縮放" onClick={()=>setZoom(100)}><span aria-live="polite">{zoom}%</span></Button>
        <Button type="text" aria-label="放大圖片" disabled={zoom>=400} onClick={()=>setZoom(zoom+25)}>＋</Button>
      </>}
    </nav>}
  </Modal>;
}
type ContentProps = { onImageReady(): void; zoom: number; url: string; kind: 'image' | 'text' | 'pdf'; name: string; onExpired(): void };

function PagedPreview({ size, ...props }: ContentProps & { size: number }) {
  const [page, setPage] = useState(1);
  const [fontSize, setFontSize] = useState(18);
  if (props.kind !== 'text') return <PreviewContent {...props}/>;
  const pages = Math.max(1, Math.ceil(size / TEXT_PAGE_BYTES));
  return <>
    <div className="reader-type" role="group" aria-label="閱讀字級">
      <span>純文字 · 唯讀</span>
      <Button type="text" aria-label="縮小文字" disabled={fontSize <= 14} onClick={() => setFontSize(size => Math.max(14, size - 2))}>A−</Button>
      <span aria-live="polite">{fontSize} px</span>
      <Button type="text" aria-label="放大文字" disabled={fontSize >= 28} onClick={() => setFontSize(size => Math.min(28, size + 2))}>A＋</Button>
    </div>
    <PreviewContent key={page} fontSize={fontSize} {...props} url={`${props.url}&page=${page}`} preserveBom={page > 1}/>
    {pages > 1 && <nav className="text-pages" aria-label="純文字分頁">
      <Button size="small" aria-label="第一頁" disabled={page === 1} onClick={() => setPage(1)}>«</Button>
      <Button size="small" disabled={page === 1} onClick={() => setPage(page - 1)}>上一頁</Button>
      <span aria-live="polite">{page} / {pages}</span>
      <Button size="small" disabled={page === pages} onClick={() => setPage(page + 1)}>下一頁</Button>
      <Button size="small" aria-label="最後一頁" disabled={page === pages} onClick={() => setPage(pages)}>»</Button>
    </nav>}
  </>;
}

function PreviewContent({ onImageReady, zoom, url, kind, name, onExpired, preserveBom = false, fontSize }: ContentProps & { preserveBom?: boolean; fontSize?: number }) {
  const [dimensions,setDimensions] = useState<{width:number; height:number}>();
  const [state, setState] = useState<{ pdf?: Uint8Array<ArrayBuffer>; text?: string; image?: string; ready?: boolean; error?: string }>({});
  useEffect(() => {
    const controller = new AbortController(); let objectUrl: string | undefined;
    void (async () => {
      const { bytes, mime } = await previewBytes(url, controller.signal);
      if (controller.signal.aborted) return;
      if (kind === 'text' && mime === 'text/plain') setState({ text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: preserveBom }).decode(bytes), ready: true });
      else if (kind === 'image' && mime === 'image/jpeg') { objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime })); setState({ image: objectUrl }); }
      else if (kind === 'pdf' && mime === 'application/pdf') setState({ pdf: bytes });
      else throw new Error();
    })().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiClientError && error.status === 401) onExpired();
      else setState({ error: '預覽載入失敗或內容不支援。可重試預覽或下載原檔。' });
    });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url, kind, onExpired, preserveBom]);
  if (state.pdf) return <PdfPages bytes={state.pdf}/>;
  const width = dimensions ? `calc(min(${dimensions.width}px, 100cqw, ${100*dimensions.width/dimensions.height}cqh) * ${zoom/100})` : undefined;
  return <div className={`preview-content kind-${kind}`}>
    {!state.ready && !state.error && <p role="status"><Spin size="small"/> 正在載入預覽。</p>}
    {state.error && <Alert type="warning" title={state.error}/>}
    {state.text !== undefined && <pre style={{ fontSize }} tabIndex={0} aria-label="純文字預覽">{state.text}</pre>}
    {state.image && <div className="image-viewport" tabIndex={0} aria-label="圖片預覽"><img style={{width}} src={state.image} alt={name} onLoad={({currentTarget}) => {
      onImageReady(); setDimensions({width:currentTarget.naturalWidth, height:currentTarget.naturalHeight}); setState((value) => ({ ...value, ready: true })); }} onError={() => { setState({ error: '圖片無法顯示，可重試或下載原檔。' }); }}/></div>}
  </div>;
}
