const express = require('express');
const router = express.Router();
const userController = require('../controllers/authController');
const { createLimiter } = require('../middleware/rateLimit');

// Only failed logins count.
const loginLimiter = createLimiter({ minutes: 15, max: 10, skipSuccessfulRequests: true });
// Sends an email.
const forgotPasswordLimiter = createLimiter({ minutes: 60, max: 8 });
const registerLimiter = createLimiter({ minutes: 15, max: 15 });
const resetPasswordLimiter = createLimiter({ minutes: 15, max: 15 });

router.get('/login', userController.renderLoginPage);
router.post('/login', loginLimiter, userController.login);
router.get('/forgot-password', userController.renderForgotPasswordPage);
router.post('/forgot-password', forgotPasswordLimiter, userController.forgotPassword);
router.get('/register', userController.renderRegistrationPage);
router.post('/register', registerLimiter, userController.registerFromInvite);
router.get('/reset-password', userController.renderResetPasswordPage);
router.post('/reset-password', resetPasswordLimiter, userController.resetPassword);
router.get('/logout', userController.logout);

module.exports = router;
