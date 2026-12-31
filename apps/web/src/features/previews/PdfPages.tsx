import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Spin } from 'antd';
import { drawPdf } from './pdf.js';
import { pdfPageCount } from './gallery.js';

export function PdfPages({ bytes }: { bytes: Uint8Array<ArrayBuffer> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<'loading'|'ready'|'error'>('loading');
  const limit = total && pdfPageCount(total);
  const go = (next: number) => { setStatus('loading'); setPage(next); };
  useEffect(() => {
    if (!canvas.current) return;
    const controller = new AbortController();
    void drawPdf(bytes, canvas.current, controller.signal, page).then(count => {
      if (!controller.signal.aborted) { setTotal(count); setStatus('ready'); }
    }, () => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [bytes,page]);
  return <>
    <div className="preview-content kind-pdf">
      {status === 'loading' && <p role="status"><Spin size="small"/> 正在載入預覽。</p>}
      {status === 'error' && <Alert type="warning" title="預覽載入失敗或內容不支援。可重試預覽或下載原檔。"/>}
      <div className="pdf-sheet" hidden={status !== 'ready'} style={{width:`${zoom}%`,height:`${zoom}%`}}>
      <canvas key={page} ref={canvas} role="img" aria-label={page === 1 ? 'PDF 第一頁預覽' : `PDF 第 ${page} 頁預覽`} hidden={status !== 'ready'}/>
      </div>
    </div>
    {total > limit && <p role="status">共 {total} 頁，僅預覽前 {limit} 頁。完整內容請下載原檔。</p>}
    {limit > 0 && <nav className="media-controls" aria-label="PDF 分頁">
      {limit > 1 && <>
      <Button type="text" aria-label="第一頁" disabled={page===1} onClick={()=>go(1)}>«</Button>
      <Button type="text" disabled={page===1} onClick={()=>go(page-1)}>上一頁</Button>
      <span aria-live="polite">{page} / {limit}</span>
      <Button type="text" disabled={page===limit} onClick={()=>go(page+1)}>下一頁</Button>
      <Button type="text" aria-label="最後一頁" disabled={page===limit} onClick={()=>go(limit)}>»</Button>
      </>}
      <Button type="text" aria-label="縮小 PDF" disabled={zoom <= 100} onClick={()=>setZoom(zoom-50)}>−</Button>
      <Button type="text" aria-label="重設 PDF 縮放" onClick={()=>setZoom(100)}>{zoom}%</Button>
      <Button type="text" aria-label="放大 PDF" disabled={zoom >= 300} onClick={()=>setZoom(zoom+50)}>＋</Button>
    </nav>}
  </>;
}