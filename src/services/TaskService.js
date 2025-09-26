import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Category from '../models/Category.js';
import Comment from '../models/Comment.js';
import {
  createNotFoundError,
  createBadRequestError,
  createForbiddenError
} from '../utils/apiError.js';
import NotificationService from './NotificationService.js';
import FileService from './FileService.js';

class TaskService {

  async createTask(taskData, creatorId, files = []) {
    const {
      title,
      description,
      project: projectId,
      category,
      assignedTo,
      priority = 'medium',
      status = 'todo',
      dueDate,
      estimatedHours,
      tags = []
    } = taskData;

    // Comprehensive validation
    if (!title || title.trim().length === 0) {
      throw createBadRequestError('Task title is required');
    }

    if (!projectId) {
      throw createBadRequestError('Project ID is required');
    }

    // Verify project access
    const project = await Project.findById(projectId);
    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(creatorId)) {
      throw createForbiddenError('You are not a member of this project');
    }

    // Validate category and assignee
    if (category) {
      const categoryDoc = await Category.findById(category);
      if (!categoryDoc || categoryDoc.project.toString() !== projectId.toString()) {
        throw createBadRequestError('Invalid category for this project');
      }
    }

    if (assignedTo && !project.isMember(assignedTo)) {
      throw createBadRequestError('Cannot assign task to non-project member');
    }

    // Validate dates and hours
    if (dueDate && new Date(dueDate) <= new Date()) {
      throw createBadRequestError('Due date must be in the future');
    }

    if (estimatedHours && (estimatedHours < 0 || estimatedHours > 1000)) {
      throw createBadRequestError('Estimated hours must be between 0 and 1000');
    }

    // Process file attachments
    let attachments = [];
    if (files && files.length > 0) {
      try {
        attachments = await Promise.all(
          files.map(async (file) => {
            const uploadResult = await FileService.uploadFile(file, 'task-attachments');
            return {
              filename: uploadResult.filename,
              originalName: file.originalname,
              mimetype: file.mimetype,
              size: file.size,
              path: uploadResult.path,
              url: uploadResult.url,
              uploadedBy: creatorId,
              uploadedAt: new Date()
            };
          })
        );
      } catch (error) {
        throw createBadRequestError(`File upload failed: ${error.message}`);
      }
    }

    // Create task
    const task = new Task({
      title: title.trim(),
      description: description?.trim() || '',
      project: projectId,
      category: category || null,
      createdBy: creatorId,
      assignedTo: assignedTo || null,
      priority,
      status,
      dueDate: dueDate ? new Date(dueDate) : null,
      estimatedHours: estimatedHours || null,
      tags: tags.map(tag => tag.trim()).filter(tag => tag.length > 0),
      attachments
    });

    await task.save();

    // Populate related fields
    await task.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'assignedTo', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' },
      { path: 'category', select: 'name color' }
    ]);

    // Send notifications
    if (assignedTo && assignedTo !== creatorId) {
      await NotificationService.notifyTaskAssignment(task, creatorId);
    }

    await NotificationService.notifyTaskCreated(task, creatorId);

    return task;
  }


  async getTasks(userId, filters = {}) {
    const {
      page = 1,
      limit = 20,
      projectId,
      categoryId,
      status,
      priority,
      assignedTo,
      createdBy,
      dueDateFrom,
      dueDateTo,
      search,
      tags,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      includeCompleted = true
    } = filters;

    const skip = (page - 1) * limit;

    // Get user's accessible projects
    const userProjects = await Project.find({
      $or: [
        { owner: userId },
        { 'members.user': userId }
      ]
    }).select('_id');

    const projectIds = userProjects.map(p => p._id);
    const filter = { project: { $in: projectIds } };

    // Apply comprehensive filters
    if (projectId) {
      if (!projectIds.some(id => id.toString() === projectId.toString())) {
        throw createForbiddenError('Access denied to this project');
      }
      filter.project = projectId;
    }

    if (categoryId) filter.category = categoryId;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (assignedTo) filter.assignedTo = assignedTo;
    if (createdBy) filter.createdBy = createdBy;

    if (!includeCompleted) {
      filter.status = { $ne: 'completed' };
    }

    // Date range filtering
    if (dueDateFrom || dueDateTo) {
      filter.dueDate = {};
      if (dueDateFrom) filter.dueDate.$gte = new Date(dueDateFrom);
      if (dueDateTo) filter.dueDate.$lte = new Date(dueDateTo);
    }

    // Text search and tag filtering
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    if (tags && tags.length > 0) {
      filter.tags = { $in: tags };
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const tasks = await Task.find(filter)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('assignedTo', 'username firstName lastName avatar')
      .populate('project', 'name')
      .populate('category', 'name color')
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const totalTasks = await Task.countDocuments(filter);

    return {
      tasks,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalTasks / limit),
        totalItems: totalTasks,
        hasNextPage: page < Math.ceil(totalTasks / limit),
        hasPrevPage: page > 1
      }
    };
  }


  async getTaskById(taskId, userId) {
    const task = await Task.findById(taskId)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('assignedTo', 'username firstName lastName avatar')
      .populate('project')
      .populate('category', 'name color')
      .populate('attachments.uploadedBy', 'username firstName lastName');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this task');
    }

    return task;
  }


  async updateTask(taskId, updateData, userId) {
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this task');
    }

    // Track changes for notifications
    const originalAssignee = task.assignedTo?.toString();
    const originalStatus = task.status;
    const originalPriority = task.priority;

    // Validate updates
    const { title, category, assignedTo, dueDate, estimatedHours } = updateData;

    if (title && title.trim().length === 0) {
      throw createBadRequestError('Task title cannot be empty');
    }

    if (category) {
      const categoryDoc = await Category.findById(category);
      if (!categoryDoc || categoryDoc.project.toString() !== task.project._id.toString()) {
        throw createBadRequestError('Invalid category for this project');
      }
    }

    if (assignedTo && !task.project.isMember(assignedTo)) {
      throw createBadRequestError('Cannot assign task to non-project member');
    }

    if (dueDate && new Date(dueDate) <= new Date()) {
      throw createBadRequestError('Due date must be in the future');
    }

    if (estimatedHours && (estimatedHours < 0 || estimatedHours > 1000)) {
      throw createBadRequestError('Estimated hours must be between 0 and 1000');
    }

    // Process tags
    if (updateData.tags) {
      updateData.tags = updateData.tags
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);
    }

    // Update task
    Object.assign(task, updateData);
    await task.save();

    await task.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'assignedTo', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' },
      { path: 'category', select: 'name color' }
    ]);

    // Send notifications for significant changes
    if (updateData.assignedTo && originalAssignee !== updateData.assignedTo) {
      await NotificationService.notifyTaskAssignment(task, userId, originalAssignee);
    }

    if (updateData.status && originalStatus !== updateData.status) {
      await NotificationService.notifyTaskStatusChange(task, userId, originalStatus);
    }

    return task;
  }


  async deleteTask(taskId, userId) {
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    // Check permissions
    const isCreator = task.createdBy.toString() === userId.toString();
    const isAssignee = task.assignedTo?.toString() === userId.toString();
    const isProjectOwner = task.project.owner.toString() === userId.toString();

    if (!isCreator && !isAssignee && !isProjectOwner) {
      throw createForbiddenError('Insufficient permissions to delete this task');
    }

    // Clean up related data
    if (task.attachments.length > 0) {
      await Promise.all(
        task.attachments.map(attachment =>
          FileService.deleteFile(attachment.path)
        )
      );
    }

    await Comment.deleteMany({ task: taskId });
    await Task.findByIdAndDelete(taskId);
    await NotificationService.notifyTaskDeleted(task, userId);

    return true;
  }


  async assignTask(taskId, assigneeId, currentUserId) {
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(currentUserId)) {
      throw createForbiddenError('Access denied to this task');
    }

    if (!task.project.isMember(assigneeId)) {
      throw createBadRequestError('Cannot assign task to non-project member');
    }

    const previousAssignee = task.assignedTo;
    task.assignedTo = assigneeId;
    await task.save();

    await task.populate([
      { path: 'assignedTo', select: 'username firstName lastName avatar' },
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' },
      { path: 'category', select: 'name color' }
    ]);

    await NotificationService.notifyTaskAssignment(task, currentUserId, previousAssignee);

    return task;
  }


  async updateTaskStatus(taskId, status, userId) {
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this task');
    }

    const validStatuses = ['todo', 'in_progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      throw createBadRequestError('Invalid status value');
    }

    const originalStatus = task.status;
    task.status = status;

    if (status === 'completed') {
      task.completedAt = new Date();
      task.progress = 100;
    } else if (originalStatus === 'completed' && status !== 'completed') {
      task.completedAt = null;
    }

    await task.save();

    await task.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'assignedTo', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' },
      { path: 'category', select: 'name color' }
    ]);

    await NotificationService.notifyTaskStatusChange(task, userId, originalStatus);

    return task;
  }


  async getUserTasks(userId, filters = {}) {
    const {
      status,
      priority,
      limit = 50,
      type = 'all' // 'created', 'assigned', 'all'
    } = filters;

    let filter = {};

    if (type === 'created') {
      filter.createdBy = userId;
    } else if (type === 'assigned') {
      filter.assignedTo = userId;
    } else {
      filter.$or = [
        { createdBy: userId },
        { assignedTo: userId }
      ];
    }

    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const tasks = await Task.find(filter)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('assignedTo', 'username firstName lastName avatar')
      .populate('project', 'name')
      .populate('category', 'name color')
      .limit(limit)
      .sort({ updatedAt: -1 });

    return tasks;
  }


  async getOverdueTasks(userId, options = {}) {
    const { limit = 50, projectId } = options;

    let projectFilter = {
      $or: [
        { owner: userId },
        { 'members.user': userId }
      ]
    };

    if (projectId) {
      projectFilter = { _id: projectId };
    }

    const userProjects = await Project.find(projectFilter).select('_id');
    const projectIds = userProjects.map(p => p._id);

    const overdueTasks = await Task.find({
      project: { $in: projectIds },
      dueDate: { $lt: new Date() },
      status: { $nin: ['completed', 'cancelled'] }
    })
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('assignedTo', 'username firstName lastName avatar')
      .populate('project', 'name')
      .populate('category', 'name color')
      .limit(limit)
      .sort({ dueDate: 1 });

    return overdueTasks;
  }


  async searchTasks(query, userId, options = {}) {
    const { limit = 20, projectId } = options;

    if (!query || query.trim().length < 2) {
      throw createBadRequestError('Search query must be at least 2 characters long');
    }

    let projectFilter = {
      $or: [
        { owner: userId },
        { 'members.user': userId }
      ]
    };

    if (projectId) {
      const project = await Project.findById(projectId);
      if (!project || !project.isMember(userId)) {
        throw createForbiddenError('Access denied to this project');
      }
      projectFilter = { _id: projectId };
    }

    const userProjects = await Project.find(projectFilter).select('_id');
    const projectIds = userProjects.map(p => p._id);

    const searchFilter = {
      project: { $in: projectIds },
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { tags: { $in: [new RegExp(query, 'i')] } }
      ]
    };

    const tasks = await Task.find(searchFilter)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('assignedTo', 'username firstName lastName avatar')
      .populate('project', 'name')
      .populate('category', 'name color')
      .limit(limit)
      .sort({ updatedAt: -1 });

    return tasks;
  }


  async getTaskStats(userId, options = {}) {
    const { projectId, timeframe = 'all' } = options;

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

    let projectFilter = projectId
      ? { _id: projectId }
      : {
          $or: [
            { owner: userId },
            { 'members.user': userId }
          ]
        };

    const userProjects = await Project.find(projectFilter).select('_id');
    const projectIds = userProjects.map(p => p._id);

    const baseFilter = {
      project: { $in: projectIds },
      ...dateFilter
    };

    // Get comprehensive statistics
    const [
      totalTasks,
      createdTasks,
      assignedTasks,
      completedTasks,
      overdueTasks,
      tasksByStatus,
      tasksByPriority
    ] = await Promise.all([
      Task.countDocuments(baseFilter),
      Task.countDocuments({ ...baseFilter, createdBy: userId }),
      Task.countDocuments({ ...baseFilter, assignedTo: userId }),
      Task.countDocuments({ ...baseFilter, status: 'completed' }),
      Task.countDocuments({
        ...baseFilter,
        dueDate: { $lt: new Date() },
        status: { $nin: ['completed', 'cancelled'] }
      }),
      Task.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      Task.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$priority', count: { $sum: 1 } } }
      ])
    ]);

    // Process results
    const statusStats = { todo: 0, in_progress: 0, completed: 0, cancelled: 0 };
    tasksByStatus.forEach(item => {
      if (statusStats.hasOwnProperty(item._id)) {
        statusStats[item._id] = item.count;
      }
    });

    const priorityStats = { low: 0, medium: 0, high: 0, urgent: 0 };
    tasksByPriority.forEach(item => {
      if (priorityStats.hasOwnProperty(item._id)) {
        priorityStats[item._id] = item.count;
      }
    });

    const completionRate = totalTasks > 0
      ? Math.round((completedTasks / totalTasks) * 100)
      : 0;

    return {
      overview: {
        totalTasks,
        createdTasks,
        assignedTasks,
        completedTasks,
        overdueTasks,
        completionRate
      },
      statusBreakdown: statusStats,
      priorityBreakdown: priorityStats,
      timeframe
    };
  }


  async addTaskAttachment(taskId, file, userId) {
    const task = await Task.findById(taskId).populate('project');

    if (!task) {
      throw createNotFoundError('Task not found');
    }

    if (!task.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this task');
    }

    try {
      const uploadResult = await FileService.uploadFile(file, 'task-attachments');

      const attachment = {
        filename: uploadResult.filename,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        path: uploadResult.path,
        url: uploadResult.url,
        uploadedBy: userId,
        uploadedAt: new Date()
      };

      task.attachments.push(attachment);
      await task.save();

      await task.populate([
        { path: 'createdBy', select: 'username firstName lastName avatar' },
        { path: 'assignedTo', select: 'username firstName lastName avatar' },
        { path: 'project', select: 'name' },
        { path: 'category', select: 'name color' },
        { path: 'attachments.uploadedBy', select: 'username firstName lastName' }
      ]);

      return task;
    } catch (error) {
      throw createBadRequestError(`File upload failed: ${error.message}`);
    }
  }


  async bulkUpdateTasks(taskIds, updateData, userId) {
    if (!Array.isArray(taskIds) || taskIds.length === 0) {
      throw createBadRequestError('Task IDs array is required');
    }

    const tasks = await Task.find({
      _id: { $in: taskIds }
    }).populate('project');

    if (tasks.length !== taskIds.length) {
      throw createNotFoundError('Some tasks were not found');
    }

    // Verify permissions
    for (const task of tasks) {
      if (!task.project.isMember(userId)) {
        throw createForbiddenError(`Access denied to task: ${task.title}`);
      }
    }

    const allowedFields = ['status', 'priority', 'assignedTo', 'category', 'tags'];
    const filteredUpdates = {};

    Object.keys(updateData).forEach(key => {
      if (allowedFields.includes(key)) {
        filteredUpdates[key] = updateData[key];
      }
    });

    const result = await Task.updateMany(
      { _id: { $in: taskIds } },
      { $set: filteredUpdates }
    );

    // Send notifications for significant changes
    if (filteredUpdates.status || filteredUpdates.assignedTo) {
      for (const task of tasks) {
        if (filteredUpdates.status) {
          await NotificationService.notifyTaskStatusChange(task, userId, task.status);
        }
        if (filteredUpdates.assignedTo) {
          await NotificationService.notifyTaskAssignment(task, userId, task.assignedTo);
        }
      }
    }

    return {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      updatedTasks: taskIds
    };
  }
}

export default new TaskService();
