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


export const createProject = async (req, res) => {
  const userId = req.user.id;
  const projectData = {
    ...req.body,
    owner: userId
  };

  const project = new Project(projectData);
  await project.save();

  await project.populate('owner', 'username firstName lastName avatar');

  return sendCreatedResponse(res, { project }, 'Project created successfully');
};


export const getAllProjects = async (req, res) => {
  const userId = req.user.id;

  const projects = await Project.find({
    $or: [
      { owner: userId },
      { 'members.user': userId }
    ]
  })
    .populate('owner', 'username firstName lastName avatar')
    .populate('members.user', 'username firstName lastName avatar')
    .sort({ updatedAt: -1 });

  return sendSuccessResponse(res, { projects }, 'Projects retrieved successfully');
};


export const getProjectById = async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  const project = await Project.findById(projectId)
    .populate('owner', 'username firstName lastName avatar')
    .populate('members.user', 'username firstName lastName avatar');

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('Access denied to this project');
  }

  return sendSuccessResponse(res, { project }, 'Project retrieved successfully');
};


export const updateProject = async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;
  const updates = req.body;

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('Access denied to this project');
  }

  Object.assign(project, updates);
  await project.save();

  await project.populate('owner', 'username firstName lastName avatar');

  return sendSuccessResponse(res, { project }, 'Project updated successfully');
};


export const deleteProject = async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (project.owner.toString() !== userId.toString()) {
    throw createForbiddenError('Only project owner can delete the project');
  }

  await Task.deleteMany({ project: projectId });
  await Project.findByIdAndDelete(projectId);

  return sendNoContentResponse(res, 'Project deleted successfully');
};


export const getProjectTasks = async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('Access denied to this project');
  }

  const tasks = await Task.find({ project: projectId })
    .populate('assignedTo', 'username firstName lastName avatar')
    .populate('createdBy', 'username firstName lastName avatar')
    .populate('category', 'name color')
    .sort({ createdAt: -1 });

  return sendSuccessResponse(res, { tasks }, 'Project tasks retrieved successfully');
};


export const addProjectMember = async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;
  const { userId: newMemberId, role = 'member' } = req.body;

  if (!newMemberId) {
    throw createBadRequestError('User ID is required');
  }

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (project.owner.toString() !== userId.toString()) {
    throw createForbiddenError('Only project owner can add members');
  }

  await project.addMember(newMemberId, role);

  return sendSuccessResponse(res, { project }, 'Member added successfully');
};


export const removeProjectMember = async (req, res) => {
  const projectId = req.params.id;
  const memberId = req.params.memberId;
  const userId = req.user.id;

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (project.owner.toString() !== userId.toString()) {
    throw createForbiddenError('Only project owner can remove members');
  }

  await project.removeMember(memberId);

  return sendSuccessResponse(res, { project }, 'Member removed successfully');
};


export const getProjectStats = async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  const project = await Project.findById(projectId);

  if (!project) {
    throw createNotFoundError('Project not found');
  }

  if (!project.isMember(userId)) {
    throw createForbiddenError('Access denied to this project');
  }

  const totalTasks = await Task.countDocuments({ project: projectId });
  const completedTasks = await Task.countDocuments({
    project: projectId,
    status: 'completed'
  });

  const stats = {
    totalTasks,
    completedTasks,
    progressPercentage: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  };

  return sendSuccessResponse(res, { stats }, 'Project statistics retrieved successfully');
};
