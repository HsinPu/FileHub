import { test, expect } from './fixtures.js';
import { login, openSettings } from './actions.js';

test('第二頁儲存每頁 100 筆只送一次偏好，返回及歷史導覽均顯示全部 55 筆', async ({ page, workspaceData }) => {
  await page.goto(`/?entry=${workspaceData.managed}&path=${encodeURIComponent('大量檔案')}&sort=name&direction=asc&filter=item`);
  await login(page);
  await expect(page.getByText('55 個項目', { exact: true })).toBeVisible();
  await page.getByRole('listitem', { name: '2', exact: true }).click();
  const rows = page.locator('tr[data-row-key]');
  await expect(rows).toHaveCount(5);
  await expect(page.getByText('item-54.txt', { exact: true })).toBeVisible();
  const requests: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (/\/api\/(settings|entries|entries\/[^/]+\/uploads)$/.test(pathname)) requests.push(`${request.method()} ${pathname}`);
  });
  await openSettings(page);
  const size = page.getByLabel('每頁筆數', { exact: true });
  await expect(size).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const position = () => size.evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  const top = await position();
  await size.selectOption('100');
  await expect(page.getByText('有尚未儲存的變更')).toBeVisible();
  expect(Math.abs(await position() - top)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: '儲存偏好', exact: true }).click();
  await expect(page.getByText('設定已儲存。', { exact: true })).toBeVisible();
  expect(Math.abs(await position() - top)).toBeLessThanOrEqual(1);
  await size.selectOption('25');
  await expect(page.getByText('設定已儲存。')).toHaveCount(0);
  await size.selectOption('100');
  await expect(page.getByText('有尚未儲存的變更')).toHaveCount(0);
  expect.soft(requests).toEqual(['POST /api/settings']);
  await page.getByRole('button', { name: '返回檔案', exact: true }).click();
  const expectFirstPage = async () => {
    await expect(rows).toHaveCount(55);
    await expect(page.getByText('item-54.txt', { exact: true })).toBeVisible();
    const query = new URL(page.url()).searchParams;
    expect(query.get('filter')).toBe('item');
    expect(query.has('page')).toBe(false);
    expect(query.has('version')).toBe(false);
  };
  await expectFirstPage();
  await page.goBack();
  await expect(page.getByLabel('每頁筆數', { exact: true })).toHaveValue('100');
  await page.goBack();
  await expectFirstPage();
});