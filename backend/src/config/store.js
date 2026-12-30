// Buy Charts (student page /buy-charts, a tab of Choose Charts): chart packages. The payment itself is taken by the website's server
// (services/homePayment.service.js), the same Razorpay checkout as on the website.

const STORE_TEXT = Object.freeze({
  title: 'Buy Charts',
  subtitle: 'Buy a package, then choose your charts.',
  packagesTitle: 'Buy charts',
  packagesNote: 'You choose the charts after paying, from any department, system, disease and difficulty. When the access days end, the charts you chose are locked and charts you have not chosen are lost.',
  noPackages: 'No packages are on sale right now.',
  freeBalance: 'You still have {left} chart(s) in your balance. You can choose charts without paying.',
  off: 'Buying is not available right now. Please try again later.',
  offline: 'We could not reach the payment service. You have not been charged. Please try again in a moment.',
});

module.exports = { STORE_TEXT };
