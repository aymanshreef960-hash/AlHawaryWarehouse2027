const { test, expect } = require('@playwright/test');

async function chooseSearchOption(page, selectSelector, value) {
  const select = page.locator(selectSelector);
  const label = await select.locator('option').evaluateAll((opts, wanted) => opts.find(o => o.value === wanted)?.textContent || '', value);
  if (!label) throw new Error('Search option not found for ' + selectSelector + ': ' + value);
  await page.locator(selectSelector).evaluate(el => { el.style.display = 'block'; el.style.position = 'absolute'; el.style.left = '-10000px'; });
  const input = page.locator('input[data-search-for="' + (await select.getAttribute('data-search-key')) + '"]');
  await input.fill(label);
  await expect(select).toHaveValue(value);
}
const { execSync } = require('child_process');

test('stock flows, source-specific returns, and backup integrity', async ({ page }) => {
  test.setTimeout(180000);
  page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.stack || error.message));
  page.on('console', message => { if (message.type() === 'error') console.error('BROWSER CONSOLE ERROR:', message.text()); });
  const promptAnswers = ['Clamp Edited', 'قطعة', '7', '0', '0'];
  page.on('dialog', async dialog => {
    if (dialog.type() === 'prompt') await dialog.accept(promptAnswers.shift());
    else await dialog.accept();
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.locator('[data-tab="items"]').click();
  await page.locator('#itemForm input[name="name"]').fill('Test Clamp');
  await page.locator('#itemForm input[name="qty"]').fill('10');
  await page.locator('#itemForm input[name="price"]').fill('5');
  await page.locator('#itemForm button').click();
  let db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  const id = db.items[0].id;
  expect(db.items[0].qty).toBe(10);

  await page.locator('.itemEdit').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].name).toBe('Clamp Edited');
  expect(db.items[0].price).toBe(7);

  await page.locator('[data-tab="buy"]').click();
  await page.locator('#buyForm input[name="item"]').fill('Clamp Edited');
  await page.locator('#buyForm input[name="supplier"]').fill('Supplier A');
  await page.locator('#buyForm input[name="qty"]').fill('5');
  await page.locator('#buyForm input[name="price"]').fill('6');
  await page.locator('#buyForm input[name="date"]').fill('2026-12-30');
  await page.locator('#buyForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(15);

  await page.locator('[data-tab="issue"]').click();
  await page.locator('#issueForm input[name="site"]').fill('Site A');
  await page.locator('#issueForm input[name="customer"]').fill('Customer A');
  // Issue items are entered in the dynamic multi-line table, not the legacy select.
  await page.locator('#issueForm tbody input[name="item"]').fill('Clamp Edited');
  await page.locator('#issueForm input[name="qty"]').fill('4');
  await page.locator('#issueForm input[name="price"]').fill('10');
  await page.locator('#issueForm input[name="date"]').fill('2026-12-30');
  await page.locator('#issueForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(11);

  await page.locator('[data-tab="return"]').click();
  await page.locator('#returnForm select[name="issue"] option:nth-child(2)').waitFor({ state: 'attached' });
  await chooseSearchOption(page, '#returnForm select[name="issue"]', await page.locator('#returnForm select[name="issue"] option').nth(1).getAttribute('value'));
  await page.locator('#returnForm input[name="qty"]').fill('1');
  await page.locator('#returnForm input[name="date"]').fill('2026-12-30');
  await page.locator('#returnForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(12);

  await page.locator('[data-tab="external"]').click();
  await page.locator('#externalForm input[name="site"]').fill('Site A');
  // External supply also uses the dynamic multi-line item table.
  await page.locator('#externalForm tbody input[name="item"]').fill('Clamp Edited');
  await page.locator('#externalForm input[name="supplier"]').fill('External Supplier');
  await page.locator('#externalForm input[name="qty"]').fill('3');
  await page.locator('#externalForm input[name="price"]').fill('8');
  await page.locator('#externalForm input[name="date"]').fill('2026-12-30');
  await page.locator('#externalForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(12);

  await page.locator('[data-tab="supplierReturn"]').click();
  await page.locator('#supplierReturnForm select[name="externalMove"] option:nth-child(2)').waitFor({ state: 'attached' });
  await chooseSearchOption(page, '#supplierReturnForm select[name="externalMove"]', await page.locator('#supplierReturnForm select[name="externalMove"] option').nth(1).getAttribute('value'));
  await page.locator('#supplierReturnForm input[name="qty"]').fill('1');
  await page.locator('#supplierReturnForm input[name="date"]').fill('2026-12-30');
  await page.locator('#supplierReturnForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(12);

  await page.locator('[data-tab="sale"]').click();
  await page.locator('#saleForm input[name="site"]').fill('Site A');
  await page.locator('#saleForm input[name="item"]').fill('Clamp Edited');
  await page.locator('#saleForm select[name="source"]').selectOption('owned');
  await page.locator('#saleForm input[name="qty"]').fill('2');
  await page.locator('#saleForm input[name="price"]').fill('12');
  await page.locator('#saleForm input[name="date"]').fill('2026-12-30');
  await page.locator('#saleForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(10);

  await page.locator('[data-tab="saleReturn"]').click();
  await page.locator('#saleReturnForm select[name="sale"] option:nth-child(2)').waitFor({ state: 'attached' });
  await chooseSearchOption(page, '#saleReturnForm select[name="sale"]', await page.locator('#saleReturnForm select[name="sale"] option').nth(1).getAttribute('value'));
  await page.locator('#saleReturnForm input[name="qty"]').fill('1');
  await page.locator('#saleReturnForm input[name="date"]').fill('2026-12-30');
  await page.locator('#saleReturnForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(11);

  await page.locator('[data-tab="sale"]').click();
  await page.locator('#saleForm input[name="site"]').fill('Site A');
  await page.locator('#saleForm input[name="item"]').fill('Clamp Edited');
  await page.locator('#saleForm select[name="source"]').selectOption('external');
  await page.locator('#saleForm input[name="qty"]').fill('2');
  await page.locator('#saleForm input[name="price"]').fill('12');
  await page.locator('#saleForm input[name="supplier"]').fill('External Supplier');
  await page.locator('#saleForm input[name="date"]').fill('2026-12-30');
  await page.locator('#saleForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(11);

  await page.locator('[data-tab="saleReturn"]').click();
  await page.locator('#saleReturnForm select[name="sale"] option:nth-child(2)').waitFor({ state: 'attached' });
  const externalSale = await page.locator('#saleReturnForm select[name="sale"] option').evaluateAll(os => os.find(o => o.textContent.includes('مورد خارجي')).value);
  await chooseSearchOption(page, '#saleReturnForm select[name="sale"]', externalSale);
  await page.locator('#saleReturnForm input[name="qty"]').fill('1');
  await page.locator('#saleReturnForm input[name="date"]').fill('2026-12-30');
  await page.locator('#saleReturnForm button').click();
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(db.items[0].qty).toBe(11);

  await page.locator('[data-tab="backup"]').click();
  await expect(page.locator('#exportBtn')).toBeVisible();
  await expect(page.locator('#restoreFile')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#exportBtn').click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  const backup = JSON.parse(require('fs').readFileSync(backupPath, 'utf8'));
  expect(backup.checksum).toBeTruthy();
  expect(backup.data.items[0].qty).toBe(11);

  const corrupted = JSON.parse(JSON.stringify(backup));
  corrupted.data.items[0].name = 'CORRUPTED';
  const before = await page.evaluate(() => localStorage.getItem('alhawary_warehouse_2027_v2'));
  await page.locator('#restoreFile').setInputFiles({name:'corrupt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(corrupted))});
  await page.waitForFunction(() => document.querySelector('#restoreFile').value === '');
  const after = await page.evaluate(() => localStorage.getItem('alhawary_warehouse_2027_v2'));
  expect(after).toBe(before);

  await page.evaluate(() => { const d=JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')); d.items[0].qty=999; localStorage.setItem('alhawary_warehouse_2027_v2',JSON.stringify(d)); });
  await page.evaluate(() => { window.__restoreAlerts=[]; window.alert=(message)=>window.__restoreAlerts.push(String(message)); window.confirm=()=>true; });
  await page.locator('#restoreFile').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await page.waitForFunction(() => document.querySelector('#restoreFile').value === '');
  await expect.poll(async () => page.evaluate(() => window.__restoreAlerts.length)).toBeGreaterThan(0);
  const restoreAlert = await page.evaluate(() => window.__restoreAlerts[window.__restoreAlerts.length - 1]);
  expect(restoreAlert, 'Restore handler result').toContain('تمت استعادة النسخة');
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')).items[0].qty)).toBe(11);
  expect(await page.evaluate(() => localStorage.getItem('alhawary_warehouse_2027_last_backup'))).toBeTruthy();
});


test('site purchase receipt printing and registered-client WhatsApp sharing', async ({ page }) => {
  test.setTimeout(180000);
  const dialogMessages = [];
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  page.on('dialog', async dialog => { dialogMessages.push(dialog.message()); if (dialog.type() === 'prompt') await dialog.accept(''); else await dialog.accept(); });

  await page.locator('[data-tab="sitePurchase"]').click();
  await page.locator('#sitePurchaseForm input[name="site"]').fill('Site Receipt A');
  await page.locator('#sitePurchaseForm tbody input[name="item"]').fill('Scaffold Clamp');
  await page.locator('#sitePurchaseForm input[name="supplier"]').fill('Supplier Receipt A');
  await page.locator('#sitePurchaseForm tbody input[name="qty"]').fill('3');
  await page.locator('#sitePurchaseForm tbody input[name="price"]').fill('25');
  await page.locator('#sitePurchaseForm tbody input[name="supplierCost"]').fill('18');
  await page.locator('#sitePurchaseForm input[name="date"]').fill('2027-01-02');
  await page.locator('#sitePurchaseForm button.wide').click();
  await expect.poll(async () => page.evaluate(() => { const d=JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')||'null'); return d?.moves?.filter(m => m.type === 'sitePurchase' && m.permissionId).length || 0; })).toBe(1);

  await page.locator('#sitePurchasePrint').click();
  await expect(page.locator('#appPrintPreview')).toBeVisible();
  const receiptFrame = page.frameLocator('#appPrintFrame');
  await expect(receiptFrame.locator('body')).toContainText('إذن مشتريات موجه إلى موقع');
  await expect(receiptFrame.locator('body')).toContainText('Site Receipt A');
  await page.locator('#appPrintBack').click();
  await expect(page.locator('#appPrintPreview')).toBeHidden();
  await page.locator('[data-tab="reports"]').click();
  await expect(page.locator('#reportList .site-purchase-print').first()).toBeVisible();
  await page.locator('#reportList .site-purchase-print').first().scrollIntoViewIfNeeded();
  await page.locator('#reportList .site-purchase-print').first().click({ timeout: 20000 });
  await expect(page.locator('#appPrintPreview')).toBeVisible({ timeout: 20000 });
  await expect(page.frameLocator('#appPrintFrame').locator('body')).toContainText('Site Receipt A');
  await page.locator('#appPrintBack').click();
  await page.locator('[data-tab="settings"]').click();
  const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jxioAAAAASUVORK5CYII=', 'base64');
  await page.locator('#logoFile').setInputFiles({name:'company-logo.png',mimeType:'image/png',buffer:tinyPng});
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')).settings.logo)).toMatch(/^data:image\/(webp|png|jpeg);base64,/);
  await expect(page.locator('#brandLogo')).toBeVisible();

  await page.locator('[data-tab="sites"]').click();
  await page.locator('#siteSearch').fill('Site Receipt A');
  await page.locator('#siteCustomer').fill('عميل تجريبي');
  await page.locator('#siteCustomerPhone').fill('01012345678');
  await page.locator('#siteStatement').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(saved.siteClients['Site Receipt A']).toBe('عميل تجريبي');
  expect(saved.siteClientPhones['عميل تجريبي']).toBe('01012345678');

  await page.locator('#siteWhatsApp').click();
  await expect(page.locator('#registeredClientSelect option').filter({ hasText: 'عميل تجريبي' })).toHaveCount(1);
  await expect(page.locator('#siteWhatsAppPhone')).toHaveValue('01012345678');
  const whatsappPopupPromise = page.waitForEvent('popup');
  await page.locator('#sendSiteWhatsApp').click();
  const whatsappPopup = await whatsappPopupPromise;
  await expect(whatsappPopup).toHaveURL(/phone=201012345678/);
});


test('rental offer PDF preview, WhatsApp action and return to original offer', async ({ page }) => {
  test.setTimeout(180000);
  const dialogMessages = [];
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  page.on('dialog', async dialog => { dialogMessages.push(dialog.message()); if (dialog.type() === 'prompt') await dialog.accept(''); else await dialog.accept(); });

  await page.locator('[data-tab="rentQuote"]').click();
  await page.locator('#rentQuoteForm input[name="customer"]').fill('Rental Client A');
  await page.locator('#rentQuoteForm input[name="phone"]').fill('01012345678');
  await page.locator('#rentQuoteForm input[name="date"]').fill('2027-01-02');
  await page.locator('#rentQuoteForm input[name="duration"]').fill('أسبوع');
  await expect(page.locator('#rentQuoteRows tr')).toHaveCount(1);
  await page.locator('#rentQuoteRows .rq-name').first().fill('سقالة');
  await page.locator('#rentQuoteRows .rq-qty').first().fill('4');
  await page.locator('#rentQuoteRows .rq-price').first().fill('100');
  const invalidFields = await page.locator('#rentQuoteForm').evaluate(form => [...form.elements].filter(el => el.willValidate && !el.checkValidity()).map(el => ({name:el.name || el.id || el.className, value:el.value, message:el.validationMessage})));
  expect(invalidFields, 'Rental offer form must be valid before submitting').toEqual([]);
  await page.locator('#rentQuoteForm button[type="submit"]').click();
  await expect.poll(async () => page.evaluate(() => { const d=JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')||'null'); return d?.rentalQuotes?.length || 0; })).toBe(1);

  const quote = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')).rentalQuotes[0]);
  expect(quote.customer).toBe('Rental Client A');
  const card = page.locator('#rent-quote-' + quote.id);
  await expect(card).toBeVisible();
  await card.locator('.rq-print').click();
  await expect(page.locator('#appPrintPreview')).toBeVisible();
  await expect(page.frameLocator('#appPrintFrame').locator('body')).toContainText('Rental Client A');
  await expect(page.frameLocator('#appPrintFrame').locator('body')).toContainText('سقالة');
  await expect(page.locator('#appPrintSave')).toBeVisible();
  await expect(page.locator('#appPrintWhatsApp')).toBeVisible();
  await expect(page.locator('#appPrintBack')).toHaveText('رجوع لعرض الإيجار الأصلي');
  await page.locator('#appPrintBack').click();
  await expect(page.locator('#appPrintPreview')).toBeHidden();
  await expect(page.locator('[data-tab="rentQuote"]')).toHaveClass(/active/);
  await expect(card).toBeVisible();
  await expect(card.locator('.rq-print')).toBeVisible();
  await expect(card.locator('.rq-whatsapp')).toBeVisible();
});
