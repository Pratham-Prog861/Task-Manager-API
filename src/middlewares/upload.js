import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { UPLOAD_CONFIG } from '../constants.js';
import { validateFileUpload, generateUniqueFilename } from '../utils/fileUpload.js';
import { createBadRequestError } from '../utils/apiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let uploadPath;

    if (file.fieldname === 'avatar') {
      uploadPath = path.resolve(__dirname, '../../', UPLOAD_CONFIG.AVATAR_PATH);
    } else {
      uploadPath = path.resolve(__dirname, '../../', UPLOAD_CONFIG.UPLOAD_PATH);
    }

    cb(null, uploadPath);
  },

  filename: (req, file, cb) => {
    const uniqueFilename = generateUniqueFilename(file.originalname, file.fieldname);
    cb(null, uniqueFilename);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  const fileCategory = file.fieldname === 'avatar' ? 'image' : 'document';
  const validation = validateFileUpload(file, fileCategory);

  if (validation.success) {
    cb(null, true);
  } else {
    cb(createBadRequestError(validation.message), false);
  }
};

// Multer configuration
const upload = multer({
  storage: storage,
  limits: {
    fileSize: UPLOAD_CONFIG.MAX_FILE_SIZE,
    files: 5
  },
  fileFilter: fileFilter
});

// Upload middleware functions
export const uploadSingle = (fieldName) => upload.single(fieldName);
export const uploadMultiple = (fieldName, maxCount = 5) => upload.array(fieldName, maxCount);
export const uploadAvatar = uploadSingle('avatar');
export const uploadAttachments = uploadMultiple('attachments', 3);

export default upload;
