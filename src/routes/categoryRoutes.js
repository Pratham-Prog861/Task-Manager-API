import { Router } from 'express';
import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
  getCategoryTasks,
  getCategoryStats
} from '../controllers/categoryController.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validateObjectId } from '../middlewares/validation.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Main category routes
router.route('/')
  .get(asyncHandler(getAllCategories))
  .post(asyncHandler(createCategory));

router.route('/:id')
  .get(validateObjectId, asyncHandler(getCategoryById))
  .put(validateObjectId, asyncHandler(updateCategory))
  .delete(validateObjectId, authorize('admin'), asyncHandler(deleteCategory));

// Category-specific routes
router.get('/:id/tasks', validateObjectId, asyncHandler(getCategoryTasks));
router.get('/:id/stats', validateObjectId, asyncHandler(getCategoryStats));

export default router;
