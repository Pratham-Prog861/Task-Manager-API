import User from '../models/User.js';
import {
  sendSuccessResponse,
  sendNoContentResponse
} from '../utils/apiResponse.js';
import {
  createNotFoundError,
  createBadRequestError
} from '../utils/apiError.js';


export const getAllUsers = async (req, res) => {
  const users = await User.find({ isActive: true })
    .select('-password')
    .sort({ createdAt: -1 });

  return sendSuccessResponse(res, { users }, 'Users retrieved successfully');
};


export const getUserById = async (req, res) => {
  const userId = req.params.id || req.user.id;

  const user = await User.findById(userId).select('-password');

  if (!user) {
    throw createNotFoundError('User not found');
  }

  return sendSuccessResponse(res, { user }, 'User retrieved successfully');
};


export const updateProfile = async (req, res) => {
  const userId = req.user.id;
  const updates = req.body;

  // Remove fields that shouldn't be updated directly
  delete updates.password;
  delete updates.email;
  delete updates.role;

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('-password');

  if (!user) {
    throw createNotFoundError('User not found');
  }

  return sendSuccessResponse(res, { user }, 'Profile updated successfully');
};


export const deleteAccount = async (req, res) => {
  const userId = req.user.id;

  const user = await User.findByIdAndUpdate(
    userId,
    { isActive: false },
    { new: true }
  );

  if (!user) {
    throw createNotFoundError('User not found');
  }

  return sendNoContentResponse(res, 'Account deleted successfully');
};


export const uploadAvatar = async (req, res) => {
  const userId = req.user.id;

  if (!req.file) {
    throw createBadRequestError('No file uploaded');
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { avatar: req.file.path },
    { new: true }
  ).select('-password');

  if (!user) {
    throw createNotFoundError('User not found');
  }

  return sendSuccessResponse(res, { user }, 'Avatar uploaded successfully');
};


export const deleteAvatar = async (req, res) => {
  const userId = req.user.id;

  const user = await User.findByIdAndUpdate(
    userId,
    { avatar: null },
    { new: true }
  ).select('-password');

  if (!user) {
    throw createNotFoundError('User not found');
  }

  return sendSuccessResponse(res, { user }, 'Avatar deleted successfully');
};


export const getUserStats = async (req, res) => {
  const stats = {
    totalProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0
  };

  return sendSuccessResponse(res, { stats }, 'User statistics retrieved successfully');
};
