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

  await chooseSearchOption(page, '#returnForm select[name="issue"]', 'origin-owned');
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

test('comprehensive report search opens a full site statement with supplier balances, payments, WhatsApp and in-app PDF preview', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('alhawary_warehouse_2027_v2', JSON.stringify({
      schema: 4,
      items: [{id:'item-1',name:'Scaffold Clamp',code:'HW-0001',unit:'عدد',qty:10,price:20}],
      moves: [
        {id:'origin-owned',type:'issue',itemId:'item-1',itemName:'Scaffold Clamp',qty:5,price:30,site:'Site Alpha',date:'2027-01-01'},
        {id:'origin-vendor-a',type:'external',itemId:'item-1',itemName:'Scaffold Clamp',qty:8,price:32,supplierCost:20,supplier:'Supplier One',supplierId:'s1',site:'Site Alpha',date:'2027-01-01',invoice:'EXT-001'},
        {id:'origin-vendor-b',type:'sitePurchase',itemId:'item-1',itemName:'Scaffold Clamp',qty:6,price:33,supplierCost:21,supplier:'Supplier Two',supplierId:'s2',site:'Site Alpha',date:'2027-01-02',invoice:'PUR-002'}
      ],
      payments:[{id:'client-pay',site:'Site Alpha',amount:100,date:'2027-01-03',notes:'تحويل'}],
      rentalQuotes:[{id:'rent-1',customer:'Site Alpha',phone:'01012345678',date:'2027-01-04',duration:'أسبوع',notes:'',lines:[{name:'Scaffold Jack',qty:4,price:12}]}],
      suppliers:[{id:'s1',name:'Supplier One',phone:'01012345678'},{id:'s2',name:'Supplier Two'}],
      supplierPayments:[
        {id:'sp1',supplierId:'s1',supplier:'Supplier One',amount:50,date:'2027-01-03',notes:'تحويل'},
        {id:'sp2',supplierId:'s2',supplier:'Supplier Two',amount:20,date:'2027-01-03',notes:'نقدي'}
      ],
      siteClients:{'Site Alpha':'Client Alpha'},
      siteClientPhones:{'Client Alpha':'01012345678'},
      settings:{company:'الهواري'}
    }));
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-tab="reports"]').click();
  await page.locator('#comprehensiveReportSearch').fill('Site Alpha');
  await page.locator('#comprehensiveReportResults button[data-report-kind="site"]').click();
  const report = page.locator('#selectedReportContent');
  await expect(report).toContainText('التقرير الشامل للموقع');
  await expect(report).toContainText('Supplier One');
  await expect(report).toContainText('Supplier Two');
  await expect(report).toContainText('إجمالي التوريدات');
  await expect(report).toContainText('دفعات العميل للموقع');
  await expect(report).toContainText('100');
  await expect(report).toContainText('50');
  await expect(report).toContainText('المتبقي');
  await expect(page.locator('#selectedReportPhone')).toHaveValue('01012345678');

  await page.locator('#selectedReportPrint').click();
  await expect(page.locator('#appPrintPreview')).toBeVisible();
  await expect(page.frameLocator('#appPrintFrame').locator('body')).toContainText('Supplier One');
  await page.locator('#appPrintBack').click();

  await page.locator('#comprehensiveReportSearch').fill('أسبوع');
  await page.locator('#comprehensiveReportResults button[data-report-kind="quote"]').click();
  await expect(page.locator('#selectedReportContent')).toContainText('Scaffold Jack');
  await expect(page.locator('#selectedReportContent')).toContainText('أسبوع');

  await page.locator('#comprehensiveReportSearch').fill('EXT-001');
  await page.locator('#comprehensiveReportResults button[data-report-kind="move"]').click();
  await expect(page.locator('#selectedReportContent')).toContainText('Supplier One');
  await expect(page.locator('#selectedReportContent')).toContainText('Scaffold Clamp');

  await page.locator('#comprehensiveReportSearch').fill('Site Alpha');
  await page.locator('#comprehensiveReportResults button[data-report-kind="site"]').click();

  const popupPromise = page.waitForEvent('popup');
  await page.locator('#selectedReportWhatsApp').click();
  const popup = await popupPromise;
  const waUrl = new URL(popup.url());
  expect(['wa.me', 'api.whatsapp.com'].includes(waUrl.hostname)).toBeTruthy();
  expect((waUrl.searchParams.get('phone') || waUrl.pathname)).toContain('201012345678');
  const sharedText = waUrl.searchParams.get('text') || '';
  expect(sharedText).toContain('دفعة المورد Supplier One');
  expect(sharedText).toContain('100 ج');
});


test('site issue and client payment save customer identity, phone, payment amount and remaining balance', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('alhawary_warehouse_2027_v2', JSON.stringify({
      schema: 4,
      items: [{id:'item-1',name:'Scaffold Clamp',code:'HW-0001',unit:'عدد',qty:10,price:20}],
      moves: [{id:'origin-1',type:'issue',itemId:'item-1',itemName:'Scaffold Clamp',qty:4,price:100,site:'Site Client Test',date:'2027-01-01'}],
      payments:[],rentalQuotes:[],suppliers:[],supplierPayments:[],
      siteClients:{},siteClientPhones:{},settings:{company:'الهواري'}
    }));
  });
  await page.goto('http://127.0.0.1:8765/');

  await page.locator('[data-tab="issue"]').click();
  await expect(page.locator('#issueForm input[name="customer"]')).toBeVisible();
  await page.locator('#issueForm input[name="site"]').fill('New Site Test');
  await page.locator('#issueForm input[name="customer"]').fill('Client Test');
  await page.locator('#issueForm input[name="customerPhone"]').fill('01012345678');
  await page.locator('#issueForm input[name="item"]').first().fill('Scaffold Clamp');
  await page.locator('#issueForm input[name="qty"]').first().fill('1');
  await page.locator('#issueForm input[name="price"]').first().fill('100');
  await page.locator('#issueForm button[type="submit"], #issueForm button.wide').click();
  let issueState = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(issueState.siteClients['New Site Test']).toBe('Client Test');
  expect(issueState.moves.find(m => m.site === 'New Site Test')).toMatchObject({
    customer:'Client Test',customerPhone:'01012345678',qty:1
  });

  await page.locator('[data-tab="sites"]').click();
  await page.locator('#paymentForm input[name="site"]').fill('Site Client Test');
  await page.locator('#paymentForm input[name="customer"]').fill('Client Test');
  await page.locator('#paymentForm input[name="customerPhone"]').fill('01012345678');
  await page.locator('#paymentForm input[name="amount"]').fill('150');
  await page.locator('#paymentForm input[name="date"]').fill('2027-01-02');
  await expect(page.locator('#paymentBalance')).toContainText('المتبقي بعد الدفع: 250 ج');
  await page.locator('#paymentForm button').click();

  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(state.siteClients['Site Client Test']).toBe('Client Test');
  expect(state.siteClientPhones['Client Test']).toBe('01012345678');
  expect(state.payments[0]).toMatchObject({
    site:'Site Client Test',customer:'Client Test',customerPhone:'01012345678',amount:150,balanceAfter:250
  });

  await page.locator('#siteSearch').fill('Site Client Test');
  await page.locator('#siteCustomer').fill('Client Test');
  await page.locator('#siteCustomerPhone').fill('01012345678');
  await page.locator('#siteStatement').click();
  await expect(page.locator('#siteReport')).toContainText('Client Test');
  await expect(page.locator('#siteReport')).toContainText('150');
  await expect(page.locator('#siteReport')).toContainText('250');

  await page.locator('#sitePrint').click();
  await expect(page.locator('#appPrintPreview')).toBeVisible();
  await expect(page.frameLocator('#appPrintFrame').locator('body')).toContainText('Client Test');
  await page.locator('#appPrintBack').click();
  await expect(page.locator('#appPrintPreview')).toBeHidden();
  await expect(page.locator('[data-tab="sites"]')).toHaveClass(/active/);
});
