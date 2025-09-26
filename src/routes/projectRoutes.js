import { Router } from 'express';
import {
  createProject,
  getAllProjects,
  getProjectById,
  updateProject,
  deleteProject,
  getProjectTasks,
  addProjectMember,
  removeProjectMember,
  getProjectStats
} from '../controllers/projectController.js';
import { authenticate } from '../middlewares/auth.js';
import {
  validateProjectCreation,
  validateProjectUpdate,
  validateObjectId
} from '../middlewares/validation.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Main project routes
router.route('/')
  .get(asyncHandler(getAllProjects))
  .post(validateProjectCreation, asyncHandler(createProject));

router.route('/:id')
  .get(validateObjectId, asyncHandler(getProjectById))
  .put(validateObjectId, validateProjectUpdate, asyncHandler(updateProject))
  .delete(validateObjectId, asyncHandler(deleteProject));

// Project-specific routes
router.get('/:id/tasks', validateObjectId, asyncHandler(getProjectTasks));
router.get('/:id/stats', validateObjectId, asyncHandler(getProjectStats));

// Project member management
router.post('/:id/members', validateObjectId, asyncHandler(addProjectMember));
router.delete('/:id/members/:memberId', validateObjectId, asyncHandler(removeProjectMember));

export default router;
