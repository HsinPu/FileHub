import type { ResourceMetadata } from '@filehub/contracts';

export const typeLabels = {
  all: '所有類型', directory: '資料夾', file: '所有檔案', image: '圖片',
  document: '文件', media: '影音', archive: '壓縮檔',
};
export type SearchType = keyof typeof typeLabels;
const extensions = {
  image: /\.(png|jpe?g|webp|gif|svg|bmp|heic|avif|tiff?)$/i,
  document: /\.(txt|md|pdf|docx?|odt|rtf|csv|xlsx?|ods|pptx?|odp)$/i,
  media: /\.(mp3|wav|ogg|flac|m4a|mp4|mkv|webm|mov|avi)$/i,
  archive: /\.(zip|gz|tgz|tar|7z|rar|xz|bz2)$/i,
};
export function matchesType(item: Pick<ResourceMetadata, 'kind' | 'name'>, type: SearchType) {
  if (type === 'all') return true;
  if (type === 'directory' || type === 'file') return item.kind === type;
  return item.kind === 'file' && extensions[type].test(item.name);
}

// WorkspaceShell 的 React setter 隨登入畫面卸載而失效，換目錄則保持相同。
// 只記送出的文字，不記入口、路徑或結果，也不寫入瀏覽器儲存空間。
const histories = new WeakMap<object, readonly string[]>();
export function recentSearches(owner: object) {
  const list = () => histories.get(owner) ?? [];
  return {
    list,
    add(text: string) {
      if (text.trim()) histories.set(owner, [text, ...list().filter(item => item !== text)].slice(0, 5));
      return list();
    },
    clear() { histories.delete(owner); return list(); },
  };
}
