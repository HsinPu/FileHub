import { expect, test } from 'vitest';
import { galleryImages, pdfPageCount, pdfScale } from '../../src/features/previews/gallery.js';

test('圖庫僅依本頁順序列入授權且在預覽上限內的圖片', () => {
  const file = {kind:'file', canDownload:true, name:'photo.PNG', size:16 * 1024 * 1024};
  const last = {...file, name:'end.webp'};
  expect(galleryImages([file, {...file,canDownload:false}, {...file,kind:'directory'}, {...file,name:'x.svg'}, {...file,size:file.size+1}, last])).toEqual([file,last]);
});

test('PDF 限制頁數及畫布，拒絕異常尺寸', () => {
  expect(pdfPageCount(2)).toBe(2);
  expect(pdfPageCount(10000)).toBe(100);
  for (const invalid of [Infinity, NaN, -1, 0, 1.5]) expect(() => pdfPageCount(invalid)).toThrow();
  expect(pdfScale(300,200)).toBe(1.5);
  expect(pdfScale(20000,300)).toBe(0.08);
  for (const invalid of [Infinity, NaN, -1, 0]) expect(() => pdfScale(10,invalid)).toThrow();
});
