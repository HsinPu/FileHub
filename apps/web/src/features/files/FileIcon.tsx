import type { ResourceMetadata } from '@filehub/contracts';

// File type only; availability of a preview is determined by the server.
function category(ext: string) {
  if (/^(png|jpe?g|webp|gif|svg|bmp|heic)$/.test(ext)) return 'picture';
  if (/^(csv|xlsx?|ods|db)$/.test(ext)) return 'sheet';
  if (/^(mp3|wav|ogg|flac|m4a)$/.test(ext)) return 'audio';
  if (/^(mp4|mkv|webm|mov)$/.test(ext)) return 'video';
  if (/^(zip|gz|tar|7z|rar)$/.test(ext)) return 'archive';
  if (ext === 'pdf') return 'pdf';
  return 'document';
}

export function FileIcon({ resource }: { resource: Pick<ResourceMetadata, 'kind' | 'name'> }) {
  if (resource.kind === 'directory') return <svg className="file-kind directory" aria-hidden="true" viewBox="0 0 32 32">
    <path fill="#318ae0" d="M1 8Q1 5 4 5h8l4 3h12q3 0 3 3v13H1Z"/>
    <rect x="3" y="10" width="26" height="8" rx="2" fill="#e5f4ff"/>
    <rect x="1" y="12" width="30" height="15" rx="3" fill="#63bafa"/>
    <path fill="#52abf3" d="M1 23l30-6v7q0 3-3 3H4q-3 0-3-3z"/>
  </svg>;
  if (resource.kind !== 'file') return <span className="tool-icon file-kind" aria-hidden="true">link_off</span>;
  const ext = /[.]([a-z0-9]{1,5})$/i.exec(resource.name)?.[1]?.toLowerCase() ?? '';
  return <svg className={`file-kind file ${category(ext)}`} aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">
    <path d="M7 2h13l7 7v18q0 3-3 3H7q-2 0-2-3V5q0-3 2-3"/>
    <path fill="#ffffff80" d="M19 2v8h8"/>
    {ext && ext.length <= 4 ? <text x="16" y="23" fontSize={ext.length === 4 ? 7 : 8} fontWeight="700" textAnchor="middle" fill="white">{ext.toUpperCase()}</text>
      : <path stroke="white" strokeWidth="2" d="M10 16h12m-12 5h9"/>}
  </svg>;
}
