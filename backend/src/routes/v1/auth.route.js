const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { loginLimiter, refreshLimiter, registerLimiter } = require('../../middlewares/rateLimiter');
const { authValidation, integrationValidation } = require('../../validations');
const { authController, integrationController } = require('../../controllers');

const router = express.Router();

router.post('/register', registerLimiter, validate(authValidation.register), authController.register);
router.post('/login', loginLimiter, validate(authValidation.login), authController.login);
router.post('/refresh-tokens', refreshLimiter, validate(authValidation.refreshTokens), authController.refreshTokens);
router.post('/logout', refreshLimiter, validate(authValidation.logout), authController.logout);
router.post('/logout-all', auth(), authController.logoutAll);
router.get('/me', auth(), authController.getMe);
// One-click sign-in from the partner portal (single-use ticket from /integration/.../sso-ticket).
router.post('/sso', loginLimiter, validate(integrationValidation.exchangeSso), integrationController.exchangeSso);

module.exports = router;
