import { Router } from 'express';
import {
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile
} from '../controllers/authController.js';
import { authenticate } from '../middlewares/auth.js';
import {
  validateUserRegistration,
  validateUserLogin
} from '../middlewares/validation.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Public routes
router.post('/register', validateUserRegistration, asyncHandler(register));
router.post('/login', validateUserLogin, asyncHandler(login));
router.post('/refresh-token', asyncHandler(refreshToken));
router.post('/forgot-password', asyncHandler(forgotPassword));
router.post('/reset-password/:token', asyncHandler(resetPassword));

// Protected routes (require authentication)
router.use(authenticate); // Apply authentication middleware to all routes below

router.post('/logout', asyncHandler(logout));
router.get('/profile', asyncHandler(getProfile));
router.put('/change-password', asyncHandler(changePassword));

export default router;
