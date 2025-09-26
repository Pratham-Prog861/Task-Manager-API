import { Router } from 'express';
import {
  getAllUsers,
  getUserById,
  updateProfile,
  deleteAccount,
  uploadAvatar,
  deleteAvatar,
  getUserStats
} from '../controllers/userController.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validateObjectId, validateUserUpdate } from '../middlewares/validation.js';
import { uploadAvatar as uploadAvatarMiddleware } from '../middlewares/upload.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// User profile routes
router.get('/profile', asyncHandler(getUserById)); // Get current user profile
router.put('/profile', validateUserUpdate, asyncHandler(updateProfile));
router.delete('/account', asyncHandler(deleteAccount));
router.get('/stats', asyncHandler(getUserStats));

// Avatar upload routes
router.post('/avatar', uploadAvatarMiddleware, asyncHandler(uploadAvatar));
router.delete('/avatar', asyncHandler(deleteAvatar));

// Admin routes (require admin role)
router.get('/', authorize('admin'), asyncHandler(getAllUsers));
router.get('/:id', authorize('admin'), validateObjectId, asyncHandler(getUserById));

export default router;
