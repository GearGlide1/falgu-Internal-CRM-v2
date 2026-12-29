'use strict';
// The bill's money arithmetic, on its own: node --test
// The rule is the owner's: the lines listed under the received figure must always add up to the
// figure printed beside it, and no figure on the bill is ever negative.
const test = require('node:test');
const assert = require('node:assert/strict');
const { receivedLines, billPayments, inWords } = require('../src/invoice');

const pay = (amount, mode = 'UPI', at = '2026-12-28T12:00:00+05:30') => ({ kind: 'pay', amount, mode, at });
const sum = lines => Math.round(lines.reduce((a, l) => a + l.amount, 0) * 100) / 100;

test('the received lines always add up to the received figure', () => {
  const cases = [
    { rows: [pay(5000), pay(3000)], figure: 8000, lines: 2 },              // every row printed
    { rows: [pay(5000), pay(1000), pay(1000), pay(1000)], figure: 8000, lines: 3 }, // oldest folded
    { rows: [pay(5000), pay(3000)], figure: 14000, lines: 3 },             // money with no row
    { rows: [], figure: 0, lines: 0 },
    { rows: [pay(5000)], figure: 5000, lines: 1 }
  ];
  for (const c of cases) {
    const lines = receivedLines(c.rows, c.figure);
    assert.equal(lines.length, c.lines, `lines for ${JSON.stringify(c)}`);
    assert.equal(sum(lines), c.figure, `sum for ${JSON.stringify(c)}`);
    for (const l of lines) assert.ok(l.amount >= 0, 'no negative line');
  }
});

test('money the order records with no payment row is printed, not dropped', () => {
  const lines = receivedLines([pay(5000), pay(3000)], 14000);
  assert.deepEqual(lines[0], { label: 'Recorded earlier', amount: 6000 });
  assert.equal(sum(lines), 14000);
});

test('more payments than fit fold into one "+ N more" line whose amount is the remainder', () => {
  const lines = receivedLines([pay(5000), pay(1000), pay(1000), pay(1000)], 8000);
  assert.deepEqual(lines[0], { label: '+ 2 more', amount: 6000 });
  assert.equal(lines.length, 3);
  assert.equal(sum(lines), 8000);
});

test('rows that ever sum past the figure collapse to the figure, never to a minus sign', () => {
  const lines = receivedLines([pay(5000), pay(4000), pay(4000)], 12000);
  assert.equal(lines.length, 1);
  assert.equal(sum(lines), 12000);
  assert.ok(lines[0].amount >= 0);
});

test('a refund row never reaches the bill', () => {
  const rows = [pay(5000), { kind: 'refund', amount: 1000, mode: 'Cash', at: '2026-12-29T12:00:00+05:30' }];
  assert.deepEqual(billPayments(rows).map(p => p.amount), [5000]);
  assert.deepEqual(billPayments(undefined), []);
});

test('amounts in words cover the rupee ladder', () => {
  assert.equal(inWords(0), 'Zero');
  assert.equal(inWords(18380), 'Eighteen Thousand Three Hundred Eighty Only');
  assert.equal(inWords(1250000), 'Twelve Lakh Fifty Thousand Only');
});
