const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const billingAccess = require('../../middlewares/billingAccess');
const { ROLES } = require('../../config/roles');
const { billingController: c } = require('../../controllers');
const { billingValidation: v } = require('../../validations');

const router = express.Router();

// Medical billing workarea: students the admin gave billing access.
router.use(auth(ROLES.STUDENT), billingAccess);
router.get('/meta', c.getMeta);
router.get('/dashboard', c.getDashboard);
router.get('/accounts', validate(v.getAccounts), c.getAccounts);
router.get('/accounts/:accountId', validate(v.getAccount), c.getAccount);
router.get('/accounts/:accountId/claims/:invoice', validate(v.getClaim), c.getClaim);

module.exports = router;
