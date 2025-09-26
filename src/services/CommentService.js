import Comment from '../models/Comment.js';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import User from '../models/User.js';
import {
  createNotFoundError,
  createBadRequestError,
  createForbiddenError
} from '../utils/apiError.js';
import NotificationService from './NotificationService.js';

class CommentService {

  async createComment(commentData, authorId) {
    const { content, taskId, parentComment, mentions = [] } = commentData;

    // Comprehensive validation
    if (!content || content.trim().length === 0) {
      throw createBadRequestError('Comment content is required');
    }

    if (!taskId) {
      throw createBadRequestError('Task ID is required');
    }

    if (content.trim().length > 5000) {
      throw createBadRequestError('Comment content cannot exceed 5000 characters');
    }

    // Verify task access
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(authorId)) {
      throw createForbiddenError('Access denied to this task');
    }

    // Validate parent comment for replies
    let parentCommentDoc = null;
    if (parentComment) {
      parentCommentDoc = await Comment.findById(parentComment);
      if (!parentCommentDoc || parentCommentDoc.task.toString() !== taskId.toString()) {
        throw createBadRequestError('Invalid parent comment');
      }

      // Prevent deeply nested replies (max 2 levels)
      if (parentCommentDoc.parentComment) {
        throw createBadRequestError('Cannot reply to a reply. Please reply to the main comment.');
      }
    }

    // Validate mentions - only project members can be mentioned
    const validMentions = [];
    if (mentions.length > 0) {
      const mentionedUsers = await User.find({
        _id: { $in: mentions },
        isActive: true
      });

      for (const user of mentionedUsers) {
        if (task.project.isMember(user._id.toString())) {
          validMentions.push(user._id);
        }
      }
    }

    // Create comment
    const comment = new Comment({
      content: content.trim(),
      task: taskId,
      author: authorId,
      parentComment: parentComment || null,
      mentions: validMentions,
      isEdited: false
    });

    await comment.save();

    await comment.populate([
      { path: 'author', select: 'username firstName lastName avatar' },
      { path: 'mentions', select: 'username firstName lastName' }
    ]);

    // Update task's last activity
    task.updatedAt = new Date();
    await task.save();

    // Send comprehensive notifications
    await this.sendCommentNotifications(comment, task, authorId);

    return comment;
  }


  async getCommentById(commentId, userId) {
    const comment = await Comment.findById(commentId)
      .populate('author', 'username firstName lastName avatar')
      .populate('mentions', 'username firstName lastName')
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

    if (!comment.task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this comment');
    }

    return comment;
  }


  async updateComment(commentId, updateData, userId) {
    const { content, mentions = [] } = updateData;

    if (!content || content.trim().length === 0) {
      throw createBadRequestError('Comment content is required');
    }

    if (content.trim().length > 5000) {
      throw createBadRequestError('Comment content cannot exceed 5000 characters');
    }

    const comment = await Comment.findById(commentId)
      .populate('task')
      .populate({
        path: 'task',
        populate: { path: 'project' }
      });

    if (!comment || comment.isDeleted) {
      throw createNotFoundError('Comment not found');
    }

    // Only comment author can update
    if (comment.author.toString() !== userId.toString()) {
      throw createForbiddenError('You can only update your own comments');
    }

    // Check edit time limit (24 hours by default)
    const editTimeLimit = process.env.COMMENT_EDIT_TIME_LIMIT || 24 * 60 * 60 * 1000;
    const commentAge = Date.now() - comment.createdAt.getTime();

    if (commentAge > editTimeLimit) {
      throw createForbiddenError('Comments can only be edited within 24 hours of creation');
    }

    // Validate mentions
    const validMentions = [];
    if (mentions.length > 0) {
      const mentionedUsers = await User.find({
        _id: { $in: mentions },
        isActive: true
      });

      for (const user of mentionedUsers) {
        if (comment.task.project.isMember(user._id.toString())) {
          validMentions.push(user._id);
        }
      }
    }

    // Update comment with edit tracking
    const originalContent = comment.content;
    comment.content = content.trim();
    comment.mentions = validMentions;
    comment.isEdited = originalContent !== content.trim();
    comment.editedAt = new Date();

    await comment.save();

    await comment.populate([
      { path: 'author', select: 'username firstName lastName avatar' },
      { path: 'mentions', select: 'username firstName lastName' }
    ]);

    // Send notifications for new mentions
    if (validMentions.length > 0) {
      await this.sendMentionNotifications(comment, comment.task, userId);
    }

    return comment;
  }


  async deleteComment(commentId, userId) {
    const comment = await Comment.findById(commentId)
      .populate('task')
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

    // Check permissions: author, task creator, project owner, or admin
    const isAuthor = comment.author.toString() === userId.toString();
    const isTaskCreator = comment.task.createdBy?.toString() === userId.toString();
    const isProjectOwner = comment.task.project.owner.toString() === userId.toString();
    const userRole = await this.getUserRole(userId);

    if (!isAuthor && !isTaskCreator && !isProjectOwner && userRole !== 'admin') {
      throw createForbiddenError('Insufficient permissions to delete comment');
    }

    // Soft delete comment
    await comment.softDelete();

    // Cascade delete replies for parent comments
    if (!comment.parentComment) {
      await Comment.updateMany(
        { parentComment: commentId },
        {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: userId
        }
      );
    }

    return true;
  }


  async getCommentsByTask(taskId, userId, options = {}) {
    const { page = 1, limit = 20, sortOrder = 'asc' } = options;

    // Verify task access
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this task');
    }

    const skip = (page - 1) * limit;

    // Get top-level comments
    const topLevelComments = await Comment.find({
      task: taskId,
      parentComment: null,
      isDeleted: false
    })
      .populate('author', 'username firstName lastName avatar')
      .populate('mentions', 'username firstName lastName')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: sortOrder === 'asc' ? 1 : -1 });

    // Get replies for each comment
    const commentsWithReplies = await Promise.all(
      topLevelComments.map(async (comment) => {
        const replies = await Comment.find({
          parentComment: comment._id,
          isDeleted: false
        })
          .populate('author', 'username firstName lastName avatar')
          .populate('mentions', 'username firstName lastName')
          .sort({ createdAt: 1 });

        return {
          ...comment.toObject(),
          replies,
          replyCount: replies.length
        };
      })
    );

    const totalComments = await Comment.countDocuments({
      task: taskId,
      parentComment: null,
      isDeleted: false
    });

    return {
      comments: commentsWithReplies,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalComments / limit),
        totalItems: totalComments,
        hasNextPage: page < Math.ceil(totalComments / limit),
        hasPrevPage: page > 1
      }
    };
  }


  async getCommentsByUser(userId, currentUserId, options = {}) {
    const { limit = 50, taskId, projectId } = options;

    let filter = {
      author: userId,
      isDeleted: false
    };

    if (taskId) {
      filter.task = taskId;
    }

    const comments = await Comment.find(filter)
      .populate('author', 'username firstName lastName avatar')
      .populate('task', 'title project')
      .populate({
        path: 'task',
        populate: {
          path: 'project',
          select: 'name owner members'
        }
      })
      .sort({ createdAt: -1 })
      .limit(limit);

    // Filter based on project access
    const accessibleComments = [];
    for (const comment of comments) {
      if (comment.task && comment.task.project) {
        if (comment.task.project.isMember(currentUserId)) {
          if (!projectId || comment.task.project._id.toString() === projectId.toString()) {
            accessibleComments.push(comment);
          }
        }
      }
    }

    return accessibleComments;
  }


  async likeComment(commentId, userId) {
    const comment = await Comment.findById(commentId)
      .populate('task')
      .populate({
        path: 'task',
        populate: { path: 'project' }
      });

    if (!comment || comment.isDeleted) {
      throw createNotFoundError('Comment not found');
    }

    if (!comment.task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this comment');
    }

    // Toggle like status
    const isLiked = comment.isLikedByUser(userId);
    await comment.toggleLike(userId);

    await comment.populate('author', 'username firstName lastName avatar');

    return {
      comment,
      isLiked: !isLiked,
      likeCount: comment.likeCount
    };
  }


  async getCommentReactions(commentId, userId) {
    const comment = await Comment.findById(commentId)
      .populate('task')
      .populate({
        path: 'task',
        populate: { path: 'project' }
      })
      .populate('likes', 'username firstName lastName avatar');

    if (!comment || comment.isDeleted) {
      throw createNotFoundError('Comment not found');
    }

    if (!comment.task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this comment');
    }

    return {
      likeCount: comment.likeCount,
      isLikedByCurrentUser: comment.isLikedByUser(userId),
      likes: comment.likes.map(user => ({
        id: user._id,
        username: user.username,
        fullName: user.fullName,
        avatar: user.avatar
      }))
    };
  }

  async searchComments(query, userId, options = {}) {
    const { taskId, projectId, limit = 20, authorId } = options;

    if (!query || query.trim().length < 2) {
      throw createBadRequestError('Search query must be at least 2 characters long');
    }

    let baseFilter = {
      isDeleted: false,
      content: { $regex: query, $options: 'i' }
    };

    if (authorId) {
      baseFilter.author = authorId;
    }

    if (taskId) {
      baseFilter.task = taskId;
    }

    const comments = await Comment.find(baseFilter)
      .populate('author', 'username firstName lastName avatar')
      .populate('task', 'title project')
      .populate({
        path: 'task',
        populate: {
          path: 'project',
          select: 'name owner members'
        }
      })
      .sort({ createdAt: -1 })
      .limit(limit);

    // Filter based on project access
    const accessibleComments = [];
    for (const comment of comments) {
      if (comment.task && comment.task.project) {
        if (comment.task.project.isMember(userId)) {
          if (!projectId || comment.task.project._id.toString() === projectId.toString()) {
            accessibleComments.push(comment);
          }
        }
      }
    }

    return accessibleComments;
  }


  async getCommentStats(userId, options = {}) {
    const { taskId, projectId, timeframe = 'all' } = options;

    let dateFilter = {};
    if (timeframe === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      dateFilter.createdAt = { $gte: weekAgo };
    } else if (timeframe === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      dateFilter.createdAt = { $gte: monthAgo };
    }

    let baseFilter = {
      isDeleted: false,
      ...dateFilter
    };

    // Handle different scopes (task, project, or all accessible)
    if (taskId) {
      const task = await Task.findById(taskId).populate('project');
      if (!task || !task.project.isMember(userId)) {
        throw createForbiddenError('Access denied to this task');
      }
      baseFilter.task = taskId;
    } else if (projectId) {
      const project = await Project.findById(projectId);
      if (!project || !project.isMember(userId)) {
        throw createForbiddenError('Access denied to this project');
      }
      const projectTasks = await Task.find({ project: projectId }).select('_id');
      baseFilter.task = { $in: projectTasks.map(t => t._id) };
    } else {
      // Get all accessible tasks
      const userProjects = await Project.find({
        $or: [
          { owner: userId },
          { 'members.user': userId }
        ]
      }).select('_id');

      const accessibleTasks = await Task.find({
        project: { $in: userProjects.map(p => p._id) }
      }).select('_id');

      baseFilter.task = { $in: accessibleTasks.map(t => t._id) };
    }

    // Get comprehensive statistics
    const [
      totalComments,
      topLevelComments,
      replies,
      commentsWithLikes,
      averageLikes,
      commentsByAuthor,
      recentComments
    ] = await Promise.all([
      Comment.countDocuments(baseFilter),
      Comment.countDocuments({ ...baseFilter, parentComment: null }),
      Comment.countDocuments({ ...baseFilter, parentComment: { $ne: null } }),
      Comment.countDocuments({ ...baseFilter, likeCount: { $gt: 0 } }),
      Comment.aggregate([
        { $match: { ...baseFilter, likeCount: { $gt: 0 } } },
        { $group: { _id: null, avgLikes: { $avg: '$likeCount' } } }
      ]),
      Comment.aggregate([
        { $match: baseFilter },
        {
          $lookup: {
            from: 'users',
            localField: 'author',
            foreignField: '_id',
            as: 'authorInfo'
          }
        },
        {
          $group: {
            _id: '$author',
            count: { $sum: 1 },
            authorName: { $first: { $arrayElemAt: ['$authorInfo.fullName', 0] } }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]),
      Comment.find(baseFilter)
        .populate('author', 'username firstName lastName avatar')
        .populate('task', 'title')
        .sort({ createdAt: -1 })
        .limit(5)
    ]);

    return {
      overview: {
        totalComments,
        topLevelComments,
        replies,
        commentsWithLikes,
        averageLikes: averageLikes[0]?.avgLikes || 0
      },
      breakdown: {
        topLevel: topLevelComments,
        replies: replies,
        engagementRate: totalComments > 0 ? Math.round((commentsWithLikes / totalComments) * 100) : 0
      },
      topContributors: commentsByAuthor,
      recentActivity: recentComments.map(comment => ({
        id: comment._id,
        content: comment.content.substring(0, 100) + (comment.content.length > 100 ? '...' : ''),
        author: comment.author,
        task: comment.task,
        createdAt: comment.createdAt,
        likeCount: comment.likeCount
      })),
      timeframe
    };
  }


  async pinComment(commentId, userId) {
    const comment = await Comment.findById(commentId)
      .populate('task')
      .populate({
        path: 'task',
        populate: { path: 'project' }
      });

    if (!comment || comment.isDeleted) {
      throw createNotFoundError('Comment not found');
    }

    // Check permissions
    const isProjectOwner = comment.task.project.owner.toString() === userId.toString();
    const userRole = await this.getUserRole(userId);

    if (!isProjectOwner && userRole !== 'admin') {
      throw createForbiddenError('Only project owners or admins can pin comments');
    }

    // Toggle pin status
    comment.isPinned = !comment.isPinned;
    comment.pinnedAt = comment.isPinned ? new Date() : null;
    comment.pinnedBy = comment.isPinned ? userId : null;

    await comment.save();
    await comment.populate('author', 'username firstName lastName avatar');

    return comment;
  }


  async getCommentThread(commentId, userId) {
    const comment = await Comment.findById(commentId)
      .populate('task')
      .populate({
        path: 'task',
        populate: { path: 'project' }
      });

    if (!comment || comment.isDeleted) {
      throw createNotFoundError('Comment not found');
    }

    if (!comment.task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this comment');
    }

    // Find root comment
    let rootComment = comment;
    if (comment.parentComment) {
      rootComment = await Comment.findById(comment.parentComment)
        .populate('author', 'username firstName lastName avatar')
        .populate('mentions', 'username firstName lastName');
    } else {
      await rootComment.populate([
        { path: 'author', select: 'username firstName lastName avatar' },
        { path: 'mentions', select: 'username firstName lastName' }
      ]);
    }

    // Get all replies
    const replies = await Comment.find({
      parentComment: rootComment._id,
      isDeleted: false
    })
      .populate('author', 'username firstName lastName avatar')
      .populate('mentions', 'username firstName lastName')
      .sort({ createdAt: 1 });

    return {
      rootComment,
      replies,
      totalReplies: replies.length
    };
  }


  async sendCommentNotifications(comment, task, authorId) {
    try {
      // Notify task assignee
      if (task.assignedTo && task.assignedTo.toString() !== authorId.toString()) {
        await NotificationService.notifyTaskComment(comment, task, authorId);
      }

      // Notify task creator
      if (task.createdBy &&
          task.createdBy.toString() !== authorId.toString() &&
          task.createdBy.toString() !== task.assignedTo?.toString()) {
        await NotificationService.notifyTaskComment(comment, task, authorId);
      }

      // Notify mentions
      if (comment.mentions.length > 0) {
        await this.sendMentionNotifications(comment, task, authorId);
      }

      // Notify parent comment author (for replies)
      if (comment.parentComment) {
        const parentComment = await Comment.findById(comment.parentComment);
        if (parentComment && parentComment.author.toString() !== authorId.toString()) {
          await NotificationService.notifyCommentReply(comment, parentComment, task, authorId);
        }
      }
    } catch (error) {
      console.error('Error sending comment notifications:', error);
    }
  }


  async sendMentionNotifications(comment, task, authorId) {
    try {
      for (const mentionId of comment.mentions) {
        if (mentionId.toString() !== authorId.toString()) {
          await NotificationService.notifyMention(comment, task, mentionId, authorId);
        }
      }
    } catch (error) {
      console.error('Error sending mention notifications:', error);
    }
  }


  async getUserRole(userId) {
    const user = await User.findById(userId).select('role');
    return user?.role || 'user';
  }
}

export default new CommentService();
