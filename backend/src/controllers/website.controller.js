const { purchaseGrantService } = require('../services');
const { welcomeEmail, paymentFailedEmail } = require('../email');
const httpStatus = require('../utils/httpStatus');

// Someone signed up on the website: send their sign-in details (once).
const welcome = async (req, res) => {
  welcomeEmail(req.params.userId, req.body.password); // not awaited, never throws
  res.status(httpStatus.NO_CONTENT).send();
};

// A payment was captured or refunded: unlock the charts now; a new purchase is also emailed.
const purchases = async (req, res) => {
  await purchaseGrantService.syncGrants({ _id: req.params.userId });
  res.status(httpStatus.NO_CONTENT).send();
};

// A payment failed: tell the student (the website calls this once per order).
const paymentFailed = async (req, res) => {
  paymentFailedEmail(req.params.userId, req.body.orderId); // not awaited, never throws
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = { welcome, purchases, paymentFailed };
