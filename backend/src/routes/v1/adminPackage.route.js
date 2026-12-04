const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { packageValidation: v } = require('../../validations');
const { packageController: c } = require('../../controllers');

const router = express.Router();

// Admin role only: the home-page pricing cards.
router.use(auth(ROLES.ADMIN));

// Form options (limits, defaults, badges, currency). Declared before /:packageId.
router.get('/meta', c.getMeta);

router.route('/').get(validate(v.getPackages), c.getPackages).post(validate(v.createPackage), c.createPackage);

router
  .route('/:packageId')
  .get(validate(v.getPackage), c.getPackage)
  .patch(validate(v.updatePackage), c.updatePackage)
  .delete(validate(v.deletePackage), c.deletePackage); // soft delete

router.patch('/:packageId/status', validate(v.setPackageStatus), c.setPackageStatus); // active | disabled

module.exports = router;
