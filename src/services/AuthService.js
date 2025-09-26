import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import {
  createBadRequestError,
  createUnauthorizedError,
  createNotFoundError,
  createConflictError
} from '../utils/apiError.js';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../constants.js';
import EmailService from './EmailService.js';

class AuthService {

  async register(userData) {
    const { username, email, password, firstName, lastName } = userData;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      const field = existingUser.email === email ? 'email' : 'username';
      throw createConflictError(`User with this ${field} already exists`);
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

    // Generate authentication token
    const token = this.generateAuthToken(user);

    // Send welcome email
    await EmailService.sendWelcomeEmail(user.email, user.fullName);

    // Return user without password
    const userResponse = user.toObject();
    delete userResponse.password;

    return {
      user: userResponse,
      token
    };
  }


  async login(email, password) {
    const user = await User.findOne({ email }).select('+password');

    if (!user || !user.isActive) {
      throw createUnauthorizedError('Invalid email or password');
    }

    const isValidPassword = await user.comparePassword(password);

    if (!isValidPassword) {
      await user.incLoginAttempts();
      throw createUnauthorizedError('Invalid email or password');
    }

    if (user.isLocked) {
      throw createUnauthorizedError('Account is temporarily locked');
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    const token = this.generateAuthToken(user);
    const userResponse = user.toObject();
    delete userResponse.password;

    return {
      user: userResponse,
      token
    };
  }


  generateAuthToken(user) {
    const payload = {
      userId: user._id,
      email: user.email,
      role: user.role
    };

    return jwt.sign(payload, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });
  }


  verifyToken(token) {
    try {
      return jwt.verify(token, JWT_SECRET);
    } catch (error) {
      throw createUnauthorizedError('Invalid or expired token');
    }
  }


  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+password');

    if (!user) {
      throw createNotFoundError('User not found');
    }

    const isCurrentPasswordValid = await user.comparePassword(currentPassword);

    if (!isCurrentPasswordValid) {
      throw createUnauthorizedError('Current password is incorrect');
    }

    if (newPassword.length < 6) {
      throw createBadRequestError('New password must be at least 6 characters long');
    }

    user.password = newPassword;
    await user.save();

    await EmailService.sendPasswordChangeNotification(user.email, user.fullName);

    return true;
  }


  async forgotPassword(email) {
    const user = await User.findOne({ email });

    if (!user) {
      return true; // Don't reveal if user exists
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

    user.passwordResetToken = resetToken;
    user.passwordResetExpires = resetTokenExpiry;
    await user.save();

    await EmailService.sendPasswordResetEmail(user.email, user.fullName, resetToken);

    return true;
  }

  async resetPassword(token, newPassword) {
    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: new Date() }
    });

    if (!user) {
      throw createBadRequestError('Invalid or expired reset token');
    }

    if (newPassword.length < 6) {
      throw createBadRequestError('Password must be at least 6 characters long');
    }

    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    await EmailService.sendPasswordResetConfirmation(user.email, user.fullName);

    return true;
  }
}

export default new AuthService();
