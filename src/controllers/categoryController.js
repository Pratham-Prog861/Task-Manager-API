import Category from '../models/Category.js';
import Project from '../models/Project.js';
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


export const createCategory = async (req, res) => {
  const userId = req.user.id;
  const { name, description, projectId, color, icon } = req.body;

  if (!name || !projectId) {
    throw createBadRequestError('Name and project ID are required');
  }

  // Verify project exists and user has access
  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('You are not a member of this project');
  }

  // Check if category name already exists in this project
  const existingCategory = await Category.findOne({
    project: projectId,
    name: { $regex: new RegExp(`^${name}$`, 'i') },
    isActive: true
  });

  if (existingCategory) {
    throw createBadRequestError('Category with this name already exists in the project');
  }

  const category = new Category({
    name,
    description,
    project: projectId,
    createdBy: userId,
    color: color || '#6c757d',
    icon: icon || 'folder'
  });

  await category.save();
  await category.populate([
    { path: 'project', select: 'name' },
    { path: 'createdBy', select: 'username firstName lastName' }
  ]);

  return sendCreatedResponse(res, { category }, 'Category created successfully');
};


export const getAllCategories = async (req, res) => {
  const userId = req.user.id;
  const { projectId } = req.query;

  let filter = { isActive: true };

  if (projectId) {
    // Get categories for specific project
    const project = await Project.findById(projectId);

    if (!project) {
      throw createNotFoundError('Project not found');
    }

    if (!project.isMember(userId)) {
      throw createForbiddenError('Access denied to this project');
    }

    filter.project = projectId;
  } else {
    // Get categories from user's projects
    const userProjects = await Project.find({
      $or: [
        { owner: userId },
        { 'members.user': userId }
      ]
    }).select('_id');

    const projectIds = userProjects.map(p => p._id);
    filter.project = { $in: projectIds };
  }

  const categories = await Category.find(filter)
    .populate('project', 'name')
    .populate('createdBy', 'username firstName lastName')
    .sort({ order: 1, name: 1 });

  return sendSuccessResponse(res, { categories }, 'Categories retrieved successfully');
};


export const getCategoryById = async (req, res) => {
  const categoryId = req.params.id;
  const userId = req.user.id;

  const category = await Category.findById(categoryId)
    .populate('project', 'name owner members')
    .populate('createdBy', 'username firstName lastName avatar');

  if (!category || !category.isActive) {
    throw createNotFoundError('Category not found');
  }

  // Check access through project
  if (!category.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this category');
  }

  return sendSuccessResponse(res, { category }, 'Category retrieved successfully');
};


export const updateCategory = async (req, res) => {
  const categoryId = req.params.id;
  const userId = req.user.id;
  const updates = req.body;

  const category = await Category.findById(categoryId).populate('project');

  if (!category || !category.isActive) {
    throw createNotFoundError('Category not found');
  }

  // Check permissions
  if (!category.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this category');
  }

  // Check for duplicate names if updating name
  if (updates.name && updates.name !== category.name) {
    const existingCategory = await Category.findOne({
      _id: { $ne: categoryId },
      project: category.project._id,
      name: { $regex: new RegExp(`^${updates.name}$`, 'i') },
      isActive: true
    });

    if (existingCategory) {
      throw createBadRequestError('Category with this name already exists in the project');
    }
  }

  // Update category
  Object.assign(category, updates);
  await category.save();

  await category.populate([
    { path: 'project', select: 'name' },
    { path: 'createdBy', select: 'username firstName lastName' }
  ]);

  return sendSuccessResponse(res, { category }, 'Category updated successfully');
};


export const deleteCategory = async (req, res) => {
  const categoryId = req.params.id;
  const userId = req.user.id;
  const { moveTasksTo } = req.body;

  const category = await Category.findById(categoryId).populate('project');

  if (!category) {
    throw createNotFoundError('Category not found');
  }

  // Check permissions
  const userRole = category.project.getUserRole ? category.project.getUserRole(userId) : null;
  const isCreator = category.createdBy.toString() === userId.toString();
  const isAdmin = req.user.role === 'admin';

  if (!['owner', 'admin'].includes(userRole) && !isCreator && !isAdmin) {
    throw createForbiddenError('Insufficient permissions to delete category');
  }

  // Check if category has tasks
  const tasksCount = await Task.countDocuments({ category: categoryId });

  if (tasksCount > 0) {
    if (moveTasksTo) {
      // Verify target category
      const targetCategory = await Category.findById(moveTasksTo);

      if (!targetCategory || targetCategory.project.toString() !== category.project._id.toString()) {
        throw createBadRequestError('Invalid target category for moving tasks');
      }

      // Move all tasks to the target category
      await Task.updateMany(
        { category: categoryId },
        { category: moveTasksTo }
      );
    } else {
      throw createBadRequestError(
        `Cannot delete category with ${tasksCount} tasks. ` +
        'Please provide "moveTasksTo" field with target category ID or move/delete the tasks first.'
      );
    }
  }

  // Soft delete
  category.isActive = false;
  await category.save();

  return sendNoContentResponse(res, 'Category deleted successfully');
};


export const getCategoryTasks = async (req, res) => {
  const categoryId = req.params.id;
  const userId = req.user.id;

  const category = await Category.findById(categoryId).populate('project');

  if (!category || !category.isActive) {
    throw createNotFoundError('Category not found');
  }

  // Check access
  if (!category.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this category');
  }

  const tasks = await Task.find({ category: categoryId })
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('project', 'name')
    .sort({ createdAt: -1 });

  return sendSuccessResponse(res, { tasks }, 'Category tasks retrieved successfully');
};


export const getCategoryStats = async (req, res) => {
  const categoryId = req.params.id;
  const userId = req.user.id;

  const category = await Category.findById(categoryId).populate('project');

  if (!category || !category.isActive) {
    throw createNotFoundError('Category not found');
  }

  // Check access
  if (!category.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this category');
  }

  const totalTasks = await Task.countDocuments({ category: categoryId });
  const completedTasks = await Task.countDocuments({
    category: categoryId,
    status: 'completed'
  });
  const pendingTasks = await Task.countDocuments({
    category: categoryId,
    status: { $in: ['todo', 'in_progress'] }
  });

  const stats = {
    totalTasks,
    completedTasks,
    pendingTasks,
    completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  };

  return sendSuccessResponse(res, { stats }, 'Category statistics retrieved successfully');
};
