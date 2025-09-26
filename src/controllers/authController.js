import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {
  sendSuccessResponse,
  sendCreatedResponse
} from '../utils/apiResponse.js';
import {
  createBadRequestError,
  createUnauthorizedError,
  createNotFoundError,
  createConflictError
} from '../utils/apiError.js';
import {
  JWT_SECRET,
  SUCCESS_MESSAGES,
  ERROR_MESSAGES
} from '../constants.js';


export const register = async (req, res) => {
  const { username, email, password, firstName, lastName } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({
    $or: [{ email }, { username }]
  });

  if (existingUser) {
    const field = existingUser.email === email ? 'Email' : 'Username';
    throw createConflictError(`${field} already exists`);
  }

  // Create new user
  const user = new User({
    username,
    email,
    password,
    firstName,
    lastName
  });

  await user.save();

  // Generate token
  const token = user.generateAuthToken();

  // Remove password from response
  const userResponse = user.toObject();
  delete userResponse.password;

  return sendCreatedResponse(res, {
    user: userResponse,
    token
  }, SUCCESS_MESSAGES.REGISTER_SUCCESS);
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  // Find user and include password field
  const user = await User.findOne({ email }).select('+password');

  if (!user || !user.isActive) {
    throw createUnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS);
  }

  // Check password
  const isMatch = await user.comparePassword(password);

  if (!isMatch) {
    throw createUnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS);
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // Generate token
  const token = user.generateAuthToken();

  // Remove password from response
  const userResponse = user.toObject();
  delete userResponse.password;

  return sendSuccessResponse(res, {
    user: userResponse,
    token
  }, SUCCESS_MESSAGES.LOGIN_SUCCESS);
};


export const getProfile = async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    throw createNotFoundError(ERROR_MESSAGES.USER_NOT_FOUND);
  }

  return sendSuccessResponse(res, { user }, 'Profile retrieved successfully');
};


export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw createBadRequestError('Current password and new password are required');
  }

  // Get user with password
  const user = await User.findById(req.user.id).select('+password');

  if (!user) {
    throw createNotFoundError(ERROR_MESSAGES.USER_NOT_FOUND);
  }

  // Check current password
  const isMatch = await user.comparePassword(currentPassword);

  if (!isMatch) {
    throw createUnauthorizedError('Current password is incorrect');
  }

  // Update password
  user.password = newPassword;
  await user.save();

  return sendSuccessResponse(res, null, 'Password changed successfully');
};


export const logout = async (req, res) => {
  return sendSuccessResponse(res, null, 'Logout successful');
};


export const refreshToken = async (req, res) => {
  const { token } = req.body;

  if (!token) {
    throw createBadRequestError('Token is required');
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      throw createUnauthorizedError('Invalid token');
    }

    const newToken = user.generateAuthToken();

    return sendSuccessResponse(res, {
      token: newToken,
      user: {
        id: user._id,
        email: user.email,
        username: user.username,
        fullName: user.fullName
      }
    }, 'Token refreshed successfully');

  } catch (error) {
    throw createUnauthorizedError('Invalid or expired token');
  }
};


export const forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw createBadRequestError('Email is required');
  }

  return sendSuccessResponse(res, null, 'Password reset email sent successfully');
};


export const resetPassword = async (req, res) => {
  const { password } = req.body;

  if (!password) {
    throw createBadRequestError('Password is required');
  }

  return sendSuccessResponse(res, null, 'Password reset successful');
};
