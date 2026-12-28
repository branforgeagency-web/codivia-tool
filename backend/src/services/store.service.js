const chartPickService = require('./chartPick.service');
const homePayment = require('./homePayment.service');
const packageService = require('./package.service');
const { syncGrants } = require('./purchaseGrant.service');
const { STORE_TEXT } = require('../config/store');

// ---------- Buy Charts: chart packages ----------

const getStore = async (student) => {
  const [{ balance }, packages] = await Promise.all([chartPickService.getOverview(student), packageService.getPublicPackages()]);
  return { ready: homePayment.isConfigured(), balance, packages: packages.results, currency: packages.currency, text: STORE_TEXT };
};

const quote = (student, { packageId, couponCode }) => homePayment.quote(student, { packageId, couponCode });
const createOrder = (student, { packageId, couponCode }) => homePayment.createOrder(student, { packageId, couponCode });

// Paid: unlock the charts now, so they are there when the page reloads.
const settle = async (student, { payment }) => {
  if (payment.paid) await syncGrants(student);
  return { payment };
};
const getOrder = async (student, orderId) => settle(student, await homePayment.getOrder(student, orderId));
const recordAttempt = async (student, orderId, body) => settle(student, await homePayment.recordAttempt(student, orderId, body));
const verify = async (student, body) => settle(student, await homePayment.verify(student, body));

module.exports = { getStore, quote, createOrder, getOrder, recordAttempt, verify };
