const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { adminStudentValidation: v, purchaseValidation } = require('../../validations');
const { adminStudentController: c, purchaseController } = require('../../controllers');

const router = express.Router();

// Admin role only (checked by role, not Access Control): student scores and allocations.
router.use(auth(ROLES.ADMIN));

// Students page: cards with progress, status tabs, statistics. Paged (10 by default), searchable.
router
  .route('/')
  .get(validate(v.getStudents), c.getStudents)
  .post(validate(v.createStudent), c.createStudent); // add a student by hand

// Bulk allocate starter charts: preview, then apply. Declared before /:userId.
router.route('/bulk-allocate').get(c.previewBulk).post(c.applyBulk);

// Performance panel: one student with every saved score.
router
  .route('/:userId')
  .get(validate(v.getStudent), c.getStudent)
  .patch(validate(v.updateStudent), c.updateStudent) // edit name / email / password
  .delete(validate(v.deleteStudent), c.deleteStudent); // soft delete

// Disable / enable the account: { status: 'active' | 'disabled' }.
router.patch('/:userId/status', validate(v.setStatus), c.setStatus);

// Manage Access: the form's departments (with other students' ranges), and save the whole map.
router
  .route('/:userId/allocations')
  .get(validate(v.getAllocations), c.getAllocations)
  .put(validate(v.setAllocations), c.setAllocations);

// Packages this user bought on the home site (read-only).
router.get('/:userId/purchases', validate(purchaseValidation.getUserPurchases), purchaseController.getUserPurchases);

module.exports = router;
