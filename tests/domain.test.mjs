import assert from 'node:assert/strict';
import test from 'node:test';
import { billMessage, checkout, debtFor, emptyStore, postPayment, saveProduct, validDueDate, whatsappNumber } from '../src/domain.ts';

const product = { id: 'p1', name: 'Beras', category: 'Sembako', price: 10000, stock: 10, barcode: '123' };
const customer = { id: 'c1', name: 'Siti', phone: '', limit: 50000, pinHash: 'valid-pin-hash' };
const store = () => ({ ...emptyStore(), products: [product], customers: [customer] });
const at = (day) => new Date(2026, 10, day, 8);
const cash = { cart: { p1: 2 }, method: 'Tunai', cash: 25000, qrisConfirmed: false };
const credit = {
  cart: { p1: 2 }, method: 'Kasbon', cash: 5000, qrisConfirmed: false,
  customerId: 'c1', pinHash: 'valid-pin-hash',
};

test('a WhatsApp draft includes the remaining balance and open invoices only', () => {
  const before = checkout(store(), { ...credit, dueDate: '2026-11-20' }, at(10));
  const after = postPayment(before.store, customer.id, 5000, 'Tunai', at(11));
  const message = billMessage(after.store, customer);
  assert.match(message, /Siti/);
  assert.ok(message.includes(before.sale.number));
  assert.match(message, /jatuh tempo 20 Nov 2026/);
  assert.match(message, /Total sisa kasbon Rp 10\.000/);
  assert.doesNotMatch(message, /Rp 15\.000/);
  const settled = postPayment(after.store, customer.id, 10000, 'Tunai', at(12));
  assert.ok(!billMessage(settled.store, customer).includes(before.sale.number));
  assert.equal(whatsappNumber('0812-3456-7890'), '6281234567890');
  assert.equal(whatsappNumber('+62 812 3456 7890'), '6281234567890');
  assert.equal(whatsappNumber(''), '');
});

test('cash checkout records precise change and reduces stock without mutating the source', () => {
  const current = store();
  const result = checkout(current, cash, at(10));
  assert.equal(result.sale.total, 20000);
  assert.equal(result.sale.change, 5000);
  assert.equal(result.store.products[0].stock, 8);
  assert.equal(current.products[0].stock, 10);
  assert.equal(result.sale.number, 'KB-261110-001');
});

test('checkout rejects invalid quantity, stale stock, insufficient cash and unconfirmed QRIS', () => {
  for (const qty of [0, -1, 1.5, 11]) {
    assert.throws(() => checkout(store(), { ...cash, cart: { p1: qty } }, at(10)));
  }
  assert.throws(() => checkout(store(), { ...cash, cash: 19999 }, at(10)), /masih kurang/);
  assert.throws(() => checkout(store(), { ...cash, method: 'QRIS' }, at(10)), /Periksa pembayaran/);
  assert.equal(checkout(store(), { ...cash, method: 'QRIS', qrisConfirmed: true }, at(10)).sale.paid, 20000);
});

test('kasbon verifies PIN, due date and credit limit against the open balance', () => {
  const first = checkout(store(), credit, at(10));
  assert.equal(first.sale.balance, 15000);
  assert.throws(() => checkout(first.store, { ...credit, pinHash: 'wrong' }, at(10)), /PIN/);
  assert.throws(() => checkout(first.store, { ...credit, dueDate: '2026-11-31' }, at(10)), /jatuh tempo/);
  assert.throws(() => checkout(first.store, { ...credit, cart: { p1: 4 }, cash: 0 }, at(10)), /limit/);
  assert.equal(validDueDate('2026-11-10', '2026-11-10'), true);
  assert.equal(validDueDate('2026-11-09', '2026-11-10'), false);
});

test('a partial payment settles the oldest invoice first and prevents overpayment', () => {
  const first = checkout(store(), credit, at(10));
  const second = checkout(first.store, credit, at(11));
  const partial = postPayment(second.store, 'c1', 18000, 'QRIS', at(12));
  assert.equal(partial.store.sales.find(sale => sale.id === first.sale.id).balance, 0);
  assert.equal(partial.store.sales.find(sale => sale.id === second.sale.id).balance, 12000);
  assert.equal(debtFor(partial.store, 'c1'), 12000);
  assert.equal(partial.payment.balance, 12000);
  assert.equal(partial.payment.number, 'BYR-261112-003');
  assert.throws(() => postPayment(partial.store, 'c1', 12001, 'Tunai', at(12)), /sisa kasbon/);
  const settled = postPayment(partial.store, 'c1', 12000, 'Tunai', at(12));
  assert.equal(debtFor(settled.store, 'c1'), 0);
  assert.equal(settled.store.products[0].stock, 6);
});

test('stock changes preserve a movement and barcode uniqueness', () => {
  const changed = saveProduct(store(), { ...product, stock: 17 }, at(10));
  assert.equal(changed.products[0].stock, 17);
  assert.deepEqual(changed.movements.map(item => [item.difference, item.stock]), [[7, 17]]);
  assert.throws(() => saveProduct(changed, { ...product, id: 'p2' }, at(10)), /Barcode sudah dipakai/);
});
