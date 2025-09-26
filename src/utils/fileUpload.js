import path from 'path';
import { fileURLToPath } from 'url';
import { UPLOAD_CONFIG } from '../constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Check if uploaded file type is allowed
 * @param {string} mimeType - MIME type of the file
 * @param {string} fileCategory - Category of file ('image' or 'document')
 * @returns {boolean} - True if file type is allowed
 */
export const isAllowedFileType = (mimeType, fileCategory = 'image') => {
  if (!mimeType) {
    return false;
  }

  const allowedTypes = fileCategory === 'image'
    ? UPLOAD_CONFIG.ALLOWED_IMAGE_TYPES
    : UPLOAD_CONFIG.ALLOWED_DOCUMENT_TYPES;

  return allowedTypes.includes(mimeType.toLowerCase());
};

/**
 * Generate unique filename
 * @param {string} originalName - Original filename
 * @param {string} prefix - Optional prefix for filename
 * @returns {string} - Unique filename
 */
export const generateUniqueFilename = (originalName, prefix = '') => {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 15);
  const extension = path.extname(originalName);
  const baseName = path.basename(originalName, extension);

  return `${prefix}${prefix ? '_' : ''}${baseName}_${timestamp}_${randomString}${extension}`;
};

/**
 * Get file size in human readable format
 * @param {number} bytes - File size in bytes
 * @returns {string} - Human readable file size
 */
export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Validate file upload
 * @param {Object} file - File object from multer
 * @param {string} fileCategory - Category of file ('image' or 'document')
 * @returns {Object} - Validation result with success flag and error message
 */
export const validateFileUpload = (file, fileCategory = 'image') => {
  if (!file) {
    return { success: false, message: 'No file provided' };
  }

  if (!isAllowedFileType(file.mimetype, fileCategory)) {
    const allowedTypes = fileCategory === 'image'
      ? UPLOAD_CONFIG.ALLOWED_IMAGE_TYPES.join(', ')
      : UPLOAD_CONFIG.ALLOWED_DOCUMENT_TYPES.join(', ');
    return {
      success: false,
      message: `Invalid file type. Allowed types: ${allowedTypes}`
    };
  }

  return { success: true, message: 'File validation passed' };
};
