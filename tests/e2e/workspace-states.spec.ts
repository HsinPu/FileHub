import { test, expect } from './fixtures.js';
import { login, openSettings, fileAction } from './actions.js';

test('登入狀態確認失敗可重試，不顯示私人導覽', async ({ page }) => {
  await page.route('**/api/session', route => route.abort('failed'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '無法確認登入狀態' })).toBeVisible();
  await expect(page.getByRole('button', { name: '帳號選單' })).toHaveCount(0);
  await page.unroute('**/api/session');
  await page.getByRole('button', { name: '重試' }).click();
  await expect(page.getByLabel('帳號', { exact: true })).toBeVisible();
});

test('登入支援鍵盤顯示密碼，失敗後清空並回到密碼欄', async ({ page, workspaceData }) => {
  await page.goto(`/?entry=${workspaceData.managed}`);
  await page.getByLabel('帳號', { exact: true }).fill('admin');
  const password = page.getByLabel('密碼', { exact: true });
  await password.fill('synthetic-wrong-password');
  await password.press('Tab');
  await expect(page.getByRole('button', { name: '顯示密碼' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(password).toHaveAttribute('type', 'text');
  await password.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(password).toHaveValue('');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toBeFocused();
  await login(page);
  await expect(page.getByText('readme.txt', { exact: true })).toBeVisible();
  const account = page.getByRole('button', { name: '帳號選單' });
  await account.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: '設定', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(account).toHaveAttribute('aria-expanded', 'false');
  await expect(account).toBeFocused();
});

test('空目錄與讀取失敗有清楚的狀態，重試成功且不變更資料', async ({page,workspaceData},info) => {
  if(process.platform==='linux')await workspaceData.admin(['entry-write',workspaceData.managed,'on']);
  await page.goto(`/?entry=${workspaceData.managed}&path=${encodeURIComponent('文件/空資料夾')}`);await login(page);
  await expect(page.getByText('這個資料夾目前是空的。',{exact:true})).toBeVisible();
  const before=await workspaceData.snapshot();
  await page.screenshot({path:info.outputPath('workspace-empty.png'),animations:'disabled'});
  await page.route('**/api/entries/*/files?*',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:'SERVICE_UNAVAILABLE',message:'Synthetic fixture failure',requestId:'layout-state-fixture'})}));
  await (await fileAction(page,'重新整理')).click();
  await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('button',{name:'重試',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('workspace-error.png'),animations:'disabled'});
  await page.unrouteAll({behavior:'wait'});await page.getByRole('button',{name:'重試',exact:true}).click();
  await expect(page.getByText('這個資料夾目前是空的。',{exact:true})).toBeVisible();await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await workspaceData.snapshot()).toBe(before);
  expect(await page.locator('body,main,.file-panel').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className))).toEqual([]);
});

test('一般帳號唯讀工作區及個人設定維持一致導覽且不讀取管理資料', async ({page,workspaceData},info) => {
  const adminReads:string[]=[];page.on('request',request=>{if(new URL(request.url()).pathname.startsWith('/api/admin'))adminReads.push(request.url());});
  await page.goto(`/?entry=${workspaceData.external}&path=team`);await login(page,'member');
  await expect(page.getByText('shared.txt',{exact:true})).toBeVisible();await expect((await fileAction(page,'上傳'))).toBeDisabled();
  await page.screenshot({path:info.outputPath('workspace-member.png'),animations:'disabled'});const before=await workspaceData.snapshot();
  await openSettings(page);await expect(page.getByRole('link',{name:'帳號管理',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'儲存空間',exact:true})).toHaveCount(0);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath('settings-member.png'),fullPage:true,animations:'disabled'});
  expect(adminReads).toEqual([]);await page.getByRole('button',{name:'返回檔案',exact:true}).click();await expect(page.getByText('shared.txt',{exact:true})).toBeVisible();expect(await workspaceData.snapshot()).toBe(before);
});