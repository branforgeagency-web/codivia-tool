const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { chartPickValidation: v } = require('../../validations');
const { chartPickController: c } = require('../../controllers');

const router = express.Router();

// Choose Charts: the student spends the chart balance they bought.
router.use(auth(ROLES.STUDENT));

router.get('/', c.getOverview); // balance, packs, departments, levels, wording
router.get('/charts', validate(v.getCharts), c.getCharts); // one department's charts with the student's state on each
router.post('/', validate(v.pickCharts), c.pickCharts); // { charts: [id], left? }
router.post('/next', validate(v.pickNext), c.pickNext); // { dept, level, count, left? }: the next available ones
router.post('/unlock', validate(v.unlockCharts), c.unlockCharts); // { dept, left? }: every locked chart of a department (ended packs)
router.delete('/:chartId', validate(v.removePick), c.removePick); // refused while PICKS_REMOVABLE is false (config/chartPicks.js)

module.exports = router;
