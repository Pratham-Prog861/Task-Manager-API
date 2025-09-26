import { HTTP_STATUS, ERROR_MESSAGES, NODE_ENV } from '../constants.js';
import ApiError from '../utils/apiError.js';

/**
 * Handle MongoDB casting errors
 */
const handleCastError = (error) => {
  const message = `Invalid ${error.path}: ${error.value}`;
  return new ApiError(HTTP_STATUS.BAD_REQUEST, message);
};

/**
 * Handle MongoDB duplicate field errors
 */
const handleDuplicateFieldsError = (error) => {
  const duplicateField = Object.keys(error.keyValue)[0];
  const message = `${duplicateField} already exists. Please use another value.`;
  return new ApiError(HTTP_STATUS.CONFLICT, message);
};

/**
 * Handle JWT errors
 */
const handleJWTError = () => {
  return new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.TOKEN_INVALID);
};

/**
 * Global error handling middleware
 */
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  error.status = err.status || 'error';

  // Log error
  console.error('Error:', {
    message: error.message,
    statusCode: error.statusCode,
    stack: NODE_ENV === 'development' ? error.stack : undefined,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    timestamp: new Date().toISOString()
  });

  // Handle specific error types
  if (error.name === 'CastError') error = handleCastError(error);
  if (error.code === 11000) error = handleDuplicateFieldsError(error);
  if (error.name === 'JsonWebTokenError') error = handleJWTError();

  // Send error response
  res.status(error.statusCode).json({
    status: error.status,
    statusCode: error.statusCode,
    message: error.message,
    timestamp: new Date().toISOString(),
    ...(NODE_ENV === 'development' && { stack: error.stack })
  });
};

/**
 * Handle 404 Not Found errors
 */
const notFound = (req, res, next) => {
  const error = new ApiError(
    HTTP_STATUS.NOT_FOUND,
    `Route ${req.originalUrl} not found`
  );
  next(error);
};

export { errorHandler, notFound };
export default errorHandler;
