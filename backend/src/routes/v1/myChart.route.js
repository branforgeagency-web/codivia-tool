const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { myChartValidation: v, aiReviewValidation: aiV } = require('../../validations');
const { myChartController: c, aiReviewController: aiC } = require('../../controllers');

const router = express.Router();

// Student "My Charts": only the signed-in student's own allocation. Never returns answer keys.
router.use(auth(ROLES.STUDENT));

// Department cards + stat tiles (10 per page, search, status tabs).
router.get('/', validate(v.getMyDepartments), c.getMyDepartments);

// One department's chart queue (10 per page, search, To do / Deferred / Completed, work type chips).
router.get('/:deptKey/charts', validate(v.getMyQueue), c.getMyQueue);

// One chart to work: documents, encounter, original charges / denial, the student's saved work.
router.get('/:deptKey/charts/:chartId', validate(v.getMyChart), c.getMyChart);

// The student's work on that chart (submitting is PUT /chart-results/:chartId).
router.get('/:deptKey/charts/:chartId/work', validate(v.getWork), c.getWork); // poll for query answers
router.put('/:deptKey/charts/:chartId/work', validate(v.saveWork), c.saveWork); // autosave
router.post('/:deptKey/charts/:chartId/defer', validate(v.deferChart), c.deferChart);
router.post('/:deptKey/charts/:chartId/transfer', validate(v.transferChart), c.transferChart);
router.post('/:deptKey/charts/:chartId/queries', validate(v.sendQuery), c.sendQuery);
router.post('/:deptKey/charts/:chartId/queries/:queryId/close', validate(v.closeQuery), c.closeQuery);
router.post('/:deptKey/charts/:chartId/session', validate(v.openSession), c.openSession); // denial: accept correction
// Inpatient: CODIVIA Grouper (MS-DRG) for the codes on screen.
router.post('/:deptKey/charts/:chartId/group', validate(v.groupChart), c.groupChart);
router.post('/:deptKey/charts/:chartId/comments', validate(v.addComment), c.addComment);
router.post('/:deptKey/charts/:chartId/request-audit', validate(v.requestAudit), c.requestAudit); // Submit to Audit
router.post('/:deptKey/charts/:chartId/appeal', validate(v.sendAppeal), c.sendAppeal); // appeal audit findings
router.post('/:deptKey/charts/:chartId/pause-audit', validate(v.pauseAudit), c.pauseAudit); // take it back from the audit to correct it
router.post('/:deptKey/charts/:chartId/redo', validate(v.redoChart), c.redoChart); // new attempt (old one kept in history)
router.get('/:deptKey/charts/:chartId/audit-report', validate(v.getMyReport), c.getMyReport); // audit report, once the auditor sent it
// "Validate using AI": GET history + button state, POST runs one analysis (services/aiReview.service.js).
router.route('/:deptKey/charts/:chartId/ai-reviews').get(validate(aiV.getMyReviews), aiC.getMyReviews).post(validate(aiV.runMyReview), aiC.runMyReview);

module.exports = router;
