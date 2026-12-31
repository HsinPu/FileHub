import { expect, test } from 'vitest';
import { matchesType, recentSearches } from '../../src/features/search/model.js';

test('依已回傳項目的類型及副檔名篩選，不把目錄或連結當成圖片', () => {
  const file = { name: '旅遊.JPG', kind: 'file' } as const;
  expect(matchesType(file, 'image')).toBe(true);
  expect(matchesType({ ...file, kind: 'directory' }, 'image')).toBe(false);
  expect(matchesType({ ...file, kind: 'link' }, 'file')).toBe(false);
  expect(matchesType({ ...file, kind: 'directory' }, 'directory')).toBe(true);
  expect(matchesType({ ...file, name: '旅遊.JPG.zip' }, 'image')).toBe(false);
  expect(matchesType({ ...file, name: '報告.pdf' }, 'document')).toBe(true);
  expect(matchesType({ ...file, kind: 'other' }, 'all')).toBe(true);
});

test('最近搜尋只保留同一工作區的五個不同名稱，清除不影響其他工作區', () => {
  const a = {}, b = {};
  for (const text of ['1','2','3','4','5','6','4','  ']) recentSearches(a).add(text);
  expect(recentSearches(a).list()).toEqual(['4','6','5','3','2']);
  expect(recentSearches(b).list()).toEqual([]);
  recentSearches(b).add('私人');
  recentSearches(a).clear();
  expect(recentSearches(a).list()).toEqual([]);
  expect(recentSearches(b).list()).toEqual(['私人']);
});
