import { expect, test } from 'vitest';
import { UploadController } from '../../src/features/uploads/controller.js';
import { transferEstimate, taskGroup } from '../../src/features/tasks/transfers.js';

test('續傳只計算這次送出的位元組，等待或已送完不臆測時間', () => {
  const start = { time: 100, offset: 4000 };
  expect(transferEstimate(start, 5000, 8000, 2100)).toEqual({ rate: 500, seconds: 6 });
  expect(transferEstimate(start, 4000, 8000, 2100)).toBeUndefined();
  expect(transferEstimate(start, 8000, 8000, 2100)).toBeUndefined();
  expect(transferEstimate(start, 5000, 8000, 100)).toBeUndefined();
});

test('工作分類保留中斷、部分完成及續傳，不把取消中視為完成', () => {
  expect(['partial', 'interrupted', 'needs_review', 'resume', 'error', 'failed'].map(taskGroup)).toEqual(Array(6).fill('attention'));
  expect(taskGroup('cancelling')).toBe('active');
  expect(taskGroup('cancelled')).toBe('ended');
});

test('不能以重試繞過同批檔名衝突或重新送出已取消項目', async () => {
  const uploads = new UploadController('', () => {}, () => {});
  const file = new File(['a'], '重複.txt');
  uploads.enqueue([file, file], false, { entryId: 'test', label: '測試', parent: '' });
  const id = uploads.getSnapshot().jobs[0]?.id;
  if (!id) throw Error('缺少上傳項目');
  uploads.retry(id, file);
  expect(uploads.getSnapshot().jobs[0]?.phase).toBe('error');
  await uploads.cancel(id);
  uploads.retry(id, file);
  expect(uploads.getSnapshot().jobs[0]?.phase).toBe('cancelled');
  uploads.dispose();
});