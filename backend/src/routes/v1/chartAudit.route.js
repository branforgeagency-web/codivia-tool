const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { chartAuditValidation: v, aiReviewValidation: aiV } = require('../../validations');
const { chartAuditController: c, aiReviewController: aiC } = require('../../controllers');

const router = express.Router();

// Auditor role only, and only the students / departments an admin assigned to the signed-in auditor.
router.use(auth(ROLES.AUDITOR));

router.get('/meta', c.getMeta); // labels, options, thresholds and limits for the auditor pages
router.get('/summary', c.getSummary); // dashboard tiles
router.get('/students', validate(v.getStudents), c.getStudents); // My Students
router.get('/queue', validate(v.getQueue), c.getQueue); // submitted charts to audit / audited

// One submitted chart: GET the chart + submission + audit; PUT saves a draft or completes the audit.
router
  .route('/:studentId/:chartId')
  .get(validate(v.getAudit), c.getAudit)
  .put(validate(v.saveAudit), c.saveAudit);

router.put('/:studentId/:chartId/appeal', validate(v.answerAppeal), c.answerAppeal); // answer the student's appeal
router.post('/:studentId/:chartId/finalize', validate(v.finalizeAudit), c.finalizeAudit); // Verify & complete
router.route('/:studentId/:chartId/report').get(validate(v.auditReport), c.getReport).post(validate(v.auditReport), c.sendReport); // audit report: preview · email to student
router.get('/:studentId/:chartId/ai-reviews', validate(aiV.getForAuditor), aiC.getForAuditor); // the student's AI analyses (read only)

module.exports = router;
