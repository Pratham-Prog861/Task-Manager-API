/**
 * Wraps an async function and catches any errors, passing them to next()
 * @param {Function} fn - The async function to wrap
 * @returns {Function} - Express middleware function
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    // Execute the async function and catch any promise rejections
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export default asyncHandler;

// Alternative implementation with explicit error handling:
export const asyncWrapper = (fn) => {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      next(error);
    }
  };
};
