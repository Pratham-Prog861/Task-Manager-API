// Server Configuration
export const PORT = process.env.PORT || 3000;
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const API_VERSION = 'v1';

// Database Configuration
export const DB_NAME = 'task_manager';
export const MONGODB_URI = process.env.MONGODB_URI || `mongodb://localhost:27017/${DB_NAME}`;

// JWT Configuration
export const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
export const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '30d';

// CORS Configuration
export const CORS_OPTIONS = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);

    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      process.env.FRONTEND_URL
    ].filter(Boolean);

    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200
};

// HTTP Status Codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NO_CONTENT: 204,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500
};

// Error Messages
export const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Authentication required',
  INVALID_CREDENTIALS: 'Invalid email or password',
  TOKEN_EXPIRED: 'Token has expired',
  TOKEN_INVALID: 'Invalid token',
  ACCESS_DENIED: 'Access denied',
  VALIDATION_ERROR: 'Validation error',
  USER_NOT_FOUND: 'User not found',
  PROJECT_NOT_FOUND: 'Project not found',
  TASK_NOT_FOUND: 'Task not found',
  COMMENT_NOT_FOUND: 'Comment not found',
  CATEGORY_NOT_FOUND: 'Category not found',
  EMAIL_EXISTS: 'Email already exists',
  USERNAME_EXISTS: 'Username already exists',
  INTERNAL_ERROR: 'Something went wrong. Please try again later'
};

// Success Messages
export const SUCCESS_MESSAGES = {
  // Authentication & User Management
  USER_REGISTERED: 'Account created successfully! Welcome aboard! 🎉',
  USER_LOGIN: 'Welcome back! Login successful ✨',
  USER_LOGOUT: 'Logged out successfully. See you soon! 👋',
  PASSWORD_CHANGED: 'Password updated successfully 🔒',
  PASSWORD_RESET_SENT: 'Password reset email sent. Check your inbox! 📧',
  PASSWORD_RESET: 'Password reset successfully! You can now login 🔑',
  PROFILE_UPDATED: 'Profile updated successfully ✅',
  EMAIL_VERIFIED: 'Email verified successfully! Your account is now active 📧',

  // User Profile & Settings
  AVATAR_UPLOADED: 'Profile picture updated successfully! 📷',
  SETTINGS_UPDATED: 'Settings saved successfully ⚙️',
  PREFERENCES_SAVED: 'Preferences updated successfully 🎯',
  NOTIFICATIONS_UPDATED: 'Notification preferences updated ✅',
  ACCOUNT_DEACTIVATED: 'Account deactivated successfully',
  ACCOUNT_REACTIVATED: 'Welcome back! Account reactivated successfully 🎉',

  // Project Management
  PROJECT_CREATED: 'Project created successfully! Time to get things done 🚀',
  PROJECT_UPDATED: 'Project updated successfully ✏️',
  PROJECT_DELETED: 'Project deleted successfully 🗑️',
  PROJECT_ARCHIVED: 'Project archived successfully 📦',
  PROJECT_RESTORED: 'Project restored successfully 🔄',
  PROJECT_COMPLETED: 'Congratulations! Project completed successfully 🎊',

  // Project Members & Collaboration
  MEMBER_ADDED: 'Team member added successfully! Welcome to the team 👥',
  MEMBER_REMOVED: 'Team member removed from project ➖',
  MEMBER_ROLE_UPDATED: 'Member role updated successfully 👤',
  INVITATION_SENT: 'Invitation sent successfully! 📨',
  INVITATION_ACCEPTED: 'Invitation accepted! Welcome to the project 🤝',
  INVITATION_DECLINED: 'Invitation declined',
  INVITATION_CANCELLED: 'Invitation cancelled successfully ❌',

  // Task Management
  TASK_CREATED: 'Task created successfully! Let\'s get it done 📝',
  TASK_UPDATED: 'Task updated successfully ✏️',
  TASK_DELETED: 'Task deleted successfully 🗑️',
  TASK_COMPLETED: 'Great job! Task completed successfully ✅',
  TASK_REOPENED: 'Task reopened successfully 🔄',
  TASK_ASSIGNED: 'Task assigned successfully 👤',
  TASK_UNASSIGNED: 'Task unassigned successfully ➖',

  // Task Status & Priority
  TASK_STATUS_UPDATED: 'Task status updated successfully 🔄',
  TASK_PRIORITY_UPDATED: 'Task priority updated successfully ⚡',
  TASK_MOVED: 'Task moved successfully 📁',
  TASK_DUPLICATED: 'Task duplicated successfully 📋',
  BULK_TASKS_UPDATED: 'Tasks updated successfully in bulk ⚡',
  BULK_TASKS_DELETED: 'Tasks deleted successfully in bulk 🗑️',

  // Comments & Communication
  COMMENT_ADDED: 'Comment added successfully 💬',
  COMMENT_UPDATED: 'Comment updated successfully ✏️',
  COMMENT_DELETED: 'Comment deleted successfully 🗑️',
  REPLY_ADDED: 'Reply added successfully 💭',
  MENTION_SENT: 'Team member mentioned successfully 🔔',

  // Categories & Labels
  CATEGORY_CREATED: 'Category created successfully 🏷️',
  CATEGORY_UPDATED: 'Category updated successfully ✏️',
  CATEGORY_DELETED: 'Category deleted successfully 🗑️',
  LABEL_ADDED: 'Label added successfully 🏷️',
  LABEL_REMOVED: 'Label removed successfully ➖',

  // File & Attachment Management
  FILE_UPLOADED: 'File uploaded successfully! 📎',
  FILE_DELETED: 'File deleted successfully 🗑️',
  FILES_UPLOADED: 'Files uploaded successfully! 📁',
  ATTACHMENT_ADDED: 'Attachment added successfully 📎',
  ATTACHMENT_REMOVED: 'Attachment removed successfully ➖',

  // Time Tracking & Reporting
  TIME_LOGGED: 'Time logged successfully ⏰',
  TIME_UPDATED: 'Time entry updated successfully ✏️',
  TIME_DELETED: 'Time entry deleted successfully 🗑️',
  TIMESHEET_EXPORTED: 'Timesheet exported successfully! 📊',
  REPORT_GENERATED: 'Report generated successfully! 📈',

  // Notifications & Communication
  EMAIL_SENT: 'Email notification sent successfully! 📧',
  NOTIFICATION_SENT: 'Notification sent successfully! 🔔',
  NOTIFICATION_READ: 'Notification marked as read ✅',
  NOTIFICATIONS_CLEARED: 'All notifications cleared successfully 🧹',
  REMINDER_SET: 'Reminder set successfully! ⏰',
  REMINDER_DELETED: 'Reminder deleted successfully 🗑️',

  // Search & Filtering
  SEARCH_COMPLETED: 'Search completed successfully 🔍',
  FILTER_APPLIED: 'Filter applied successfully 🔽',
  FILTER_SAVED: 'Filter saved successfully 💾',
  FILTER_DELETED: 'Filter deleted successfully 🗑️',

  // Import & Export
  DATA_IMPORTED: 'Data imported successfully! 📥',
  DATA_EXPORTED: 'Data exported successfully! 📤',
  BACKUP_CREATED: 'Backup created successfully! 💾',
  BACKUP_RESTORED: 'Backup restored successfully! 🔄',

  // API & Integration
  API_CONNECTED: 'API integration successful! 🔗',
  API_DISCONNECTED: 'API disconnected successfully 🔌',
  WEBHOOK_CREATED: 'Webhook created successfully! 🪝',
  WEBHOOK_DELETED: 'Webhook deleted successfully 🗑️',
  SYNC_COMPLETED: 'Data sync completed successfully! 🔄',

  // General Operations
  OPERATION_SUCCESSFUL: 'Operation completed successfully! ✅',
  CHANGES_SAVED: 'Changes saved successfully! 💾',
  ACTION_COMPLETED: 'Action completed successfully ✅',
  REQUEST_PROCESSED: 'Request processed successfully ⚡',

  // Dashboard & Analytics
  DASHBOARD_UPDATED: 'Dashboard updated successfully! 📊',
  WIDGET_ADDED: 'Widget added successfully! 📊',
  WIDGET_REMOVED: 'Widget removed successfully ➖',
  ANALYTICS_REFRESHED: 'Analytics data refreshed! 📈',

  // Templates & Automation
  TEMPLATE_CREATED: 'Template created successfully! 📋',
  TEMPLATE_APPLIED: 'Template applied successfully! ✅',
  AUTOMATION_CREATED: 'Automation created successfully! 🤖',
  AUTOMATION_TRIGGERED: 'Automation triggered successfully! ⚡',

  // Team & Workspace
  WORKSPACE_CREATED: 'Workspace created successfully! 🏢',
  WORKSPACE_UPDATED: 'Workspace updated successfully ✏️',
  TEAM_CREATED: 'Team created successfully! 👥',
  TEAM_UPDATED: 'Team updated successfully ✏️',

  // Calendar & Scheduling
  EVENT_CREATED: 'Event created successfully! 📅',
  EVENT_UPDATED: 'Event updated successfully ✏️',
  EVENT_DELETED: 'Event deleted successfully 🗑️',
  MEETING_SCHEDULED: 'Meeting scheduled successfully! 🤝',

  // Mobile & Desktop
  APP_SYNCED: 'App synced successfully! 📱',
  OFFLINE_DATA_SYNCED: 'Offline data synced successfully! 🔄',

  // Security & Privacy
  SECURITY_UPDATED: 'Security settings updated successfully! 🔒',
  TWO_FACTOR_ENABLED: 'Two-factor authentication enabled! 🔐',
  TWO_FACTOR_DISABLED: 'Two-factor authentication disabled 🔓',
  SESSION_REFRESHED: 'Session refreshed successfully ✅',

  // Billing & Subscription (if applicable)
  PLAN_UPGRADED: 'Plan upgraded successfully! Welcome to premium! 🌟',
  PLAN_DOWNGRADED: 'Plan changed successfully ⬇️',
  PAYMENT_PROCESSED: 'Payment processed successfully! 💳',
  SUBSCRIPTION_CANCELLED: 'Subscription cancelled successfully ❌'
};


// Task & Project Enums
export const TASK_STATUS = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
};

export const TASK_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent'
};

export const PROJECT_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ARCHIVED: 'archived',
  ON_HOLD: 'on_hold'
};

// File Upload Configuration
export const UPLOAD_CONFIG = {
  // File size limits
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB in bytes
  MAX_FILES_PER_REQUEST: 10,       // Maximum files per upload request
  MAX_TOTAL_SIZE: 50 * 1024 * 1024, // 50MB total per request

  // Allowed file types
  ALLOWED_TYPES: {
    IMAGES: [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml'
    ],
    DOCUMENTS: [
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
      'application/rtf'
    ],
    ARCHIVES: [
      'application/zip',
      'application/x-rar-compressed',
      'application/x-7z-compressed',
      'application/gzip'
    ],
    MEDIA: [
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'video/mp4',
      'video/mpeg',
      'video/quicktime',
      'video/x-msvideo' // .avi
    ],
    CODE: [
      'text/javascript',
      'text/html',
      'text/css',
      'application/json',
      'text/xml',
      'application/xml'
    ]
  },

  // File extensions mapping
  EXTENSIONS: {
    // Images
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',

    // Documents
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
    '.csv': 'text/csv',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.rtf': 'application/rtf',

    // Archives
    '.zip': 'application/zip',
    '.rar': 'application/x-rar-compressed',
    '.7z': 'application/x-7z-compressed',
    '.gz': 'application/gzip',

    // Media
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.mp4': 'video/mp4',
    '.mpeg': 'video/mpeg',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',

    // Code
    '.js': 'text/javascript',
    '.html': 'text/html',
    '.css': 'text/css',
    '.json': 'application/json',
    '.xml': 'text/xml'
  },

  // Storage paths
  PATHS: {
    BASE: process.env.UPLOAD_PATH || './uploads',
    TEMP: './uploads/temp',
    AVATARS: './uploads/avatars',
    ATTACHMENTS: './uploads/attachments',
    PROJECTS: './uploads/projects',
    TASKS: './uploads/tasks',
    DOCUMENTS: './uploads/documents',
    IMAGES: './uploads/images'
  },

  // Upload categories for task management
  CATEGORIES: {
    AVATAR: 'avatar',
    TASK_ATTACHMENT: 'task_attachment',
    PROJECT_FILE: 'project_file',
    DOCUMENT: 'document',
    IMAGE: 'image',
    MEDIA: 'media',
    ARCHIVE: 'archive',
    OTHER: 'other'
  },

  // File naming
  NAMING: {
    STRATEGY: 'timestamp_random', // timestamp, uuid, original, timestamp_random
    PRESERVE_EXTENSION: true,
    LOWERCASE_EXTENSION: true,
    MAX_FILENAME_LENGTH: 255,
    SANITIZE_FILENAME: true
  },

  // Image processing (if using image processing library)
  IMAGE_PROCESSING: {
    GENERATE_THUMBNAILS: true,
    THUMBNAIL_SIZES: [
      { name: 'small', width: 150, height: 150 },
      { name: 'medium', width: 300, height: 300 },
      { name: 'large', width: 800, height: 600 }
    ],
    OPTIMIZE_IMAGES: true,
    MAX_IMAGE_DIMENSION: 2048, // Max width or height in pixels
    JPEG_QUALITY: 85,
    PNG_COMPRESSION_LEVEL: 6
  },

  // Security settings
  SECURITY: {
    SCAN_FILES: true,           // Enable virus scanning if available
    CHECK_FILE_HEADERS: true,   // Verify file type from headers
    QUARANTINE_SUSPICIOUS: true,
    ALLOWED_ORIGINS: [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:5173',
      process.env.FRONTEND_URL
    ].filter(Boolean)
  },

  // Upload validation rules
  VALIDATION: {
    REQUIRE_AUTHENTICATION: true,
    CHECK_USER_PERMISSIONS: true,
    RATE_LIMIT: {
      WINDOW_MS: 15 * 60 * 1000, // 15 minutes
      MAX_UPLOADS: 50,            // Max uploads per window
      MAX_SIZE_PER_WINDOW: 100 * 1024 * 1024 // 100MB per window
    }
  },

  // Cloud storage settings (if using cloud storage)
  CLOUD_STORAGE: {
    PROVIDER: process.env.CLOUD_STORAGE_PROVIDER || 'local', // local, aws, cloudinary, google

    // AWS S3 Configuration
    AWS: {
      BUCKET: process.env.AWS_S3_BUCKET,
      REGION: process.env.AWS_REGION || 'us-east-1',
      ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
      ACL: process.env.AWS_S3_ACL || 'private',
      SIGNED_URL_EXPIRES: 3600 // 1 hour
    },

    // Cloudinary Configuration
    CLOUDINARY: {
      CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      API_KEY: process.env.CLOUDINARY_API_KEY,
      API_SECRET: process.env.CLOUDINARY_API_SECRET,
      FOLDER: 'task-manager'
    },

    // Google Cloud Storage
    GOOGLE_CLOUD: {
      PROJECT_ID: process.env.GOOGLE_CLOUD_PROJECT_ID,
      KEY_FILE: process.env.GOOGLE_CLOUD_KEY_FILE,
      BUCKET: process.env.GOOGLE_CLOUD_BUCKET
    }
  },

  // Cleanup settings
  CLEANUP: {
    ENABLE_AUTO_CLEANUP: true,
    TEMP_FILE_TTL: 24 * 60 * 60 * 1000, // 24 hours for temp files
    ORPHANED_FILE_TTL: 7 * 24 * 60 * 60 * 1000, // 7 days for orphaned files
    CLEANUP_SCHEDULE: '0 2 * * *' // Run at 2 AM daily (cron format)
  },

  // Error messages for uploads
  ERRORS: {
    FILE_TOO_LARGE: 'File size exceeds maximum limit',
    INVALID_FILE_TYPE: 'File type not allowed',
    TOO_MANY_FILES: 'Too many files in request',
    TOTAL_SIZE_EXCEEDED: 'Total upload size exceeds limit',
    FILENAME_TOO_LONG: 'Filename is too long',
    INVALID_FILENAME: 'Invalid filename characters',
    UPLOAD_FAILED: 'File upload failed',
    VIRUS_DETECTED: 'File rejected due to security scan',
    PERMISSION_DENIED: 'Permission denied for file upload',
    QUOTA_EXCEEDED: 'Upload quota exceeded'
  }
};

// Helper function to get all allowed file types as a flat array
export const getAllowedFileTypes = () => {
  return [
    ...UPLOAD_CONFIG.ALLOWED_TYPES.IMAGES,
    ...UPLOAD_CONFIG.ALLOWED_TYPES.DOCUMENTS,
    ...UPLOAD_CONFIG.ALLOWED_TYPES.ARCHIVES,
    ...UPLOAD_CONFIG.ALLOWED_TYPES.MEDIA,
    ...UPLOAD_CONFIG.ALLOWED_TYPES.CODE
  ];
};

// Helper function to check if file type is allowed
export const isFileTypeAllowed = (mimeType) => {
  const allowedTypes = getAllowedFileTypes();
  return allowedTypes.includes(mimeType);
};

// Helper function to get file category from MIME type
export const getFileCategory = (mimeType) => {
  const { ALLOWED_TYPES, CATEGORIES } = UPLOAD_CONFIG;

  if (ALLOWED_TYPES.IMAGES.includes(mimeType)) {
    return CATEGORIES.IMAGE;
  }
  if (ALLOWED_TYPES.DOCUMENTS.includes(mimeType)) {
    return CATEGORIES.DOCUMENT;
  }
  if (ALLOWED_TYPES.ARCHIVES.includes(mimeType)) {
    return CATEGORIES.ARCHIVE;
  }
  if (ALLOWED_TYPES.MEDIA.includes(mimeType)) {
    return CATEGORIES.MEDIA;
  }
  if (ALLOWED_TYPES.CODE.includes(mimeType)) {
    return CATEGORIES.OTHER;
  }

  return CATEGORIES.OTHER;
};

// Helper function to format file size
export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};
