import jwt from 'jsonwebtoken';
import { JWT_SECRET, ERROR_MESSAGES } from '../constants.js';
import { createUnauthorizedError } from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Verify JWT token and authenticate user
 */
const authenticate = asyncHandler(async (req, res, next) => {
  // Get token from header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createUnauthorizedError('Authorization token is required');
  }

  // Extract token from "Bearer TOKEN"
  const token = authHeader.split(' ')[1];

  if (!token) {
    throw createUnauthorizedError('Authorization token is required');
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET);

    // Add user info to request object
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw createUnauthorizedError(ERROR_MESSAGES.TOKEN_EXPIRED);
    } else if (error.name === 'JsonWebTokenError') {
      throw createUnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID);
    } else {
      throw createUnauthorizedError('Token verification failed');
    }
  }
});

/**
 * Check if user has required role
 * @param {Array} allowedRoles - Array of allowed roles
 */
const authorize = (...allowedRoles) => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw createUnauthorizedError('Authentication required');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw createUnauthorizedError('Insufficient permissions');
    }

    next();
  });
};

export { authenticate, authorize };
export default authenticate;
