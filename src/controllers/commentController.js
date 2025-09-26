import Comment from '../models/Comment.js';
import Task from '../models/Task.js';
import {
  sendSuccessResponse,
  sendCreatedResponse,
  sendNoContentResponse
} from '../utils/apiResponse.js';
import {
  createNotFoundError,
  createBadRequestError,
  createForbiddenError
} from '../utils/apiError.js';


export const createComment = async (req, res) => {
  const userId = req.user.id;
  const { content, taskId, parentComment } = req.body;

  if (!content || !taskId) {
    throw createBadRequestError('Content and task ID are required');
  }

  // Verify task exists and user has access
  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this task');
  }

  // If it's a reply, verify parent comment exists
  if (parentComment) {
    const parent = await Comment.findById(parentComment);
    if (!parent || parent.task.toString() !== taskId.toString()) {
      throw createBadRequestError('Invalid parent comment');
    }
  }

  const comment = new Comment({
    content,
    task: taskId,
    author: userId,
    parentComment: parentComment || null
  });

  await comment.save();
  await comment.populate('author', 'username firstName lastName avatar');

  return sendCreatedResponse(res, { comment }, 'Comment created successfully');
};


export const getCommentById = async (req, res) => {
  const commentId = req.params.id;
  const userId = req.user.id;

  const comment = await Comment.findById(commentId)
    .populate('author', 'username firstName lastName avatar')
    .populate('task', 'title project')
    .populate({
      path: 'task',
      populate: {
        path: 'project',
        select: 'name owner members'
      }
    });

  if (!comment || comment.isDeleted) {
    throw createNotFoundError('Comment not found');
  }

  // Check access through task's project
  if (!comment.task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this comment');
  }

  return sendSuccessResponse(res, { comment }, 'Comment retrieved successfully');
};


export const updateComment = async (req, res) => {
  const commentId = req.params.id;
  const userId = req.user.id;
  const { content } = req.body;

  if (!content) {
    throw createBadRequestError('Content is required');
  }

  const comment = await Comment.findById(commentId);

  if (!comment || comment.isDeleted) {
    throw createNotFoundError('Comment not found');
  }

  // Only comment author can update
  if (comment.author.toString() !== userId.toString()) {
    throw createForbiddenError('You can only update your own comments');
  }

  // Check if comment is too old to edit (24 hours)
  const commentAge = Date.now() - comment.createdAt.getTime();
  const maxEditTime = 24 * 60 * 60 * 1000;

  if (commentAge > maxEditTime && req.user.role !== 'admin') {
    throw createForbiddenError('Comments can only be edited within 24 hours');
  }

  comment.content = content;
  await comment.save();
  await comment.populate('author', 'username firstName lastName avatar');

  return sendSuccessResponse(res, { comment }, 'Comment updated successfully');
};


export const deleteComment = async (req, res) => {
  const commentId = req.params.id;
  const userId = req.user.id;

  const comment = await Comment.findById(commentId)
    .populate('task', 'project')
    .populate({
      path: 'task',
      populate: {
        path: 'project',
        select: 'owner members'
      }
    });

  if (!comment || comment.isDeleted) {
    throw createNotFoundError('Comment not found');
  }

  // Can delete if: comment author, project owner, or admin
  const isAuthor = comment.author.toString() === userId.toString();
  const isProjectOwner = comment.task.project.owner.toString() === userId.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isAuthor && !isProjectOwner && !isAdmin) {
    throw createForbiddenError('Insufficient permissions to delete comment');
  }

  // Soft delete
  await comment.softDelete();

  return sendNoContentResponse(res, 'Comment deleted successfully');
};


export const getCommentsByTask = async (req, res) => {
  const taskId = req.params.taskId;
  const userId = req.user.id;

  // Verify task access
  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this task');
  }

  // Get top-level comments with replies
  const topLevelComments = await Comment.findTopLevel(taskId);

  const commentsWithReplies = await Promise.all(
    topLevelComments.map(async (comment) => {
      const replies = await Comment.find({
        parentComment: comment._id,
        isDeleted: false
      })
      .populate('author', 'username firstName lastName avatar')
      .sort({ createdAt: 1 });

      return {
        ...comment.toObject(),
        replies
      };
    })
  );

  return sendSuccessResponse(res, {
    comments: commentsWithReplies,
    totalComments: await Comment.countDocuments({ task: taskId, isDeleted: false })
  }, 'Task comments retrieved successfully');
};


export const getCommentsByUser = async (req, res) => {
  const targetUserId = req.params.userId;
  const currentUserId = req.user.id;

  const comments = await Comment.find({
    author: targetUserId,
    isDeleted: false
  })
    .populate('author', 'username firstName lastName avatar')
    .populate('task', 'title project')
    .sort({ createdAt: -1 })
    .limit(50);

  // Filter comments based on project access
  const accessibleComments = [];
  for (const comment of comments) {
    const task = await Task.findById(comment.task._id).populate('project');
    if (task && task.project.isMember(currentUserId)) {
      accessibleComments.push(comment);
    }
  }

  return sendSuccessResponse(res, {
    comments: accessibleComments
  }, 'User comments retrieved successfully');
};


export const likeComment = async (req, res) => {
  const commentId = req.params.id;
  const userId = req.user.id;

  const comment = await Comment.findById(commentId)
    .populate('task', 'project')
    .populate({
      path: 'task',
      populate: {
        path: 'project'
      }
    });

  if (!comment || comment.isDeleted) {
    throw createNotFoundError('Comment not found');
  }

  // Check access
  if (!comment.task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this comment');
  }

  // Toggle like
  const isLiked = comment.isLikedByUser(userId);
  await comment.toggleLike(userId);

  return sendSuccessResponse(res, {
    comment,
    isLiked: !isLiked,
    likeCount: comment.likeCount
  }, `Comment ${!isLiked ? 'liked' : 'unliked'} successfully`);
};


export const unlikeComment = async (req, res) => {
  return await likeComment(req, res);
};
