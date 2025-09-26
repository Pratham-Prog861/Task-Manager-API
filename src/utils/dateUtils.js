/**
 * Format a date to ISO string
 * @param {Date} date - Date object to format
 * @returns {string} - ISO formatted date string
 */
export const formatDateToISO = (date) => {
  if (!date || !(date instanceof Date)) {
    return null;
  }
  return date.toISOString();
};

/**
 * Add days to a date
 * @param {Date} date - Base date
 * @param {number} days - Number of days to add
 * @returns {Date} - New date with days added
 */
export const addDays = (date, days) => {
  if (!date || !(date instanceof Date) || typeof days !== 'number') {
    return null;
  }
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

/**
 * Check if a date is past due
 * @param {Date} dueDate - Due date to check
 * @param {Date} currentDate - Current date (defaults to now)
 * @returns {boolean} - True if past due
 */
export const isPastDue = (dueDate, currentDate = new Date()) => {
  if (!dueDate || !(dueDate instanceof Date)) {
    return false;
  }
  return dueDate < currentDate;
};

/**
 * Check if a date is today
 * @param {Date} date - Date to check
 * @returns {boolean} - True if date is today
 */
export const isToday = (date) => {
  if (!date || !(date instanceof Date)) {
    return false;
  }
  const today = new Date();
  return date.toDateString() === today.toDateString();
};

/**
 * Get days until due date
 * @param {Date} dueDate - Due date
 * @param {Date} currentDate - Current date (defaults to now)
 * @returns {number} - Number of days until due (negative if past due)
 */
export const getDaysUntilDue = (dueDate, currentDate = new Date()) => {
  if (!dueDate || !(dueDate instanceof Date)) {
    return null;
  }

  const timeDiff = dueDate.getTime() - currentDate.getTime();
  return Math.ceil(timeDiff / (1000 * 3600 * 24));
};

/**
 * Parse date string with fallback
 * @param {string} dateString - Date string to parse
 * @returns {Date|null} - Parsed date or null if invalid
 */
export const parseDate = (dateString) => {
  if (!dateString) {
    return null;
  }

  const date = new Date(dateString);
  return isNaN(date.getTime()) ? null : date;
};

/**
 * Get relative time string (e.g., "2 hours ago", "in 3 days")
 * @param {Date} date - Date to compare
 * @param {Date} baseDate - Base date for comparison (defaults to now)
 * @returns {string} - Relative time string
 */
export const getRelativeTime = (date, baseDate = new Date()) => {
  if (!date || !(date instanceof Date)) {
    return 'Invalid date';
  }

  const diffMs = date.getTime() - baseDate.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (Math.abs(diffSeconds) < 60) {
    return 'just now';
  } else if (Math.abs(diffMinutes) < 60) {
    return diffMinutes > 0 ? `in ${diffMinutes} minute${diffMinutes > 1 ? 's' : ''}`
                           : `${Math.abs(diffMinutes)} minute${Math.abs(diffMinutes) > 1 ? 's' : ''} ago`;
  } else if (Math.abs(diffHours) < 24) {
    return diffHours > 0 ? `in ${diffHours} hour${diffHours > 1 ? 's' : ''}`
                         : `${Math.abs(diffHours)} hour${Math.abs(diffHours) > 1 ? 's' : ''} ago`;
  } else {
    return diffDays > 0 ? `in ${diffDays} day${diffDays > 1 ? 's' : ''}`
                        : `${Math.abs(diffDays)} day${Math.abs(diffDays) > 1 ? 's' : ''} ago`;
  }
};
