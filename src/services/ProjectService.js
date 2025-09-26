import Project from '../models/Project.js';
import Task from '../models/Task.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import {
  createNotFoundError,
  createBadRequestError,
  createForbiddenError
} from '../utils/apiError.js';
import NotificationService from './NotificationService.js';

class ProjectService {

  async createProject(projectData, ownerId) {
    const {
      name,
      description,
      startDate,
      endDate,
      priority = 'medium',
      color = '#3498db',
      isPublic = false,
      tags = []
    } = projectData;

    // Validate required fields
    if (!name || name.trim().length === 0) {
      throw createBadRequestError('Project name is required');
    }

    // Validate dates
    if (endDate && startDate && new Date(endDate) <= new Date(startDate)) {
      throw createBadRequestError('End date must be after start date');
    }

    // Validate color format
    const colorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    if (color && !colorRegex.test(color)) {
      throw createBadRequestError('Invalid color format. Use hex format (#RRGGBB or #RGB)');
    }

    // Create project
    const project = new Project({
      name: name.trim(),
      description: description?.trim() || '',
      owner: ownerId,
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : null,
      priority,
      color,
      isPublic,
      tags: tags.map(tag => tag.trim()).filter(tag => tag.length > 0)
    });

    await project.save();
    await project.populate('owner', 'username firstName lastName avatar');

    return project;
  }


  async getUserProjects(userId, options = {}) {
    const {
      page = 1,
      limit = 20,
      status = '',
      priority = '',
      search = '',
      sortBy = 'updatedAt',
      sortOrder = 'desc',
      owned = false,
      member = false
    } = options;

    const skip = (page - 1) * limit;

    // Build filter for projects user has access to
    let projectFilter = [];

    if (owned && !member) {
      projectFilter.push({ owner: userId });
    } else if (member && !owned) {
      projectFilter.push({
        'members.user': userId,
        owner: { $ne: userId }
      });
    } else {
      projectFilter = [
        { owner: userId },
        { 'members.user': userId }
      ];
    }

    const filter = { $or: projectFilter };

    // Add additional filters
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    if (search) {
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { tags: { $in: [new RegExp(search, 'i')] } }
        ]
      });
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const projects = await Project.find(filter)
      .populate('owner', 'username firstName lastName avatar')
      .populate('members.user', 'username firstName lastName avatar')
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const totalProjects = await Project.countDocuments(filter);

    return {
      projects,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalProjects / limit),
        totalItems: totalProjects,
        hasNextPage: page < Math.ceil(totalProjects / limit),
        hasPrevPage: page > 1
      }
    };
  }


  async getProjectById(projectId, userId) {
    const project = await Project.findById(projectId)
      .populate('owner', 'username firstName lastName avatar')
      .populate('members.user', 'username firstName lastName avatar');

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(userId) && !project.isPublic) {
      throw createForbiddenError('Access denied to this project');
    }

    return project;
  }


  async updateProject(projectId, updateData, userId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    const userRole = project.getUserRole(userId);
    if (!['owner', 'admin'].includes(userRole)) {
      throw createForbiddenError('Insufficient permissions to update project');
    }

    // Validate updates
    const { startDate, endDate, color, name } = updateData;

    if (name && name.trim().length === 0) {
      throw createBadRequestError('Project name cannot be empty');
    }

    if (endDate && startDate && new Date(endDate) <= new Date(startDate)) {
      throw createBadRequestError('End date must be after start date');
    }

    if (color) {
      const colorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
      if (!colorRegex.test(color)) {
        throw createBadRequestError('Invalid color format');
      }
    }

    // Process tags
    if (updateData.tags) {
      updateData.tags = updateData.tags
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);
    }

    Object.assign(project, updateData);
    await project.save();

    await project.populate([
      { path: 'owner', select: 'username firstName lastName avatar' },
      { path: 'members.user', select: 'username firstName lastName avatar' }
    ]);

    await NotificationService.notifyProjectUpdate(project, userId);

    return project;
  }


  async deleteProject(projectId, userId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (project.owner.toString() !== userId.toString()) {
      throw createForbiddenError('Only project owner can delete the project');
    }

    const projectData = {
      name: project.name,
      members: project.members
    };

    // Delete related data
    await Promise.all([
      Task.deleteMany({ project: projectId }),
      Category.deleteMany({ project: projectId })
    ]);

    await Project.findByIdAndDelete(projectId);
    await NotificationService.notifyProjectDeleted(projectData, userId);

    return true;
  }


  async addMember(projectId, newMemberId, role = 'member', currentUserId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    const userRole = project.getUserRole(currentUserId);
    if (!['owner', 'admin'].includes(userRole)) {
      throw createForbiddenError('Insufficient permissions to add members');
    }

    const newMember = await User.findById(newMemberId);
    if (!newMember || !newMember.isActive) {
      throw createNotFoundError('User not found or inactive');
    }

    if (project.isMember(newMemberId)) {
      throw createBadRequestError('User is already a member of this project');
    }

    const validRoles = ['admin', 'member', 'viewer'];
    if (!validRoles.includes(role)) {
      throw createBadRequestError('Invalid role specified');
    }

    await project.addMember(newMemberId, role);

    await project.populate([
      { path: 'owner', select: 'username firstName lastName avatar' },
      { path: 'members.user', select: 'username firstName lastName avatar' }
    ]);

    await NotificationService.notifyProjectInvite(project, newMember, currentUserId);

    return project;
  }


  async removeMember(projectId, memberId, currentUserId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    const userRole = project.getUserRole(currentUserId);
    if (!['owner', 'admin'].includes(userRole)) {
      throw createForbiddenError('Insufficient permissions to remove members');
    }

    if (project.owner.toString() === memberId.toString()) {
      throw createBadRequestError('Cannot remove project owner');
    }

    if (!project.isMember(memberId)) {
      throw createBadRequestError('User is not a member of this project');
    }

    const member = await User.findById(memberId);
    await project.removeMember(memberId);

    // Unassign tasks
    await Task.updateMany(
      { project: projectId, assignedTo: memberId },
      { assignedTo: null }
    );

    await project.populate([
      { path: 'owner', select: 'username firstName lastName avatar' },
      { path: 'members.user', select: 'username firstName lastName avatar' }
    ]);

    if (member) {
      await NotificationService.notifyProjectRemoval(project, member, currentUserId);
    }

    return project;
  }


  async getProjectStats(projectId, userId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(userId) && !project.isPublic) {
      throw createForbiddenError('Access denied to this project');
    }

    // Get all statistics in parallel
    const [
      totalTasks,
      todoTasks,
      inProgressTasks,
      completedTasks,
      cancelledTasks,
      overdueTasks,
      totalCategories,
      tasksByPriority,
      tasksByAssignee,
      recentActivity
    ] = await Promise.all([
      Task.countDocuments({ project: projectId }),
      Task.countDocuments({ project: projectId, status: 'todo' }),
      Task.countDocuments({ project: projectId, status: 'in_progress' }),
      Task.countDocuments({ project: projectId, status: 'completed' }),
      Task.countDocuments({ project: projectId, status: 'cancelled' }),
      Task.countDocuments({
        project: projectId,
        dueDate: { $lt: new Date() },
        status: { $nin: ['completed', 'cancelled'] }
      }),
      Category.countDocuments({ project: projectId, isActive: true }),
      Task.aggregate([
        { $match: { project: project._id } },
        { $group: { _id: '$priority', count: { $sum: 1 } } }
      ]),
      Task.aggregate([
        { $match: { project: project._id, assignedTo: { $ne: null } } },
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
      Task.find({ project: projectId })
        .populate('assignedTo', 'username firstName lastName')
        .populate('createdBy', 'username firstName lastName')
        .sort({ updatedAt: -1 })
        .limit(10)
        .select('title status updatedAt assignedTo createdBy')
    ]);

    const priorityStats = { low: 0, medium: 0, high: 0, urgent: 0 };
    tasksByPriority.forEach(item => {
      if (priorityStats.hasOwnProperty(item._id)) {
        priorityStats[item._id] = item.count;
      }
    });

    const progressPercentage = totalTasks > 0
      ? Math.round((completedTasks / totalTasks) * 100)
      : 0;

    let daysRemaining = null;
    if (project.endDate) {
      const today = new Date();
      const endDate = new Date(project.endDate);
      const timeDiff = endDate.getTime() - today.getTime();
      daysRemaining = Math.ceil(timeDiff / (1000 * 3600 * 24));
    }

    return {
      overview: {
        totalTasks,
        completedTasks,
        pendingTasks: todoTasks + inProgressTasks,
        overdueTasks,
        totalCategories,
        progressPercentage,
        memberCount: project.members.length
      },
      statusBreakdown: {
        todo: todoTasks,
        inProgress: inProgressTasks,
        completed: completedTasks,
        cancelled: cancelledTasks
      },
      priorityBreakdown: priorityStats,
      assigneeBreakdown: tasksByAssignee,
      timeline: {
        startDate: project.startDate,
        endDate: project.endDate,
        daysRemaining,
        isOverdue: project.isOverdue,
        durationDays: project.durationDays
      },
      recentActivity: recentActivity.map(task => ({
        id: task._id,
        title: task.title,
        status: task.status,
        updatedAt: task.updatedAt,
        assignedTo: task.assignedTo,
        createdBy: task.createdBy
      }))
    };
  }

  async searchProjects(query, userId, options = {}) {
    const { limit = 20, includePublic = true } = options;

    const searchFilter = {
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { tags: { $in: [new RegExp(query, 'i')] } }
      ]
    };

    const accessFilter = {
      $or: [
        { owner: userId },
        { 'members.user': userId }
      ]
    };

    if (includePublic) {
      accessFilter.$or.push({ isPublic: true });
    }

    const filter = { $and: [searchFilter, accessFilter] };

    const projects = await Project.find(filter)
      .populate('owner', 'username firstName lastName avatar')
      .select('name description status priority color isPublic owner createdAt tags')
      .limit(limit)
      .sort({ updatedAt: -1 });

    return projects;
  }


  async duplicateProject(projectId, userId, options = {}) {
    const {
      includeTasks = false,
      includeCategories = true,
      newName = null
    } = options;

    const originalProject = await Project.findById(projectId);

    if (!originalProject) {
      throw createNotFoundError('Project not found');
    }

    if (!originalProject.isMember(userId)) {
      throw createForbiddenError('Access denied to this project');
    }

    const newProjectData = {
      name: newName || `${originalProject.name} (Copy)`,
      description: originalProject.description,
      priority: originalProject.priority,
      color: originalProject.color,
      tags: [...originalProject.tags]
    };

    const newProject = await this.createProject(newProjectData, userId);

    // Duplicate categories
    if (includeCategories) {
      const categories = await Category.find({
        project: projectId,
        isActive: true
      });

      for (const category of categories) {
        const newCategory = new Category({
          name: category.name,
          description: category.description,
          project: newProject._id,
          createdBy: userId,
          color: category.color,
          icon: category.icon,
          order: category.order
        });
        await newCategory.save();
      }
    }

    // Duplicate tasks
    if (includeTasks) {
      const tasks = await Task.find({ project: projectId });

      for (const task of tasks) {
        const newTask = new Task({
          title: task.title,
          description: task.description,
          project: newProject._id,
          createdBy: userId,
          priority: task.priority,
          status: 'todo',
          estimatedHours: task.estimatedHours
        });
        await newTask.save();
      }
    }

    return newProject;
  }


  async archiveProject(projectId, userId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (project.owner.toString() !== userId.toString()) {
      throw createForbiddenError('Only project owner can archive the project');
    }

    project.status = 'archived';
    await project.save();

    return project;
  }


  async restoreProject(projectId, userId) {
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (project.owner.toString() !== userId.toString()) {
      throw createForbiddenError('Only project owner can restore the project');
    }

    project.status = 'active';
    await project.save();

    return project;
  }
}

export default new ProjectService();
