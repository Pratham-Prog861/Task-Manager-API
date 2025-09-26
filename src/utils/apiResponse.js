import { HTTP_STATUS } from '../constants.js';

/**
 * Standard API Response Class
 */
class ApiResponse {
  constructor(statusCode, data, message = "Success") {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
    this.timestamp = new Date().toISOString();
  }
}

/**
 * Success response helper
 * @param {Object} res - Express response object
 * @param {*} data - Response data
 * @param {string} message - Success message
 * @param {number} statusCode - HTTP status code
 */
export const sendSuccessResponse = (res, data = null, message = "Success", statusCode = HTTP_STATUS.OK) => {
  const response = new ApiResponse(statusCode, data, message);
  return res.status(statusCode).json(response);
};

/**
 * Error response helper
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @param {*} errors - Detailed error information
 */
export const sendErrorResponse = (res, message = "Internal Server Error", statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR, errors = null) => {
  const response = {
    statusCode,
    message,
    success: false,
    timestamp: new Date().toISOString(),
    ...(errors && { errors })
  };
  return res.status(statusCode).json(response);
};

/**
 * Pagination response helper
 * @param {Object} res - Express response object
 * @param {Array} data - Array of data items
 * @param {Object} pagination - Pagination metadata
 * @param {string} message - Success message
 */
export const sendPaginatedResponse = (res, data, pagination, message = "Data retrieved successfully") => {
  const response = new ApiResponse(HTTP_STATUS.OK, data, message);
  response.pagination = {
    currentPage: pagination.page,
    totalPages: pagination.totalPages,
    totalItems: pagination.totalItems,
    itemsPerPage: pagination.limit,
    hasNextPage: pagination.hasNextPage,
    hasPrevPage: pagination.hasPrevPage
  };
  return res.status(HTTP_STATUS.OK).json(response);
};

/**
 * Created response helper
 * @param {Object} res - Express response object
 * @param {*} data - Created resource data
 * @param {string} message - Success message
 */
export const sendCreatedResponse = (res, data, message = "Resource created successfully") => {
  return sendSuccessResponse(res, data, message, HTTP_STATUS.CREATED);
};

/**
 * No Content response helper (204) - NEW FUNCTION YOU REQUESTED
 * @param {Object} res - Express response object
 * @param {string} message - Optional message (won't be sent in response body)
 *
 * Use for successful operations that don't return any content:
 * - DELETE operations
 * - PUT operations that update without returning data
 * - POST operations that perform actions without creating resources
 */
export const sendNoContentResponse = (res, message = "Operation completed successfully") => {
  // HTTP 204 should not include a response body according to HTTP specification
  // But we can log the message for debugging purposes
  if (process.env.NODE_ENV === 'development' && message) {
    console.log(`204 No Content: ${message}`);
  }

  return res.status(HTTP_STATUS.NO_CONTENT).end();
};

export { ApiResponse };
