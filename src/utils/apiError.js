import { HTTP_STATUS, ERROR_MESSAGES } from '../constants.js';

/**
 * Custom API Error Class
 * @extends Error
 */
class ApiError extends Error {
  constructor(
    statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
    message = ERROR_MESSAGES.INTERNAL_ERROR,
    errors = [],
    stack = ""
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.data = null;
    this.message = message;
    this.success = false;
    this.errors = errors;
    this.timestamp = new Date().toISOString();

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Convert error to JSON format
   * @returns {Object} JSON representation of the error
   */
  toJSON() {
    return {
      name: this.name,
      statusCode: this.statusCode,
      message: this.message,
      success: this.success,
      timestamp: this.timestamp,
      ...(this.errors.length > 0 && { errors: this.errors }),
      ...(process.env.NODE_ENV === 'development' && { stack: this.stack })
    };
  }
}

// Predefined error factory functions

/**
 * Bad Request Error (400)
 * Use when request is malformed or has invalid parameters
 */
export const createBadRequestError = (message = ERROR_MESSAGES.VALIDATION_ERROR, errors = []) => {
  return new ApiError(HTTP_STATUS.BAD_REQUEST, message, errors);
};

/**
 * Unauthorized Error (401)
 * Use when user is not authenticated
 */
export const createUnauthorizedError = (message = ERROR_MESSAGES.UNAUTHORIZED) => {
  return new ApiError(HTTP_STATUS.UNAUTHORIZED, message);
};

/**
 * Forbidden Error (403)
 * Use when user is authenticated but doesn't have permission
 */
export const createForbiddenError = (message = ERROR_MESSAGES.ACCESS_DENIED) => {
  return new ApiError(HTTP_STATUS.FORBIDDEN, message);
};

/**
 * Not Found Error (404)
 * Use when requested resource doesn't exist
 */
export const createNotFoundError = (message = ERROR_MESSAGES.USER_NOT_FOUND) => {
  return new ApiError(HTTP_STATUS.NOT_FOUND, message);
};

/**
 * Conflict Error (409) - NEW FUNCTION YOU REQUESTED
 * Use when there's a conflict with current state (duplicates, etc.)
 */
export const createConflictError = (message = ERROR_MESSAGES.EMAIL_EXISTS, errors = []) => {
  return new ApiError(HTTP_STATUS.CONFLICT, message, errors);
};

/**
 * Validation Error (422)
 * Use when request data doesn't pass validation rules
 */
export const createValidationError = (message = ERROR_MESSAGES.VALIDATION_ERROR, errors = []) => {
  return new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, message, errors);
};

/**
 * Internal Server Error (500)
 * Use for unexpected server errors
 */
export const createInternalServerError = (message = ERROR_MESSAGES.INTERNAL_ERROR, errors = []) => {
  return new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, message, errors);
};

/**
 * Token Expired Error (401)
 * Specific error for expired JWT tokens
 */
export const createTokenExpiredError = (message = ERROR_MESSAGES.TOKEN_EXPIRED) => {
  return new ApiError(HTTP_STATUS.UNAUTHORIZED, message);
};

/**
 * Invalid Token Error (401)
 * Specific error for malformed or invalid tokens
 */
export const createInvalidTokenError = (message = ERROR_MESSAGES.TOKEN_INVALID) => {
  return new ApiError(HTTP_STATUS.UNAUTHORIZED, message);
};

/**
 * Invalid Credentials Error (401)
 * Specific error for login failures
 */
export const createInvalidCredentialsError = (message = ERROR_MESSAGES.INVALID_CREDENTIALS) => {
  return new ApiError(HTTP_STATUS.UNAUTHORIZED, message);
};

export default ApiError;
