import Category from '../models/Category.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import {
  createNotFoundError,
  createBadRequestError,
  createForbiddenError
} from '../utils/apiError.js';
import NotificationService from './NotificationService.js';

class CategoryService {

  async createCategory(categoryData, creatorId) {
    const {
      name,
      description,
      project: projectId,
      color = '#3498db',
      icon = 'folder',
      order = 0
    } = categoryData;

    // Comprehensive validation
    if (!name || name.trim().length === 0) {
      throw createBadRequestError('Category name is required');
    }

    if (!projectId) {
      throw createBadRequestError('Project ID is required');
    }

    if (name.trim().length > 50) {
      throw createBadRequestError('Category name cannot exceed 50 characters');
    }

    if (description && description.length > 200) {
      throw createBadRequestError('Category description cannot exceed 200 characters');
    }

    // Verify project access
    const project = await Project.findById(projectId);
    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(creatorId)) {
      throw createForbiddenError('Access denied to this project');
    }

    // Check for duplicate category name within project
    const existingCategory = await Category.findOne({
      project: projectId,
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
      isActive: true
    });

    if (existingCategory) {
      throw createBadRequestError('Category name already exists in this project');
    }

    // Validate color format (hex colors)
    const colorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    if (color && !colorRegex.test(color)) {
      throw createBadRequestError('Invalid color format. Use hex format (#RRGGBB or #RGB)');
    }

    // Validate icon (predefined set with custom support)
    const validIcons = [
      'folder', 'tag', 'star', 'flag', 'bookmark', 'heart', 'lightning',
      'fire', 'leaf', 'diamond', 'circle', 'square', 'triangle',
      'bug', 'feature', 'improvement', 'task', 'story', 'epic'
    ];

    if (icon && !validIcons.includes(icon)) {
      console.warn(`Icon '${icon}' not in predefined list, but allowing custom icon`);
    }

    // Set order as last if not specified
    if (order === 0) {
      const lastCategory = await Category.findOne({
        project: projectId,
        isActive: true
      }).sort({ order: -1 });

      categoryData.order = lastCategory ? lastCategory.order + 1 : 1;
    }

    // Create category
    const category = new Category({
      name: name.trim(),
      description: description?.trim() || '',
      project: projectId,
      createdBy: creatorId,
      color,
      icon,
      order: categoryData.order,
      isActive: true
    });

    await category.save();

    await category.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' }
    ]);

    // Send notification to project members
    await NotificationService.notifyCategoryCreated(category, creatorId);

    return category;
  }


  async getCategoryById(categoryId, userId) {
    const category = await Category.findOne({
      _id: categoryId,
      isActive: true
    })
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('project');

    if (!category) {
      throw createNotFoundError('Category not found');
    }

    // Check access through project membership
    if (!category.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this category');
    }

    // Get comprehensive task statistics
    const taskCount = await Task.countDocuments({
      category: categoryId,
      project: category.project._id
    });

    const tasksByStatus = await Task.aggregate([
      { $match: { category: category._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const statusCounts = { todo: 0, in_progress: 0, completed: 0, cancelled: 0 };
    tasksByStatus.forEach(item => {
      if (statusCounts.hasOwnProperty(item._id)) {
        statusCounts[item._id] = item.count;
      }
    });

    return {
      ...category.toObject(),
      taskCount,
      tasksByStatus: statusCounts
    };
  }


  async updateCategory(categoryId, updateData, userId) {
    const category = await Category.findOne({
      _id: categoryId,
      isActive: true
    }).populate('project');

    if (!category) {
      throw createNotFoundError('Category not found');
    }

    if (!category.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this category');
    }

    // Validate updates
    const { name, description, color, icon, order } = updateData;

    if (name && name.trim().length === 0) {
      throw createBadRequestError('Category name cannot be empty');
    }

    if (name && name.trim().length > 50) {
      throw createBadRequestError('Category name cannot exceed 50 characters');
    }

    if (description && description.length > 200) {
      throw createBadRequestError('Category description cannot exceed 200 characters');
    }

    // Check for duplicate name if name is being updated
    if (name && name.trim().toLowerCase() !== category.name.toLowerCase()) {
      const existingCategory = await Category.findOne({
        project: category.project._id,
        name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
        isActive: true,
        _id: { $ne: categoryId }
      });

      if (existingCategory) {
        throw createBadRequestError('Category name already exists in this project');
      }
    }

    // Validate color format
    if (color) {
      const colorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
      if (!colorRegex.test(color)) {
        throw createBadRequestError('Invalid color format. Use hex format (#RRGGBB or #RGB)');
      }
    }

    // Update category fields
    if (name) category.name = name.trim();
    if (description !== undefined) category.description = description.trim();
    if (color) category.color = color;
    if (icon) category.icon = icon;
    if (order !== undefined) category.order = order;

    category.updatedAt = new Date();

    await category.save();

    await category.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' }
    ]);

    await NotificationService.notifyCategoryUpdated(category, userId);

    return category;
  }


  async deleteCategory(categoryId, userId, options = {}) {
    const { reassignTasksTo = null, forceDelete = false } = options;

    const category = await Category.findOne({
      _id: categoryId,
      isActive: true
    }).populate('project');

    if (!category) {
      throw createNotFoundError('Category not found');
    }

    // Check permissions - project owner or admin can delete
    const userRole = category.project.getUserRole(userId);
    if (!['owner', 'admin'].includes(userRole)) {
      throw createForbiddenError('Insufficient permissions to delete category');
    }

    // Handle tasks in category
    const tasksInCategory = await Task.countDocuments({
      category: categoryId
    });

    if (tasksInCategory > 0 && !forceDelete) {
      if (reassignTasksTo) {
        // Verify target category exists and is in same project
        const targetCategory = await Category.findOne({
          _id: reassignTasksTo,
          project: category.project._id,
          isActive: true
        });

        if (!targetCategory) {
          throw createBadRequestError('Target category not found or not in same project');
        }

        // Reassign tasks to target category
        await Task.updateMany(
          { category: categoryId },
          { category: reassignTasksTo }
        );

        console.log(`Reassigned ${tasksInCategory} tasks from category ${categoryId} to ${reassignTasksTo}`);
      } else {
        // Remove category assignment from tasks
        await Task.updateMany(
          { category: categoryId },
          { $unset: { category: 1 } }
        );

        console.log(`Removed category assignment from ${tasksInCategory} tasks`);
      }
    }

    // Soft delete the category
    category.isActive = false;
    category.deletedAt = new Date();
    category.deletedBy = userId;
    await category.save();

    await NotificationService.notifyCategoryDeleted(category, userId);

    return true;
  }


  async getCategoriesByProject(projectId, userId, options = {}) {
    const {
      includeTaskCounts = true,
      sortBy = 'order',
      sortOrder = 'asc',
      includeEmpty = true
    } = options;

    // Verify project access
    const project = await Project.findById(projectId);
    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(userId)) {
      throw createForbiddenError('Access denied to this project');
    }

    // Get categories with sorting
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const categories = await Category.find({
      project: projectId,
      isActive: true
    })
      .populate('createdBy', 'username firstName lastName avatar')
      .sort(sort);

    if (!includeTaskCounts) {
      return categories;
    }

    // Add comprehensive task counts
    const categoriesWithCounts = await Promise.all(
      categories.map(async (category) => {
        const [totalTasks, tasksByStatus] = await Promise.all([
          Task.countDocuments({ category: category._id }),
          Task.aggregate([
            { $match: { category: category._id } },
            { $group: { _id: '$status', count: { $sum: 1 } } }
          ])
        ]);

        const statusCounts = { todo: 0, in_progress: 0, completed: 0, cancelled: 0 };
        tasksByStatus.forEach(item => {
          if (statusCounts.hasOwnProperty(item._id)) {
            statusCounts[item._id] = item.count;
          }
        });

        return {
          ...category.toObject(),
          taskCount: totalTasks,
          tasksByStatus: statusCounts
        };
      })
    );

    // Filter empty categories if requested
    if (!includeEmpty) {
      return categoriesWithCounts.filter(category => category.taskCount > 0);
    }

    return categoriesWithCounts;
  }


  async reorderCategories(projectId, categoryIds, userId) {
    // Verify project access
    const project = await Project.findById(projectId);
    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(userId)) {
      throw createForbiddenError('Access denied to this project');
    }

    if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
      throw createBadRequestError('Category IDs array is required');
    }

    // Verify all categories belong to the project
    const categories = await Category.find({
      _id: { $in: categoryIds },
      project: projectId,
      isActive: true
    });

    if (categories.length !== categoryIds.length) {
      throw createBadRequestError('Some categories not found or not in this project');
    }

    // Update order for each category
    const updatePromises = categoryIds.map((categoryId, index) =>
      Category.findByIdAndUpdate(
        categoryId,
        { order: index + 1, updatedAt: new Date() },
        { new: true }
      ).populate('createdBy', 'username firstName lastName avatar')
    );

    const updatedCategories = await Promise.all(updatePromises);

    console.log(`Categories reordered in project ${projectId} by user ${userId}`);

    return updatedCategories.sort((a, b) => a.order - b.order);
  }


  async getCategoryStats(categoryId, userId, options = {}) {
    const { timeframe = 'all' } = options;

    const category = await Category.findOne({
      _id: categoryId,
      isActive: true
    }).populate('project');

    if (!category) {
      throw createNotFoundError('Category not found');
    }

    if (!category.project.isMember(userId)) {
      throw createForbiddenError('Access denied to this category');
    }

    // Build date filter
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

    const baseFilter = {
      category: categoryId,
      ...dateFilter
    };

    // Get comprehensive statistics
    const [
      totalTasks,
      completedTasks,
      overdueTasks,
      tasksByStatus,
      tasksByPriority,
      tasksByAssignee,
      avgCompletionTime
    ] = await Promise.all([
      Task.countDocuments(baseFilter),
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
      ]),
      Task.aggregate([
        { $match: { ...baseFilter, assignedTo: { $ne: null } } },
        {
          $lookup: {
            from: 'users',
            localField: 'assignedTo',
            foreignField: '_id',
            as: 'assignee'
          }
        },
        {
          $group: {
            _id: '$assignedTo',
            count: { $sum: 1 },
            assigneeName: { $first: { $arrayElemAt: ['$assignee.fullName', 0] } }
          }
        }
      ]),
      Task.aggregate([
        {
          $match: {
            category: category._id,
            status: 'completed',
            completedAt: { $exists: true },
            createdAt: { $exists: true }
          }
        },
        {
          $project: {
            completionTime: {
              $subtract: ['$completedAt', '$createdAt']
            }
          }
        },
        {
          $group: {
            _id: null,
            avgTime: { $avg: '$completionTime' }
          }
        }
      ])
    ]);

    // Process aggregated results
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

    const avgCompletionDays = avgCompletionTime[0]?.avgTime
      ? Math.round(avgCompletionTime[0].avgTime / (1000 * 60 * 60 * 24))
      : 0;

    return {
      category: {
        id: category._id,
        name: category.name,
        description: category.description,
        color: category.color,
        icon: category.icon
      },
      overview: {
        totalTasks,
        completedTasks,
        pendingTasks: totalTasks - completedTasks,
        overdueTasks,
        completionRate,
        avgCompletionDays
      },
      breakdown: {
        status: statusStats,
        priority: priorityStats,
        assignees: tasksByAssignee
      },
      timeframe
    };
  }


  async searchCategories(query, userId, options = {}) {
    const { projectId, limit = 20 } = options;

    if (!query || query.trim().length < 2) {
      throw createBadRequestError('Search query must be at least 2 characters long');
    }

    // Get user's accessible projects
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

    const accessibleProjects = await Project.find(projectFilter).select('_id');
    const projectIds = accessibleProjects.map(p => p._id);

    // Search categories
    const searchFilter = {
      project: { $in: projectIds },
      isActive: true,
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } }
      ]
    };

    const categories = await Category.find(searchFilter)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('project', 'name')
      .limit(limit)
      .sort({ updatedAt: -1 });

    // Add task counts to results
    const categoriesWithCounts = await Promise.all(
      categories.map(async (category) => {
        const taskCount = await Task.countDocuments({
          category: category._id
        });

        return {
          ...category.toObject(),
          taskCount
        };
      })
    );

    return categoriesWithCounts;
  }


  async getPopularCategories(userId, options = {}) {
    const { limit = 10, timeframe = 'month' } = options;

    // Build date filter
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

    // Get user's accessible projects
    const accessibleProjects = await Project.find({
      $or: [
        { owner: userId },
        { 'members.user': userId }
      ]
    }).select('_id');

    const projectIds = accessibleProjects.map(p => p._id);

    // Get categories with task counts and completion rates
    const popularCategories = await Task.aggregate([
      {
        $match: {
          category: { $exists: true, $ne: null },
          project: { $in: projectIds },
          ...dateFilter
        }
      },
      {
        $group: {
          _id: '$category',
          taskCount: { $sum: 1 },
          completedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          }
        }
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryInfo'
        }
      },
      {
        $unwind: '$categoryInfo'
      },
      {
        $match: {
          'categoryInfo.isActive': true
        }
      },
      {
        $lookup: {
          from: 'projects',
          localField: 'categoryInfo.project',
          foreignField: '_id',
          as: 'projectInfo'
        }
      },
      {
        $project: {
          category: '$categoryInfo',
          project: { $arrayElemAt: ['$projectInfo', 0] },
          taskCount: 1,
          completedCount: 1,
          completionRate: {
            $cond: [
              { $gt: ['$taskCount', 0] },
              { $multiply: [{ $divide: ['$completedCount', '$taskCount'] }, 100] },
              0
            ]
          }
        }
      },
      { $sort: { taskCount: -1 } },
      { $limit: limit }
    ]);

    return popularCategories;
  }


  async duplicateCategory(categoryId, targetProjectId, userId, options = {}) {
    const { newName = null } = options;

    // Get source category
    const sourceCategory = await Category.findOne({
      _id: categoryId,
      isActive: true
    }).populate('project');

    if (!sourceCategory) {
      throw createNotFoundError('Source category not found');
    }

    if (!sourceCategory.project.isMember(userId)) {
      throw createForbiddenError('Access denied to source category');
    }

    // Verify target project
    const targetProject = await Project.findById(targetProjectId);
    if (!targetProject) {
      throw createNotFoundError('Target project not found');
    }

    if (!targetProject.isMember(userId)) {
      throw createForbiddenError('Access denied to target project');
    }

    // Generate new name with conflict resolution
    let duplicateName = newName || `${sourceCategory.name} (Copy)`;

    let counter = 1;
    while (await Category.findOne({
      project: targetProjectId,
      name: { $regex: new RegExp(`^${duplicateName}$`, 'i') },
      isActive: true
    })) {
      duplicateName = newName
        ? `${newName} (${counter})`
        : `${sourceCategory.name} (Copy ${counter})`;
      counter++;
    }

    // Create duplicate category
    const duplicateCategory = new Category({
      name: duplicateName,
      description: sourceCategory.description,
      project: targetProjectId,
      createdBy: userId,
      color: sourceCategory.color,
      icon: sourceCategory.icon,
      order: 0, // Will be set automatically
      isActive: true
    });

    await duplicateCategory.save();

    await duplicateCategory.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' }
    ]);

    console.log(`Category duplicated: ${categoryId} -> ${duplicateCategory._id}`);

    return duplicateCategory;
  }


  async archiveCategory(categoryId, userId) {
    const category = await Category.findOne({
      _id: categoryId,
      isActive: true
    }).populate('project');

    if (!category) {
      throw createNotFoundError('Category not found');
    }

    const userRole = category.project.getUserRole(userId);
    if (!['owner', 'admin'].includes(userRole)) {
      throw createForbiddenError('Insufficient permissions to archive category');
    }

    category.isActive = false;
    category.archivedAt = new Date();
    category.archivedBy = userId;
    await category.save();

    await category.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' }
    ]);

    return category;
  }


  async restoreCategory(categoryId, userId) {
    const category = await Category.findOne({
      _id: categoryId,
      isActive: false
    }).populate('project');

    if (!category) {
      throw createNotFoundError('Archived category not found');
    }

    const userRole = category.project.getUserRole(userId);
    if (!['owner', 'admin'].includes(userRole)) {
      throw createForbiddenError('Insufficient permissions to restore category');
    }

    // Check for name conflicts
    const existingCategory = await Category.findOne({
      project: category.project._id,
      name: { $regex: new RegExp(`^${category.name}$`, 'i') },
      isActive: true,
      _id: { $ne: categoryId }
    });

    if (existingCategory) {
      throw createBadRequestError('A category with this name already exists in the project');
    }

    category.isActive = true;
    category.archivedAt = null;
    category.archivedBy = null;
    await category.save();

    await category.populate([
      { path: 'createdBy', select: 'username firstName lastName avatar' },
      { path: 'project', select: 'name' }
    ]);

    return category;
  }
}

export default new CategoryService();
