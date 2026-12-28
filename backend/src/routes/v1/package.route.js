const express = require('express');
const { packageController: c } = require('../../controllers');

const router = express.Router();

// Public (no sign-in): active packages for the home-page pricing section.
router.get('/', c.getPublicPackages);

module.exports = router;
