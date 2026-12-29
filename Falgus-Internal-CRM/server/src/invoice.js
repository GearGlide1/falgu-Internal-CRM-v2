'use strict';
// The bill PDF. One page of 840 x 650 pt with no margins, matching the Falgu's bill.js layout.
// Every text run splits Devanagari/₹ from Latin so mixed Hindi/English renders cleanly with
// Noto Sans & Noto Sans Devanagari (embedded TTF for copy/search support).
const PDFDocument = require('pdfkit');
const path = require('path');

const asset = f => path.join(__dirname, '..', 'assets', 'fonts', f);
const FONTS = {
  latin400: asset('NotoSans-Regular.ttf'),
  latin700: asset('NotoSans-Bold.ttf'),
  hi400: asset('NotoSansDevanagari-Regular.ttf'),
  hi700: asset('NotoSansDevanagari-Bold.ttf')
};
const LOGO = path.join(__dirname, '..', 'assets', 'falgus-logo.png');

/* ---------- constants & layout ---------- */
const PAGE = { w: 840, h: 650 };
const INK = '#172B3D';
const SUB = '#506275';
const BLUE = '#1D78B5';
const RULE_COLOR = '#D1DBE0';
const BAND_COLOR = '#EAF3FB';
const CANCEL_COLOR = '#b32926';
const CANCEL_TEXT = '#ad3022';
const REFUND_COLOR = '#bf291e';
const TZ = process.env.APP_TZ || 'Asia/Kolkata';

const ITEM_COLS = [
  { key: 'item', label: 'Item', at: 46, align: 'left' },
  { key: 'qty', label: 'Quantity', at: 503, align: 'right' },
  { key: 'rate', label: 'Rate (per bag)', at: 644, align: 'right' },
  { key: 'amount', label: 'Amount', at: 795, align: 'right' }
];

const LAYOUT = {
  page: PAGE,
  content: { left: 38, right: 802, width: 764 },
  meta: { rows: 4, labelX: 474, valueX: 802, top: 75, step: 20 },
  itemCols: ITEM_COLS,
  table: { top: 263, bandH: 35, headY: 285, rowY: 318, hsnY: 337, ruleY: 349 },
  footer: { ruleY: 603, sigRuleY: 560, noteY: 625 }
};

/* ---------- formatting helpers ---------- */
const round2 = n => Math.round(Number(n || 0) * 100) / 100;
const num = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const money = n => {
  const v = Number(n || 0);
  return (v < 0 ? '-₹' : '₹') + Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
const telDigits = m => String(m || '').replace(/\D/g, '').slice(-10);
const date = v =>
  v
    ? new Date(v).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: TZ
      })
    : '-';

function inWords(amount) {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const under100 = n => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? '-' + ones[n % 10] : ''}`);
  const under1000 = n =>
    n >= 100
      ? `${under100(Math.floor(n / 100))} Hundred${n % 100 ? ' ' + under100(n % 100) : ''}`
      : under100(n);
  let n = Math.round(Number(amount || 0));
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${under1000(crore)} Crore`);
  if (lakh) parts.push(`${under1000(lakh)} Lakh`);
  if (thousand) parts.push(`${under1000(thousand)} Thousand`);
  if (n) parts.push(under1000(n));
  return parts.join(' ') + ' Only';
}

/* ---------- received lines helpers (kept exported for tests) ---------- */
const RECEIVED_LINES = 3;
const payLabel = p => [p.mode || 'UPI', date(p.at)].join(' · ');
const billPayments = payments => (payments || []).filter(p => p && p.kind !== 'refund');

function receivedLines(rows, target) {
  const figure = round2(Math.max(0, target));
  const total = round2(rows.reduce((a, p) => a + Number(p.amount || 0), 0));
  if (total - figure > 0.005) return [{ label: 'Recorded earlier', amount: figure }];
  let tailCount = Math.min(rows.length, RECEIVED_LINES);
  const diff = round2(figure - total);
  if (rows.length > tailCount || Math.abs(diff) >= 0.005) tailCount = Math.min(tailCount, RECEIVED_LINES - 1);
  const tail = rows.slice(rows.length - tailCount);
  const head = rows.slice(0, rows.length - tailCount);
  const folded = round2(head.reduce((a, p) => a + Number(p.amount || 0), 0) + diff);
  const lines = [];
  if (head.length || Math.abs(folded) >= 0.005) {
    lines.push({ label: head.length ? `+ ${head.length} more` : 'Recorded earlier', amount: folded });
  }
  tail.forEach(p => lines.push({ label: payLabel(p), amount: Number(p.amount || 0) }));
  return lines;
}

/* ---------- the bill PDF ---------- */
function invoicePdf(order, payments, s = {}) {
  return new Promise((resolve, reject) => {
    const inv = order.invoice || {};
    const billNo = String(inv.number || order.orderNo || 'BILL');
    const cancelled = order.status === 'cancelled';
    const records = Array.isArray(payments) ? payments : [];

    const doc = new PDFDocument({
      size: [PAGE.w, PAGE.h],
      margin: 0,
      info: { Title: billNo }
    });
    const chunks = [];
    doc.on('data', b => chunks.push(b));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    for (const k of Object.keys(FONTS)) doc.registerFont(k, FONTS[k]);

    function text(
      value,
      x,
      y,
      size = 11,
      bold = false,
      right = false,
      color = bold ? INK : SUB,
      max = 760
    ) {
      const runs = String(value == null ? '' : value).match(/[\u0900-\u097f₹]+|[^\u0900-\u097f₹]+/gu) || [];
      const font = str => doc.font((/^[\u0900-\u097f₹]/.test(str) ? 'hi' : 'latin') + (bold ? 700 : 400));
      const width = () => runs.reduce((sum, str) => sum + font(str).widthOfString(str), 0);
      doc.fontSize(size).fillColor(color);
      const w = width();
      if (w > max && w > 0) doc.fontSize((size * max) / w);
      let cx = right ? x - width() : x;
      for (const run of runs) {
        font(run).text(run, cx, y, { lineBreak: false, baseline: 'alphabetic' });
        cx += doc.widthOfString(run);
      }
    }

    const rule = (y, x = 38, end = 802, color = RULE_COLOR) =>
      doc.moveTo(x, y).lineTo(end, y).lineWidth(1.3).strokeColor(color).stroke();

    // Top accent bar
    doc.rect(0, 0, 840, 5).fill(BLUE);

    // Logo clipped in circle
    try {
      doc
        .save()
        .circle(62.6, 52.4, 19.7)
        .clip()
        .image(LOGO, 38, 28, { width: 48 })
        .restore();
    } catch {
      /* a missing logo must not stop the bill */
    }

    // Company block (left)
    const company = s.legalName || 'Swadesh Agro Solution Private Limited';
    const yard = [s.bizName || "Falgu's", 'Compost yard'].filter(Boolean).join(' · ');
    const billingLine = [s.address, s.gstin ? 'GSTIN ' + s.gstin : ''].filter(Boolean).join(' · ');
    const phoneDigits = telDigits(s.phone);

    text(company, 100, 44, 14, true, false, INK, 345);
    text(yard, 100, 65, 11, false, false, SUB, 330);
    if (billingLine) text(billingLine, 100, 84, 10, false, false, SUB, 340);
    if (phoneDigits) text('Phone +91 ' + phoneDigits, 100, 104);

    // Bill heading & metadata (right)
    text(
      cancelled ? 'Bill · CANCELLED' : 'Bill',
      802,
      49,
      20,
      true,
      true,
      cancelled ? CANCEL_COLOR : BLUE
    );

    const lastRecord = records.length ? records[records.length - 1] : null;
    const billedAt = inv.issuedAt || (lastRecord && lastRecord.at) || order.createdAt || new Date();
    const collectedAt = order.status === 'picked' ? (order.pickedAt || order.pickupDate) : null;
    const billedDate = order.pickupDate || billedAt;

    [
      ['Bill no.', billNo],
      ['Bill date', date(billedAt)],
      ['Order no.', order.orderNo || ''],
      [collectedAt ? 'Collected on' : 'Pickup date', date(collectedAt || billedDate)]
    ].forEach(([k, v], i) => {
      text(k, 474, 75 + i * 20);
      text(v, 802, 75 + i * 20, 11, true, true);
    });

    rule(155);

    // Billed to
    const f = order.farmer || {};
    const state = f.state || 'Bihar';
    text('Billed to', 38, 180, 11, true);
    text(f.name || '', 38, 202, 14, true, false, INK, 580);
    text(
      [f.village, f.district].filter(Boolean).join(', ') || '-',
      38,
      218,
      11,
      false,
      false,
      SUB,
      750
    );
    text('State · ' + state + (state === 'Bihar' ? ' (10)' : ''), 38, 233);
    if (f.mobile) text('Mobile +91 ' + telDigits(f.mobile), 38, 248);

    // Item table
    const kg = Number(order.kgLoaded || order.kg || 0);
    const bags = kg / 10;
    const ratePerBag = Number(order.rate || 0) * 10;
    const total = round2(Number(order.amount || 0));

    doc.rect(38, 263, 764, 35).fill(BAND_COLOR);
    [
      ['Item', 'Compost (organic manure)', 46],
      ['Quantity', num(bags) + ' bags (' + num(kg) + ' kg)', 503],
      ['Rate (per bag)', money(ratePerBag), 644],
      ['Amount', money(total), 795]
    ].forEach(([k, v, x], i) => {
      text(k, x, 285, 12, true, !!i, SUB);
      text(v, x, 318, 12, i === 0 || i === 3, !!i, INK);
    });
    text('HSN 3101', 46, 337, 10);

    rule(349);

    // In words (left)
    text('In words', 38, 378, 11, true);
    text(inWords(total), 38, 401, 13, true, false, INK, 385);

    // Totals block (right)
    const paid = round2(Math.max(0, Number(order.paid || 0) - Number(order.refunded || 0)));
    const due = total > paid ? round2(total - paid) : 0;
    const refundDue = paid > total ? round2(paid - total) : 0;

    rule(366, 445, 802, INK);
    text('Total', 445, 391, 15, true);
    text(money(total), 802, 391, 15, true, true);
    text('Advance received', 445, 419, 13);
    text(money(paid), 802, 419, 13, true, true);

    if (lastRecord) {
      text(
        [
          lastRecord.mode || 'Manual',
          lastRecord.ref || '',
          date(lastRecord.at)
        ]
          .filter(Boolean)
          .join(' · '),
        445,
        438,
        10,
        false,
        false,
        SUB,
        355
      );
    }

    const balanceLabel = refundDue
      ? 'To be refunded'
      : due
        ? 'Balance due'
        : 'Balance';
    text(balanceLabel, 445, 463, 13, true);
    text(
      money(refundDue || due),
      802,
      463,
      13,
      true,
      true,
      refundDue ? REFUND_COLOR : INK
    );

    rule(481);

    // Revision / cancellation notices
    if (inv.revisedAt) {
      text('•  This bill replaces bill ' + billNo + '.', 38, 503, 11);
    }
    if (cancelled) {
      const cancelDate = date(order.cancelledAt || order.updatedAt);
      const cancelWhy = order.cancelReason ? ' · ' + order.cancelReason : '';
      text(
        'Cancelled · ' + cancelDate + cancelWhy,
        38,
        524,
        11,
        true,
        false,
        CANCEL_TEXT,
        740
      );
    }

    // Footer & signatory
    const time = new Date(billedAt).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: TZ
    });
    text("Made on the Falgu’s portal · " + date(billedAt) + ', ' + time, 38, 563);
    if (phoneDigits) text('Questions? Call +91 ' + phoneDigits, 38, 581);

    rule(560, 602, 802, INK);
    text('For ' + company + ', authorised signatory', 802, 581, 10, false, true, SUB, 430);

    rule(603);
    text(
      'Computer-generated bill; not a tax invoice. / कंप्यूटर से बना बिल; यह कर बिल नहीं है।',
      38,
      625,
      10,
      false,
      false,
      SUB
    );

    // Payment history pages when more than 1 record
    if (records.length > 1) {
      for (const [i, r] of records.entries()) {
        if (i % 20 === 0) {
          doc.addPage({ size: [PAGE.w, PAGE.h], margin: 0 });
          text('Payment history · ' + (order.orderNo || billNo), 38, 45, 15, true);
          rule(62);
        }
        const y = 88 + (i % 20) * 24;
        text(date(r.at), 38, y);
        text(
          (r.kind || 'pay') + ' · ' + (r.mode || 'Manual'),
          145,
          y,
          11,
          true,
          false,
          INK,
          130
        );
        text(r.ref || '—', 285, y, 10, false, false, SUB, 230);
        text((r.by && r.by.name) || '—', 525, y, 10, false, false, SUB, 145);
        text(
          money(r.kind === 'refund' ? -Number(r.amount || 0) : Number(r.amount || 0)),
          800,
          y,
          11,
          true,
          true
        );
      }
    }

    doc.end();
  });
}

const invoiceFileName = o => {
  const bill = String((o.invoice && o.invoice.number) || o.orderNo || 'bill').replaceAll('/', '-');
  const suffix = o.status === 'cancelled' ? '-cancelled' : '';
  return (o.orderNo ? o.orderNo + '-' : 'Bill-') + bill + suffix + '.pdf';
};

module.exports = { invoicePdf, invoiceFileName, inWords, receivedLines, billPayments, LAYOUT };
