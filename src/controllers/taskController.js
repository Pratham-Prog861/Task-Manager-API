import Task from '../models/Task.js';
import Project from '../models/Project.js';
import {
  sendSuccessResponse,
  sendCreatedResponse,
  sendNoContentResponse
} from '../utils/apiResponse.js';
import {
  createNotFoundError,
  createForbiddenError
} from '../utils/apiError.js';


export const createTask = async (req, res) => {
  const userId = req.user.id;
  const taskData = {
    ...req.body,
    createdBy: userId
  };

  // Verify project exists and user has access
  const project = await Project.findById(taskData.project);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('You are not a member of this project');
  }

  const task = new Task(taskData);
  await task.save();

  await task.populate([
    { path: 'createdBy', select: 'username firstName lastName avatar' },
    { path: 'assignedTo', select: 'username firstName lastName avatar' },
    { path: 'project', select: 'name' },
    { path: 'category', select: 'name color' }
  ]);

  return sendCreatedResponse(res, { task }, 'Task created successfully');
};


export const getAllTasks = async (req, res) => {
  const userId = req.user.id;

  // Get user's accessible projects
  const userProjects = await Project.find({
    $or: [
      { owner: userId },
      { 'members.user': userId }
    ]
  }).select('_id');

  const projectIds = userProjects.map(p => p._id);

  const tasks = await Task.find({ project: { $in: projectIds } })
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('project', 'name')
    .populate('category', 'name color')
    .sort({ createdAt: -1 });

  return sendSuccessResponse(res, { tasks }, 'Tasks retrieved successfully');
};


export const getTaskById = async (req, res) => {
  const taskId = req.params.id;
  const userId = req.user.id;

  const task = await Task.findById(taskId)
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('project')
    .populate('category', 'name color');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this task');
  }

  return sendSuccessResponse(res, { task }, 'Task retrieved successfully');
};


export const updateTask = async (req, res) => {
  const taskId = req.params.id;
  const userId = req.user.id;
  const updates = req.body;

  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this task');
  }

  Object.assign(task, updates);
  await task.save();

  await task.populate([
    { path: 'createdBy', select: 'username firstName lastName avatar' },
    { path: 'assignedTo', select: 'username firstName lastName avatar' },
    { path: 'project', select: 'name' },
    { path: 'category', select: 'name color' }
  ]);

  return sendSuccessResponse(res, { task }, 'Task updated successfully');
};


export const deleteTask = async (req, res) => {
  const taskId = req.params.id;
  const userId = req.user.id;

  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  const isCreator = task.createdBy.toString() === userId.toString();
  const isProjectOwner = task.project.owner.toString() === userId.toString();

  if (!isCreator && !isProjectOwner) {
    throw createForbiddenError('Insufficient permissions to delete this task');
  }

  await Task.findByIdAndDelete(taskId);

  return sendNoContentResponse(res, 'Task deleted successfully');
};


export const getMyTasks = async (req, res) => {
  const userId = req.user.id;

  const tasks = await Task.find({
    $or: [
      { createdBy: userId },
      { assignedTo: userId }
    ]
  })
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('project', 'name')
    .populate('category', 'name color')
    .sort({ updatedAt: -1 });

  return sendSuccessResponse(res, { tasks }, 'User tasks retrieved successfully');
};


export const assignTask = async (req, res) => {
  const taskId = req.params.id;
  const assigneeId = req.params.userId;
  const currentUserId = req.user.id;

  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(currentUserId)) {
    throw createForbiddenError('Access denied to this task');
  }

  task.assignedTo = assigneeId;
  await task.save();

  await task.populate('assignedTo', 'username firstName lastName avatar');

  return sendSuccessResponse(res, { task }, 'Task assigned successfully');
};


export const unassignTask = async (req, res) => {
  const taskId = req.params.id;
  const userId = req.user.id;

  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this task');
  }

  task.assignedTo = null;
  await task.save();

  return sendSuccessResponse(res, { task }, 'Task unassigned successfully');
};


export const updateTaskStatus = async (req, res) => {
  const taskId = req.params.id;
  const userId = req.user.id;
  const { status } = req.body;

  const task = await Task.findById(taskId).populate('project');

  if (!task) {
    throw createNotFoundError('Task not found');
  }

  if (!task.project.isMember(userId)) {
    throw createForbiddenError('Access denied to this task');
  }

  task.status = status;
  await task.save();

  return sendSuccessResponse(res, { task }, 'Task status updated successfully');
};


export const searchTasks = async (req, res) => {
  const userId = req.user.id;
  const { q: query } = req.query;

  const userProjects = await Project.find({
    $or: [
      { owner: userId },
      { 'members.user': userId }
    ]
  }).select('_id');

  const projectIds = userProjects.map(p => p._id);

  const tasks = await Task.find({
    project: { $in: projectIds },
    $or: [
      { title: { $regex: query, $options: 'i' } },
      { description: { $regex: query, $options: 'i' } }
    ]
  })
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('project', 'name')
    .limit(20);

  return sendSuccessResponse(res, { tasks }, 'Search results retrieved successfully');
};


export const getTasksByProject = async (req, res) => {
  const projectId = req.params.projectId;
  const userId = req.user.id;

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('Access denied to this project');
  }

  const tasks = await Task.find({ project: projectId })
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('category', 'name color')
    .sort({ createdAt: -1 });

  return sendSuccessResponse(res, { tasks }, 'Project tasks retrieved successfully');
};


export const getTasksByCategory = async (req, res) => {
  const categoryId = req.params.categoryId;

  const tasks = await Task.find({ category: categoryId })
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('project', 'name')
    .populate('category', 'name color')
    .sort({ createdAt: -1 });

  return sendSuccessResponse(res, { tasks }, 'Category tasks retrieved successfully');
};


export const getTaskComments = async (req, res) => {
  const taskId = req.params.id;

  // In a real application, you'd get comments from Comment model
  const comments = [];

  return sendSuccessResponse(res, { comments }, 'Task comments retrieved successfully');
};
