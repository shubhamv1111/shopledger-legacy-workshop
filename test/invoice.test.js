'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const tax = require('../lib/tax');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

test('invoice figures match the GST and total stored by order pricing', () => {
  const items = [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1 }];
  const billed = pricing.computeTotals(items, '');
  const printed = invoice.computeInvoiceFigures({ items: items, coupon: '' });

  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax, total: printed.total },
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total }
  );
  assert.deepEqual(
    printed.rows.map(function (row) { return { gstPercent: row.gstPercent, lineTax: row.lineTax }; }),
    billed.lines.map(function (line) { return { gstPercent: line.gstPercent, lineTax: line.tax }; })
  );
});

test('CURRENT BEHAVIOUR: order pricing uses the HSN slab and taxes after proportional discount', () => {
  const items = [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1 }];

  assert.deepEqual(pricing.computeTotals(items, ''), {
    subtotal: 640,
    discount: 0,
    taxable: 640,
    tax: 32,
    cgst: 16,
    sgst: 16,
    total: 672,
    lines: [{
      id: 1,
      name: 'Rice',
      hsn: '1006',
      gstPercent: 5,
      gross: 640,
      discount: 0,
      taxable: 640,
      tax: 32,
      net: 672
    }]
  });
});

test('invoice figures resolve the product HSN slab when gstRate is absent', () => {
  const order = {
    items: [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1 }]
  };

  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.subtotal, 640);
  assert.equal(figures.tax, 32);
  assert.equal(figures.total, 672);
  assert.equal(figures.rows[0].gstPercent, 5);
});

test('order pricing applies SAVE10 before GST and respects its discount cap', () => {
  const items = [{ id: 2, name: 'Tea', hsn: '0902', price: 2000, qty: 1 }];

  const totals = pricing.computeTotals(items, 'SAVE10');
  assert.equal(totals.subtotal, 2000);
  assert.equal(totals.discount, 150);
  assert.equal(totals.tax, 333);
  assert.equal(totals.total, 2183);
});

test('invoice uses the same SAVE10 cap and post-discount GST as order pricing', () => {
  const figures = invoice.computeInvoiceFigures({
    coupon: 'SAVE10',
    items: [{ id: 2, name: 'Tea', hsn: '0902', price: 2000, qty: 1 }]
  });

  assert.equal(figures.subtotal, 2000);
  assert.equal(figures.tax, 333);
  assert.equal(figures.discount, 150);
  assert.equal(figures.total, 2183);
});

test('invoice applies flat coupon before GST, matching order pricing', () => {
  const item = { id: 3, name: 'Dal', hsn: '0713', price: 400, qty: 1 };
  const billed = pricing.computeTotals([item], 'FLAT50');
  const printed = invoice.computeInvoiceFigures({ coupon: 'FLAT50', items: [item] });

  assert.deepEqual(
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 400, discount: 50, tax: 17.5, total: 367.5 }
  );
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax, total: printed.total },
    { subtotal: 400, discount: 50, tax: 17.5, total: 367.5 }
  );
});

test('CURRENT BEHAVIOUR: tax split assigns a one-paisa remainder to CGST', () => {
  assert.deepEqual(tax.splitCgstSgst(0.01), { cgst: 0.01, sgst: 0 });
});

test('invoice HTML omits the mismatch warning when it matches the billed total', () => {
  const html = invoice.render({
    id: 1001,
    date: '28/12/2021',
    status: 'completed',
    customer: 'Walk-in',
    paymentMode: 'cash',
    total: 672,
    items: [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1 }]
  });

  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(html, /Invoice Total</);
  assert.match(html, /₹672\.00/);
});

test('GST reconciliation reports a match when invoice figures equal the stored ledger in memory', () => {
  const db = {
    products: [],
    customers: [],
    orders: [{
      id: 1001,
      date: '28/12/2021',
      customer: 'Walk-in',
      status: 'completed',
      subtotal: 640,
      discount: 0,
      tax: 32,
      total: 672,
      items: [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1 }]
    }]
  };

  const result = reports.getGstReconciliation(db);
  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.equal(result.rows[0].ledgerTax, 32);
  assert.equal(result.rows[0].invoiceTax, 32);
  assert.equal(result.rows[0].invoiceTotal, 672);
  assert.equal(result.rows[0].matched, true);
});
