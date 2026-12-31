import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { png } from '../helpers/preview-data.js';
import { test, expect } from './fixtures.js';
import { login, searchInput, chooseStorage } from './actions.js';

test('長相對路徑預覽仍在視窗內；麵包屑與入口切換清除舊篩選', async ({ page, workspaceData }, info) => {
  const target = await workspaceData.prepareLongPreview();
  await page.goto(`/?entry=${workspaceData.managed}&path=${encodeURIComponent(target.path)}`); await login(page);
  await page.getByRole('button', { name: `預覽 ${target.name}`, exact: true }).click();
  const modal = page.getByRole('dialog'); await expect(modal.getByLabel('純文字預覽')).toHaveText('長相對路徑的安全純文字預覽');
  await modal.getByRole('button',{name:'預覽資訊',exact:true}).click();
  const path = modal.getByLabel('預覽相對路徑'); await path.focus();
  expect(await path.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const bounds = await modal.evaluate((element) => { const box = element.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, viewport: innerHeight }; });
  expect(bounds.top).toBeGreaterThanOrEqual(0); expect(bounds.bottom).toBeLessThanOrEqual(bounds.viewport);
  await page.screenshot({ path: info.outputPath('long-preview.png'), fullPage: false, animations: 'disabled' });
  await page.keyboard.press('Escape'); await expect(modal).toHaveCount(0);
  await (await searchInput(page)).fill('no-match'); await page.getByRole('button', { name: '搜尋', exact: true }).click();
  await expect(page.getByText('0 個項目', { exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: '目錄層級' }).getByRole('link', { name: '入口根目錄', exact: true }).click();
  await expect(page.getByLabel('搜尋名稱', { exact: true })).toHaveValue('');
  await (await searchInput(page)).fill('readme'); await page.getByRole('button', { name: '搜尋', exact: true }).click();
  await expect(page.getByText('1 個項目', { exact: true })).toBeVisible();
  await chooseStorage(page, '團隊資料');
  await expect(page.getByRole('navigation', { name: '目錄層級' })).toHaveAttribute('aria-description', '目前入口：團隊資料');
  await expect(page.getByLabel('搜尋名稱', { exact: true })).toHaveValue(''); expect(new URL(page.url()).searchParams.has('filter')).toBe(false);
});

test('圖片縮放、相鄰圖片依本頁順序切換，下載與焦點跟隨正確項目', async ({page,workspaceData}) => {
  const path = await workspaceData.preparePreviewScene();
  await writeFile(join(dirname(workspaceData.uploadDirectory),'managed',path,'z.png'),png(320,180));
  await page.goto(`/?entry=${workspaceData.managed}&path=${encodeURIComponent(path)}`); await login(page);
  const start=page.getByRole('button',{name:'預覽 viewport.png',exact:true}); await start.click();
  const modal=page.getByRole('dialog'); const image=modal.getByAltText('viewport.png');
  await expect(image).toBeVisible(); await expect(modal).not.toHaveClass(/ant-zoom-(appear|enter)/);
  const width=await image.evaluate(el=>el.clientWidth);
  await modal.getByRole('button',{name:'放大圖片'}).click();
  await expect.poll(()=>image.evaluate(el=>el.clientWidth)).toBeGreaterThan(width);
  await modal.getByRole('button',{name:'下一張'}).click();
  await expect(modal.getByAltText('z.png')).toHaveJSProperty('naturalWidth',320);
  await expect(modal.getByRole('link',{name:'下載原檔'})).toHaveAttribute('href',/z\.png&version=/);
  await expect(modal.getByRole('button',{name:'下一張'})).toBeDisabled();
  await page.keyboard.press('ArrowLeft'); await expect(image).toBeVisible();
  await page.keyboard.press('Escape'); await expect(start).toBeFocused();
});
