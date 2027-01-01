const { test, expect } = require('@playwright/test');

async function chooseSearchOption(page, selectSelector, value) {
  const select = page.locator(selectSelector);
  const label = await select.locator('option').evaluateAll((opts, wanted) => opts.find(o => o.value === wanted)?.textContent || '', value);
  if (!label) throw new Error('Search option not found for ' + selectSelector + ': ' + value);
  await page.locator(selectSelector).evaluate(el => { el.style.display = 'block'; el.style.position = 'absolute'; el.style.left = '-10000px'; });
  await page.locator(selectSelector).locator('option').first().waitFor({ state: 'attached' });
  const input = page.locator('input[data-search-for="' + (await select.getAttribute('data-search-key')) + '"]');
  await input.fill(label);
  await expect(select).toHaveValue(value);
}

test('purchase form accepts multiple lines and posts each item separately', async ({ page }) => {
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-tab="buy"]').click();
  const form = page.locator('#buyForm');
  await form.locator('input[name="supplier"]').fill('Multi Vendor');
  await form.locator('input[name="date"]').fill('2027-01-01');
  await form.locator('input[name="item"]').fill('Pipe 6m');
  await form.locator('input[name="qty"]').fill('4');
  await form.locator('input[name="price"]').fill('100');
  await form.locator('input[value="+ إضافة بند"]').click();
  const second = form.locator('tbody tr').nth(1);
  await second.locator('input[name="item"]').fill('Pipe 3m');
  await second.locator('input[name="qty"]').fill('3');
  await second.locator('input[name="price"]').fill('60');
  await form.locator('button').click();
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(state.items.find(x => x.name === 'Pipe 6m').qty).toBe(4);
  expect(state.items.find(x => x.name === 'Pipe 3m').qty).toBe(3);
  expect(state.moves.filter(x => x.type === 'buy' && x.supplier === 'Multi Vendor')).toHaveLength(2);
});

test('supplier purchase return reduces warehouse stock and supplier balance', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('alhawary_warehouse_2027_v2', JSON.stringify({
      schema: 4,
      items: [{id:'i1',name:'Clamp',code:'HW-0001',unit:'عدد',qty:10,price:10}],
      moves: [{id:'buy-original',type:'buy',itemId:'i1',itemName:'Clamp',qty:5,price:10,supplier:'Vendor A',supplierId:'s1',date:'2026-12-31',invoice:'INV-1'}],
      payments: [], rentalQuotes: [], suppliers:[{id:'s1',name:'Vendor A'}], supplierPayments:[],
      settings:{company:'الهواري'}
    }));
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-tab="buyReturn"]').click();
  await page.locator('#buyReturnForm input[name="supplier"]').fill('Vendor A');
  await page.locator('#buyReturnForm input[name="date"]').fill('2027-01-01');
  await chooseSearchOption(page, '#buyReturnRows tr:first-child .buy-return-origin', 'buy-original');
  await page.locator('#buyReturnRows tr').first().locator('input[type="number"]').fill('2');
  await page.locator('#buyReturnForm button').click();
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('alhawary_warehouse_2027_v2')));
  expect(state.items[0].qty).toBe(8);
  expect(state.moves.filter(x => x.type === 'buyReturn')).toHaveLength(1);
  await page.locator('[data-tab="suppliers"]').click();
  await page.locator('#supplierStatementSearch').fill('Vendor A');
  await page.locator('#supplierStatementBtn').click();
  await expect(page.locator('#supplierStatement')).toContainText('20');
  await expect(page.locator('#supplierStatement')).toContainText('30');
});
