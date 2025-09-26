import Joi from 'joi';
import { createValidationError } from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Generic validation middleware
 * @param {Object} schema - Joi validation schema
 * @param {String} property - Property to validate ('body', 'params', 'query')
 */
const validate = (schema, property = 'body') => {
  return asyncHandler(async (req, res, next) => {
    const dataToValidate = req[property];

    const { error, value } = schema.validate(dataToValidate, {
      abortEarly: false, // Return all errors, not just the first one
      stripUnknown: true, // Remove unknown fields
      allowUnknown: false // Don't allow unknown fields
    });

    if (error) {
      const errorMessages = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      throw createValidationError('Validation failed', errorMessages);
    }

    // Replace the original data with validated data
    req[property] = value;
    next();
  });
};

// Common validation schemas
const commonSchemas = {
  // MongoDB ObjectId validation
  objectId: Joi.string().regex(/^[0-9a-fA-F]{24}$/).message('Invalid ObjectId format'),

  // Email validation
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required'
  }),

  // Optional email validation (for updates)
  optionalEmail: Joi.string().email().messages({
    'string.email': 'Please provide a valid email address'
  }),

  // Password validation
  password: Joi.string().min(6).required().messages({
    'string.min': 'Password must be at least 6 characters long',
    'any.required': 'Password is required'
  }),

  // Phone number validation
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).messages({
    'string.pattern.base': 'Please provide a valid phone number'
  }),

  // URL validation
  url: Joi.string().uri().messages({
    'string.uri': 'Please provide a valid URL'
  })
};

// User validation schemas
const userSchemas = {
  register: Joi.object({
    username: Joi.string().alphanum().min(3).max(30).required().messages({
      'string.alphanum': 'Username must contain only letters and numbers',
      'string.min': 'Username must be at least 3 characters long',
      'string.max': 'Username cannot exceed 30 characters',
      'any.required': 'Username is required'
    }),
    email: commonSchemas.email,
    password: commonSchemas.password,
    firstName: Joi.string().min(2).max(50).required().messages({
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters',
      'any.required': 'First name is required'
    }),
    lastName: Joi.string().min(2).max(50).required().messages({
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters',
      'any.required': 'Last name is required'
    })
  }),

  login: Joi.object({
    email: commonSchemas.email,
    password: Joi.string().required().messages({
      'any.required': 'Password is required'
    })
  }),

  update: Joi.object({
    username: Joi.string().alphanum().min(3).max(30).messages({
      'string.alphanum': 'Username must contain only letters and numbers',
      'string.min': 'Username must be at least 3 characters long',
      'string.max': 'Username cannot exceed 30 characters'
    }),
    email: commonSchemas.optionalEmail,
    firstName: Joi.string().min(2).max(50).messages({
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters'
    }),
    lastName: Joi.string().min(2).max(50).messages({
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters'
    }),
    bio: Joi.string().max(500).allow('').messages({
      'string.max': 'Bio cannot exceed 500 characters'
    }),
    phone: commonSchemas.phone.allow(''),
    website: commonSchemas.url.allow(''),
    location: Joi.string().max(100).allow('').messages({
      'string.max': 'Location cannot exceed 100 characters'
    }),
    jobTitle: Joi.string().max(100).allow('').messages({
      'string.max': 'Job title cannot exceed 100 characters'
    }),
    company: Joi.string().max(100).allow('').messages({
      'string.max': 'Company name cannot exceed 100 characters'
    }),
    timezone: Joi.string().max(50).allow('').messages({
      'string.max': 'Timezone cannot exceed 50 characters'
    }),
    dateFormat: Joi.string().valid('MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD').messages({
      'any.only': 'Date format must be MM/DD/YYYY, DD/MM/YYYY, or YYYY-MM-DD'
    }),
    timeFormat: Joi.string().valid('12h', '24h').messages({
      'any.only': 'Time format must be 12h or 24h'
    }),
    language: Joi.string().valid('en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko').messages({
      'any.only': 'Language not supported'
    }),
    theme: Joi.string().valid('light', 'dark', 'auto').messages({
      'any.only': 'Theme must be light, dark, or auto'
    }),
    emailNotifications: Joi.boolean(),
    pushNotifications: Joi.boolean(),
    weeklyDigest: Joi.boolean(),
    taskReminders: Joi.boolean()
  }).min(1).messages({
    'object.min': 'At least one field must be provided for update'
  }),

  changePassword: Joi.object({
    currentPassword: Joi.string().required().messages({
      'any.required': 'Current password is required'
    }),
    newPassword: commonSchemas.password,
    confirmPassword: Joi.string().required().valid(Joi.ref('newPassword')).messages({
      'any.required': 'Password confirmation is required',
      'any.only': 'Password confirmation does not match new password'
    })
  }),

  forgotPassword: Joi.object({
    email: commonSchemas.email
  }),

  resetPassword: Joi.object({
    token: Joi.string().required().messages({
      'any.required': 'Reset token is required'
    }),
    newPassword: commonSchemas.password,
    confirmPassword: Joi.string().required().valid(Joi.ref('newPassword')).messages({
      'any.required': 'Password confirmation is required',
      'any.only': 'Password confirmation does not match new password'
    })
  })
};

// Task validation schemas
const taskSchemas = {
  create: Joi.object({
    title: Joi.string().min(3).max(200).required().messages({
      'string.min': 'Task title must be at least 3 characters long',
      'string.max': 'Task title cannot exceed 200 characters',
      'any.required': 'Task title is required'
    }),
    description: Joi.string().max(1000).allow('').messages({
      'string.max': 'Description cannot exceed 1000 characters'
    }),
    dueDate: Joi.date().iso().greater('now').messages({
      'date.greater': 'Due date must be in the future'
    }),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium').messages({
      'any.only': 'Priority must be low, medium, high, or urgent'
    }),
    status: Joi.string().valid('todo', 'in_progress', 'completed', 'cancelled').default('todo').messages({
      'any.only': 'Status must be todo, in_progress, completed, or cancelled'
    }),
    projectId: commonSchemas.objectId,
    categoryId: commonSchemas.objectId,
    assigneeId: commonSchemas.objectId,
    labels: Joi.array().items(Joi.string().max(30)).max(10).messages({
      'array.max': 'Maximum 10 labels allowed',
      'string.max': 'Label cannot exceed 30 characters'
    }),
    estimatedHours: Joi.number().positive().max(1000).messages({
      'number.positive': 'Estimated hours must be positive',
      'number.max': 'Estimated hours cannot exceed 1000'
    })
  }),

  update: Joi.object({
    title: Joi.string().min(3).max(200).messages({
      'string.min': 'Task title must be at least 3 characters long',
      'string.max': 'Task title cannot exceed 200 characters'
    }),
    description: Joi.string().max(1000).allow('').messages({
      'string.max': 'Description cannot exceed 1000 characters'
    }),
    dueDate: Joi.date().iso().allow(null).messages({
      'date.base': 'Please provide a valid date'
    }),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').messages({
      'any.only': 'Priority must be low, medium, high, or urgent'
    }),
    status: Joi.string().valid('todo', 'in_progress', 'completed', 'cancelled').messages({
      'any.only': 'Status must be todo, in_progress, completed, or cancelled'
    }),
    categoryId: commonSchemas.objectId.allow(null),
    assigneeId: commonSchemas.objectId.allow(null),
    labels: Joi.array().items(Joi.string().max(30)).max(10).messages({
      'array.max': 'Maximum 10 labels allowed',
      'string.max': 'Label cannot exceed 30 characters'
    }),
    estimatedHours: Joi.number().positive().max(1000).allow(null).messages({
      'number.positive': 'Estimated hours must be positive',
      'number.max': 'Estimated hours cannot exceed 1000'
    })
  }).min(1).messages({
    'object.min': 'At least one field must be provided for update'
  }),

  // NEW: Task query validation for filtering, sorting, and pagination
  query: Joi.object({
    // Pagination
    page: Joi.number().integer().min(1).default(1).messages({
      'number.base': 'Page must be a number',
      'number.integer': 'Page must be an integer',
      'number.min': 'Page must be at least 1'
    }),
    limit: Joi.number().integer().min(1).max(100).default(10).messages({
      'number.base': 'Limit must be a number',
      'number.integer': 'Limit must be an integer',
      'number.min': 'Limit must be at least 1',
      'number.max': 'Limit cannot exceed 100'
    }),

    // Sorting
    sort: Joi.string().valid(
      'createdAt', '-createdAt',
      'updatedAt', '-updatedAt',
      'title', '-title',
      'dueDate', '-dueDate',
      'priority', '-priority',
      'status', '-status'
    ).default('-createdAt').messages({
      'any.only': 'Sort field must be one of: createdAt, updatedAt, title, dueDate, priority, status (prefix with - for descending)'
    }),

    // Filtering
    status: Joi.string().valid('todo', 'in_progress', 'completed', 'cancelled').messages({
      'any.only': 'Status must be todo, in_progress, completed, or cancelled'
    }),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').messages({
      'any.only': 'Priority must be low, medium, high, or urgent'
    }),
    projectId: commonSchemas.objectId,
    categoryId: commonSchemas.objectId,
    assigneeId: commonSchemas.objectId,
    createdBy: commonSchemas.objectId,

    // Date filtering
    dueBefore: Joi.date().iso().messages({
      'date.base': 'Due before must be a valid date',
      'date.format': 'Due before must be in ISO format'
    }),
    dueAfter: Joi.date().iso().messages({
      'date.base': 'Due after must be a valid date',
      'date.format': 'Due after must be in ISO format'
    }),
    createdBefore: Joi.date().iso().messages({
      'date.base': 'Created before must be a valid date',
      'date.format': 'Created before must be in ISO format'
    }),
    createdAfter: Joi.date().iso().messages({
      'date.base': 'Created after must be a valid date',
      'date.format': 'Created after must be in ISO format'
    }),
    completedBefore: Joi.date().iso().messages({
      'date.base': 'Completed before must be a valid date',
      'date.format': 'Completed before must be in ISO format'
    }),
    completedAfter: Joi.date().iso().messages({
      'date.base': 'Completed after must be a valid date',
      'date.format': 'Completed after must be in ISO format'
    }),

    // Text search
    search: Joi.string().max(100).messages({
      'string.max': 'Search term cannot exceed 100 characters'
    }),
    searchFields: Joi.string().valid('title', 'description', 'both').default('both').messages({
      'any.only': 'Search fields must be title, description, or both'
    }),

    // Label filtering
    labels: Joi.alternatives().try(
      Joi.string().max(30),
      Joi.array().items(Joi.string().max(30)).max(10)
    ).messages({
      'string.max': 'Label cannot exceed 30 characters',
      'array.max': 'Maximum 10 labels allowed for filtering'
    }),

    // Estimated hours filtering
    estimatedHoursMin: Joi.number().positive().max(1000).messages({
      'number.positive': 'Minimum estimated hours must be positive',
      'number.max': 'Minimum estimated hours cannot exceed 1000'
    }),
    estimatedHoursMax: Joi.number().positive().max(1000).messages({
      'number.positive': 'Maximum estimated hours must be positive',
      'number.max': 'Maximum estimated hours cannot exceed 1000'
    }),

    // Boolean filters
    hasAttachments: Joi.boolean(),
    hasComments: Joi.boolean(),
    isOverdue: Joi.boolean(),
    isCompleted: Joi.boolean(),
    isArchived: Joi.boolean(),

    // Advanced filters
    tags: Joi.alternatives().try(
      Joi.string().max(30),
      Joi.array().items(Joi.string().max(30)).max(10)
    ).messages({
      'string.max': 'Tag cannot exceed 30 characters',
      'array.max': 'Maximum 10 tags allowed for filtering'
    }),

    // Response customization
    fields: Joi.string().pattern(/^[a-zA-Z_,\s]+$/).messages({
      'string.pattern.base': 'Fields must be comma-separated field names'
    }),
    include: Joi.string().valid('project', 'assignee', 'category', 'comments', 'attachments', 'all').messages({
      'any.only': 'Include must be one of: project, assignee, category, comments, attachments, all'
    }),
    exclude: Joi.string().valid('description', 'comments', 'attachments', 'history').messages({
      'any.only': 'Exclude must be one of: description, comments, attachments, history'
    })
  })
};

// Project validation schemas
const projectSchemas = {
  create: Joi.object({
    name: Joi.string().min(3).max(100).required().messages({
      'string.min': 'Project name must be at least 3 characters long',
      'string.max': 'Project name cannot exceed 100 characters',
      'any.required': 'Project name is required'
    }),
    description: Joi.string().max(1000).allow('').messages({
      'string.max': 'Description cannot exceed 1000 characters'
    }),
    status: Joi.string().valid('active', 'completed', 'archived', 'on_hold').default('active').messages({
      'any.only': 'Status must be active, completed, archived, or on_hold'
    }),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium').messages({
      'any.only': 'Priority must be low, medium, high, or urgent'
    }),
    visibility: Joi.string().valid('private', 'team', 'public').default('private').messages({
      'any.only': 'Visibility must be private, team, or public'
    }),
    startDate: Joi.date().iso().messages({
      'date.base': 'Please provide a valid start date'
    }),
    endDate: Joi.date().iso().greater(Joi.ref('startDate')).messages({
      'date.greater': 'End date must be after start date',
      'date.base': 'Please provide a valid end date'
    }),
    budget: Joi.number().positive().max(10000000).messages({
      'number.positive': 'Budget must be positive',
      'number.max': 'Budget cannot exceed 10,000,000'
    }),
    color: Joi.string().pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).messages({
      'string.pattern.base': 'Color must be a valid hex color code'
    }),
    tags: Joi.array().items(Joi.string().max(30)).max(10).messages({
      'array.max': 'Maximum 10 tags allowed',
      'string.max': 'Tag cannot exceed 30 characters'
    }),
    templateId: commonSchemas.objectId,
    clientId: commonSchemas.objectId,
    departmentId: commonSchemas.objectId,
    estimatedHours: Joi.number().positive().max(10000).messages({
      'number.positive': 'Estimated hours must be positive',
      'number.max': 'Estimated hours cannot exceed 10,000'
    }),
    isTemplate: Joi.boolean().default(false),
    allowAttachments: Joi.boolean().default(true),
    allowComments: Joi.boolean().default(true),
    autoArchiveOnCompletion: Joi.boolean().default(false),
    notifyOnTaskUpdate: Joi.boolean().default(true),
    requireTaskApproval: Joi.boolean().default(false)
  }),

  update: Joi.object({
    name: Joi.string().min(3).max(100).messages({
      'string.min': 'Project name must be at least 3 characters long',
      'string.max': 'Project name cannot exceed 100 characters'
    }),
    description: Joi.string().max(1000).allow('').messages({
      'string.max': 'Description cannot exceed 1000 characters'
    }),
    status: Joi.string().valid('active', 'completed', 'archived', 'on_hold').messages({
      'any.only': 'Status must be active, completed, archived, or on_hold'
    }),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').messages({
      'any.only': 'Priority must be low, medium, high, or urgent'
    }),
    visibility: Joi.string().valid('private', 'team', 'public').messages({
      'any.only': 'Visibility must be private, team, or public'
    }),
    startDate: Joi.date().iso().messages({
      'date.base': 'Please provide a valid start date'
    }),
    endDate: Joi.date().iso().messages({
      'date.base': 'Please provide a valid end date'
    }),
    budget: Joi.number().positive().max(10000000).allow(null).messages({
      'number.positive': 'Budget must be positive',
      'number.max': 'Budget cannot exceed 10,000,000'
    }),
    color: Joi.string().pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).messages({
      'string.pattern.base': 'Color must be a valid hex color code'
    }),
    tags: Joi.array().items(Joi.string().max(30)).max(10).messages({
      'array.max': 'Maximum 10 tags allowed',
      'string.max': 'Tag cannot exceed 30 characters'
    }),
    clientId: commonSchemas.objectId.allow(null),
    departmentId: commonSchemas.objectId.allow(null),
    estimatedHours: Joi.number().positive().max(10000).allow(null).messages({
      'number.positive': 'Estimated hours must be positive',
      'number.max': 'Estimated hours cannot exceed 10,000'
    }),
    allowAttachments: Joi.boolean(),
    allowComments: Joi.boolean(),
    autoArchiveOnCompletion: Joi.boolean(),
    notifyOnTaskUpdate: Joi.boolean(),
    requireTaskApproval: Joi.boolean()
  }).min(1).messages({
    'object.min': 'At least one field must be provided for update'
  })
};

// Export validation functions
export const validateUserRegistration = validate(userSchemas.register);
export const validateUserLogin = validate(userSchemas.login);
export const validateUserUpdate = validate(userSchemas.update);
export const validateChangePassword = validate(userSchemas.changePassword);
export const validateForgotPassword = validate(userSchemas.forgotPassword);
export const validateResetPassword = validate(userSchemas.resetPassword);

export const validateTaskCreation = validate(taskSchemas.create);
export const validateTaskUpdate = validate(taskSchemas.update);
export const validateTaskQuery = validate(taskSchemas.query, 'query');

export const validateProjectCreation = validate(projectSchemas.create);
export const validateProjectUpdate = validate(projectSchemas.update);

export const validateObjectId = validate(Joi.object({ id: commonSchemas.objectId.required() }), 'params');

export { validate };
export default validate;
