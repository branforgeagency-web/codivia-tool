const express = require('express');
const validate = require('../../middlewares/validate');
const { packageValidation: v } = require('../../validations');
const { packageController: c } = require('../../controllers');

const router = express.Router();

// Public (no sign-in): active packages for the home-page pricing section. ?dept=CARDIO narrows it.
router.get('/', validate(v.getPublicPackages), c.getPublicPackages);

module.exports = router;
