import { Router } from 'express';
import {
  createTask,
  getAllTasks,
  getTaskById,
  updateTask,
  deleteTask,
  assignTask,
  unassignTask,
  updateTaskStatus,
  getTaskComments,
  getMyTasks,
  getTasksByProject,
  getTasksByCategory,
  searchTasks
} from '../controllers/taskController.js';
import { authenticate } from '../middlewares/auth.js';
import {
  validateTaskCreation,
  validateTaskUpdate,
  validateTaskQuery,
  validateObjectId
} from '../middlewares/validation.js';
import { uploadAttachments } from '../middlewares/upload.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Search and filter routes (must come before /:id routes)
router.get('/search', validateTaskQuery, asyncHandler(searchTasks));
router.get('/my-tasks', asyncHandler(getMyTasks));
router.get('/project/:projectId', validateObjectId, asyncHandler(getTasksByProject));
router.get('/category/:categoryId', validateObjectId, asyncHandler(getTasksByCategory));

// Main task routes
router.route('/')
  .get(validateTaskQuery, asyncHandler(getAllTasks))
  .post(validateTaskCreation, uploadAttachments, asyncHandler(createTask));

router.route('/:id')
  .get(validateObjectId, asyncHandler(getTaskById))
  .put(validateObjectId, validateTaskUpdate, asyncHandler(updateTask))
  .delete(validateObjectId, asyncHandler(deleteTask));

// Task-specific actions
router.put('/:id/assign/:userId', validateObjectId, asyncHandler(assignTask));
router.put('/:id/unassign', validateObjectId, asyncHandler(unassignTask));
router.patch('/:id/status', validateObjectId, asyncHandler(updateTaskStatus));

// Task comments
router.get('/:id/comments', validateObjectId, asyncHandler(getTaskComments));

export default router;
