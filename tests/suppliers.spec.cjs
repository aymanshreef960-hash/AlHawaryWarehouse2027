const { test, expect } = require('@playwright/test');

async function chooseSearchOption(page, selectSelector, value) {
  const select = page.locator(selectSelector);
  const label = await select.locator('option').evaluateAll((opts, wanted) => opts.find(o => o.value === wanted)?.textContent || '', value);
  if (!label) throw new Error('Search option not found for ' + selectSelector + ': ' + value);
  await page.locator(selectSelector).evaluate(el => { el.style.display = 'block'; el.style.position = 'absolute'; el.style.left = '-10000px'; });
  await page.locator(selectSelector).locator('option').first().waitFor();
  const input = page.locator('input[data-search-for="' + (await select.getAttribute('data-search-key')) + '"]');
  await input.fill(label);
  await expect(select).toHaveValue(value);
}

test('supplier registry migrates legacy vendors and tracks purchases, external costs, returns, and payments', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem('alhawary_warehouse_2027_v2', JSON.stringify({
      schema: 4,
      items: [{id:'item-1',name:'Clamp',code:'HW-0001',unit:'عدد',qty:10,price:2,salePrice:0,rentPrice:0}],
      moves: [{id:'legacy-buy',type:'buy',itemId:'item-1',itemName:'Clamp',qty:5,price:10,supplier:'Legacy Supplier',date:'2026-12-30'}],
      payments: [], rentalQuotes: [], settings: {company:'الهواري'}
    }));
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-tab="suppliers"]').click();
  await expect(page.locator('#supplierList')).toContainText('Legacy Supplier');
  await expect(page.locator('#supplierList')).toContainText('50');

  await page.locator('#supplierForm input[name="name"]').fill('New Supplier');
  await page.locator('#supplierForm input[name="phone"]').fill('01012345678');
  await page.locator('#supplierForm button').click();
  await expect(page.locator('#supplierList')).toContainText('New Supplier');

  await page.locator('[data-tab="buy"]').click();
  await page.locator('#buyForm input[name="item"]').fill('Clamp');
  await page.locator('#buyForm input[name="supplier"]').fill('New Supplier');
  await page.locator('#buyForm input[name="qty"]').fill('2');
  await page.locator('#buyForm input[name="price"]').fill('50');
  await page.locator('#buyForm input[name="date"]').fill('2026-12-31');
  await page.locator('#buyForm button').click();

  await page.locator('[data-tab="external"]').click();
  await page.locator('#externalForm input[name="site"]').fill('Site Test');
  await chooseSearchOption(page, '#externalForm select[name="item"]', 'Clamp');
  await page.locator('#externalForm input[name="supplier"]').fill('New Supplier');
  await page.locator('#externalForm input[name="qty"]').fill('2');
  await page.locator('#externalForm input[name="price"]').fill('30');
  await page.locator('#externalForm input[name="supplierCost"]').fill('20');
  await page.locator('#externalForm input[name="date"]').fill('2026-12-31');
  await page.locator('#externalForm button').click();

  await page.locator('[data-tab="supplierReturn"]').click();
  await page.locator('#supplierReturnForm select[name="externalMove"] option:nth-child(2)').waitFor({state:'attached'});
  await chooseSearchOption(page, '#supplierReturnForm select[name="externalMove"]', await page.locator('#supplierReturnForm select[name="externalMove"] option').nth(1).getAttribute('value'));
  await page.locator('#supplierReturnForm input[name="qty"]').fill('1');
  await page.locator('#supplierReturnForm input[name="date"]').fill('2026-12-31');
  await page.locator('#supplierReturnForm button').click();

  await page.locator('[data-tab="suppliers"]').click();
  await page.locator('#supplierPaymentForm input[name="supplier"]').fill('New Supplier');
  await page.locator('#supplierPaymentForm input[name="amount"]').fill('120');
  await page.locator('#supplierPaymentForm input[name="date"]').fill('2026-12-31');
  await page.locator('#supplierPaymentForm button').click();

  await page.locator('#supplierStatementSearch').fill('New Supplier');
  await page.locator('#supplierStatementBtn').click();
  await expect(page.locator('#supplierStatement')).toContainText('0 ج');

  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(state.suppliers.some(s => s.name === 'Legacy Supplier')).toBeTruthy();
  expect(state.suppliers.some(s => s.name === 'New Supplier')).toBeTruthy();
  expect(state.supplierPayments).toHaveLength(1);
  expect(state.moves.find(m => m.type === 'external').supplierCost).toBe(20);
  expect(state.moves.find(m => m.type === 'supplierReturn').supplierCost).toBe(20);

  await page.locator('[data-tab="sites"]').click();
  await page.locator('#siteSearch').fill('Site Test');
  await page.locator('#siteStatement').click();
  await expect(page.locator('#siteReport')).toContainText('60 ج');
});


test('global search finds transactions and payments across warehouse records', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('alhawary_warehouse_2027_v2', JSON.stringify({
      schema: 4,
      items: [{id:'i1',name:'Jack',code:'HW-0001',unit:'عدد',qty:4,price:10}],
      moves: [{id:'TX-778',type:'buy',itemId:'i1',itemName:'Jack',qty:4,price:10,supplier:'Supplier Alpha',date:'2026-12-31',invoice:'INV-778'}],
      payments: [{id:'P-778',site:'Site Beta',amount:250,date:'2026-12-31',notes:'دفعة اختبار'}],
      rentalQuotes: [], suppliers: [{id:'s1',name:'Supplier Alpha',phone:'01012345678'}],
      supplierPayments: [{id:'SP-778',supplier:'Supplier Alpha',amount:75,date:'2026-12-31',notes:'دفعة مورد'}], settings: {company:'الهواري'}
    }));
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('#globalSearch').fill('INV-778');
  await expect(page.locator('#globalSearchResults')).toContainText('Jack');
  await expect(page.locator('#globalSearchResults')).toContainText('Supplier Alpha');
  await page.locator('#globalSearch').fill('Site Beta');
  await expect(page.locator('#globalSearchResults')).toContainText('250');
  await page.locator('#globalSearch').fill('Supplier Alpha');
  await expect(page.locator('#globalSearchResults')).toContainText('Supplier Alpha');
  await expect(page.locator('#globalSearchResults')).toContainText('75');
});

test('pipe lengths can be kept as separate stock items without ton conversion', async ({ page }) => {
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-tab="buy"]').click();
  const buy = page.locator('#buyForm');
  await buy.locator('input[name="item"]').fill('ماسورة 6 متر');
  await buy.locator('input[name="supplier"]').fill('مورد مواسير');
  await buy.locator('input[name="qty"]').fill('10');
  await buy.locator('input[name="price"]').fill('300');
  await buy.locator('input[name="date"]').fill('2026-12-31');
  await buy.locator('button').click();
  await buy.locator('input[name="item"]').fill('ماسورة 3.5 متر');
  await buy.locator('input[name="supplier"]').fill('مورد مواسير');
  await buy.locator('input[name="qty"]').fill('8');
  await buy.locator('input[name="price"]').fill('175');
  await buy.locator('input[name="date"]').fill('2026-12-31');
  await buy.locator('button').click();
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(state.items.find(x => x.name === 'ماسورة 6 متر').qty).toBe(10);
  expect(state.items.find(x => x.name === 'ماسورة 3.5 متر').qty).toBe(8);
  expect(state.items).toHaveLength(2);
});
