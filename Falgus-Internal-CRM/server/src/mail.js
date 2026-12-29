'use strict';
// Email copy of every invoice, sent from the server after pickup and after a revision.
// Needs SMTP settings (for Gmail or Google Workspace: smtp.gmail.com, port 465, and an app password).
const nodemailer = require('nodemailer');

let transport = null;
function mailer() {
  if (transport !== null) return transport;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  transport = SMTP_HOST && SMTP_USER && SMTP_PASS
    ? nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT || 465), secure: Number(SMTP_PORT || 465) === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } })
    : false;
  return transport;
}
const mailReady = () => !!mailer();

async function sendInvoiceMail({ to, order, pdf, fileName, settings }) {
  const t = mailer();
  if (!t) throw Object.assign(new Error('Email is not set up on the server'), { code: 'no_mail' });
  const revised = order.invoice.revisedAt ? ' (revised)' : '';
  const net = order.paid - order.refunded;
  await t.sendMail({
    from: process.env.MAIL_FROM || `${settings.bizName || "Falgu's"} <${process.env.SMTP_USER}>`,
    to,
    subject: `Invoice ${order.invoice.number}${revised}: ${order.farmer.name}, ${order.kgLoaded || order.kg} kg, Rs ${order.amount}`,
    text: [
      `Invoice ${order.invoice.number}${revised} for order ${order.orderNo}.`,
      `Farmer: ${order.farmer.name} (${order.farmer.mobile}), ${order.farmer.village || ''}`,
      `Kg loaded: ${order.kgLoaded} at Rs ${order.rate}/kg = Rs ${order.amount}`,
      `Paid: Rs ${net}, balance: Rs ${Math.max(0, order.amount - net)}`
    ].join('\n'),
    attachments: [{ filename: fileName, content: pdf, contentType: 'application/pdf' }]
  });
}

module.exports = { sendInvoiceMail, mailReady, _reset: () => { transport = null; } };
