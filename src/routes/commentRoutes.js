import { Router } from 'express';
import {
  createComment,
  getCommentById,
  updateComment,
  deleteComment,
  getCommentsByTask,
  getCommentsByUser,
  likeComment,
  unlikeComment
} from '../controllers/commentController.js';
import { authenticate } from '../middlewares/auth.js';
import { validateObjectId } from '../middlewares/validation.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Comment routes
router.post('/', asyncHandler(createComment));
router.get('/task/:taskId', validateObjectId, asyncHandler(getCommentsByTask));
router.get('/user/:userId', validateObjectId, asyncHandler(getCommentsByUser));

router.route('/:id')
  .get(validateObjectId, asyncHandler(getCommentById))
  .put(validateObjectId, asyncHandler(updateComment))
  .delete(validateObjectId, asyncHandler(deleteComment));

// Comment actions
router.post('/:id/like', validateObjectId, asyncHandler(likeComment));
router.delete('/:id/like', validateObjectId, asyncHandler(unlikeComment));

export default router;
