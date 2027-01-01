const { test, expect } = require('@playwright/test');

async function chooseSearchOption(page, selector, value) {
  const select = page.locator(selector);
  const label = await select.locator('option').evaluateAll((opts, wanted) => opts.find(o => o.value === wanted)?.textContent || '', value);
  if (!label) throw new Error('Option not found: ' + value);
  const key = await select.getAttribute('data-search-key');
  const input = page.locator('input[data-search-for="' + key + '"]');
  await input.fill(label);
  await expect(select).toHaveValue(value);
}

test('site ledger keeps supplier origins separate, consumes the chosen supply, and records named returns', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('alhawary_warehouse_2027_v2', JSON.stringify({
      schema: 4,
      items: [{id:'item-1',name:'Scaffold Clamp',code:'HW-0001',unit:'عدد',qty:10,price:20}],
      moves: [
        {id:'origin-owned',type:'issue',itemId:'item-1',itemName:'Scaffold Clamp',qty:5,price:30,site:'Site Alpha',date:'2027-01-01'},
        {id:'origin-vendor-a',type:'external',itemId:'item-1',itemName:'Scaffold Clamp',qty:8,price:32,supplierCost:20,supplier:'Supplier One',supplierId:'s1',site:'Site Alpha',date:'2027-01-01'},
        {id:'origin-vendor-b',type:'sitePurchase',itemId:'item-1',itemName:'Scaffold Clamp',qty:6,price:33,supplierCost:21,supplier:'Supplier Two',supplierId:'s2',site:'Site Alpha',date:'2027-01-02'}
      ],
      payments:[],rentalQuotes:[],
      suppliers:[{id:'s1',name:'Supplier One'},{id:'s2',name:'Supplier Two'}],
      supplierPayments:[],siteClients:{},siteClientPhones:{},settings:{company:'الهواري'}
    }));
  });
  await page.goto('http://127.0.0.1:8765/');

  await page.locator('[data-tab="siteIssue"]').click();
  await page.locator('#siteIssueSearch').fill('Site Alpha');
  await expect(page.locator('#siteIssueBalance')).toContainText('Supplier One');
  await expect(page.locator('#siteIssueBalance')).toContainText('Supplier Two');
  await chooseSearchOption(page, '#siteIssueOrigin', 'origin-vendor-a');
  await page.locator('#siteIssueForm input[name="qty"]').fill('2');
  await page.locator('#siteIssueForm input[name="date"]').fill('2027-01-03');
  await page.locator('#siteIssueForm button').click();

  let state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  const usage = state.moves.find(m => m.type === 'siteUse');
  expect(usage.originId).toBe('origin-vendor-a');
  expect(usage.itemName).toBe('Scaffold Clamp');
  expect(usage.qty).toBe(2);
  expect(state.items[0].qty).toBe(10);

  await page.locator('[data-tab="return"]').click();
  await chooseSearchOption(page, '#returnForm select[name="issue"]', 'origin-vendor-b');
  await page.locator('#returnDestination').selectOption('supplier');
  await page.locator('#returnSupplier').fill('Supplier Three');
  await page.locator('#returnForm input[name="qty"]').fill('1');
  await page.locator('#returnForm input[name="date"]').fill('2027-01-03');
  await page.locator('#returnForm button').click();

  state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  const vendorReturn = state.moves.find(m => m.type === 'siteReturn');
  expect(vendorReturn.originId).toBe('origin-vendor-b');
  expect(vendorReturn.itemName).toBe('Scaffold Clamp');
  expect(vendorReturn.qty).toBe(1);
  expect(vendorReturn.supplier).toBe('Supplier Three');
  expect(vendorReturn.destination).toBe('supplier');
  expect(state.items[0].qty).toBe(10);

  await page.locator('#returnForm select[name="issue"]').evaluate(el => { el.value = 'origin-owned'; el.dispatchEvent(new Event('change', {bubbles:true})); });
  await page.locator('#returnDestination').selectOption('warehouse');
  await page.locator('#returnForm input[name="qty"]').fill('1');
  await page.locator('#returnForm input[name="date"]').fill('2027-01-03');
  await page.locator('#returnForm button').click();
  state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  const warehouseReturn = state.moves.find(m => m.type === 'siteReturn' && m.destination === 'warehouse');
  expect(warehouseReturn.itemName).toBe('Scaffold Clamp');
  expect(warehouseReturn.qty).toBe(1);
  expect(state.items[0].qty).toBe(11);

  await page.locator('[data-tab="sites"]').click();
  await page.locator('#siteSearch').fill('Site Alpha');
  await page.locator('#siteStatement').click();
  await expect(page.locator('#siteReport')).toContainText('Supplier One');
  await expect(page.locator('#siteReport')).toContainText('Supplier Two');
  await expect(page.locator('#siteReport')).toContainText('Supplier Three');
  await expect(page.locator('#siteReport')).toContainText('Scaffold Clamp');
  await expect(page.locator('#siteReport')).toContainText('صرف من رصيد الموقع');
  await expect(page.locator('#siteReport')).toContainText('مرتجع إلى مورد');
  await expect(page.locator('#siteReport')).toContainText('مرتجع إلى مخزن الهواري');
});
