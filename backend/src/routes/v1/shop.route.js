const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { shopValidation: v } = require('../../validations');
const { shopController: c } = require('../../controllers');

const router = express.Router();

// Student chart store: browse and price charts. Only preview fields, never records or keys.
router.use(auth(ROLES.STUDENT));

router.get('/catalog', c.getCatalog); // departments, counts and prices per difficulty, store settings
router.get('/charts', validate(v.listCharts), c.listCharts); // paged, ?dept=&difficulty=&workType=&available=
router.post('/cart/quote', validate(v.quoteCart), c.quoteCart); // { charts } -> server prices + problems

module.exports = router;
