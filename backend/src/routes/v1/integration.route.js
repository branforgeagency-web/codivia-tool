const express = require('express');
const validate = require('../../middlewares/validate');
const integrationAuth = require('../../middlewares/integrationAuth');
const { integrationValidation: v } = require('../../validations');
const { integrationController: c } = require('../../controllers');

// Server-to-server only (partner portal backend, x-api-key). Never called from a browser.
const router = express.Router();

router.use(integrationAuth);
router.post('/students/link', validate(v.linkStudent), c.linkStudent);
router.post('/students/progress', validate(v.batchProgress), c.getBatchProgress);
router.post('/students/:externalId/sso-ticket', validate(v.byExternalId), c.createSsoTicket);
router.get('/students/:externalId/progress', validate(v.byExternalId), c.getStudentProgress);
router.get('/students/:externalId/allocations', validate(v.byExternalId), c.getAllocations);
// No PUT allocations: only the Codivia admin allocates charts. The shared save replaces the
// student's whole department list, so a partner call naming one dept would drop the others.

router.post('/students/:externalId/sync-password', validate(v.syncPassword), c.syncPassword); // portal login = Codivia login
router.put('/students/:externalId/password', validate(v.setPassword), c.setPassword);

module.exports = router;
