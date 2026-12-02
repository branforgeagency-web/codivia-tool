const { orderService } = require('../services');
const httpStatus = require('../utils/httpStatus');

// Razorpay webhook. req.body is the raw Buffer (express.raw on this route only): the signature is
// computed over the exact bytes Razorpay sent. A 2xx tells Razorpay to stop retrying.
const webhook = async (req, res) => {
  const out = await orderService.handleWebhook(req.body, req.get('x-razorpay-signature'), req.get('x-razorpay-event-id'));
  res.status(httpStatus.OK).json(out);
};

module.exports = { webhook };
