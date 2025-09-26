import { v2 as cloudinary } from 'cloudinary';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import crypto from 'crypto';
import { createBadRequestError, createInternalServerError } from '../utils/apiError.js';

// Cloudinary configuration
const CLOUDINARY_CONFIG = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
  secure: true,

  maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 50 * 1024 * 1024, // 50MB

  // Comprehensive file type support
  allowedTypes: [
    // Images
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'image/bmp', 'image/tiff', 'image/avif',
    // Documents
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain', 'text/csv', 'text/rtf',
    // Archives
    'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed',
    // Video
    'video/mp4', 'video/mpeg', 'video/quicktime', 'video/avi', 'video/wmv',
    'video/webm', 'video/mov', 'video/flv',
    // Audio
    'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/aac', 'audio/flac'
  ],

  // Optimized transformation presets
  transformations: {
    thumbnail: {
      width: 300,
      height: 300,
      crop: 'fill',
      gravity: 'face',
      quality: 'auto:good',
      format: 'webp'
    },
    medium: {
      width: 800,
      height: 600,
      crop: 'limit',
      quality: 'auto:good',
      format: 'webp'
    },
    large: {
      width: 1200,
      height: 900,
      crop: 'limit',
      quality: 'auto:good',
      format: 'webp'
    },
    avatar: {
      width: 150,
      height: 150,
      crop: 'fill',
      gravity: 'face',
      radius: 'max',
      quality: 'auto:good',
      format: 'webp'
    }
  },

  // Organized folder structure
  folders: {
    avatars: 'task-manager/avatars',
    taskAttachments: 'task-manager/tasks',
    projectFiles: 'task-manager/projects',
    documents: 'task-manager/documents',
    images: 'task-manager/images',
    videos: 'task-manager/videos',
    audio: 'task-manager/audio',
    general: 'task-manager/general'
  }
};

class FileService {
  constructor() {
    this.config = CLOUDINARY_CONFIG;
    this.initializeCloudinary();
  }


  initializeCloudinary() {
    if (!this.config.cloudName || !this.config.apiKey || !this.config.apiSecret) {
      throw new Error('Cloudinary configuration missing. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET');
    }

    cloudinary.config({
      cloud_name: this.config.cloudName,
      api_key: this.config.apiKey,
      api_secret: this.config.apiSecret,
      secure: this.config.secure
    });

    console.log('✅ Cloudinary initialized successfully');
  }


  async uploadFile(file, folder = 'general', options = {}) {
    try {
      this.validateFile(file);

      const fileType = this.getFileType(file.mimetype);
      const folderPath = this.config.folders[folder] || this.config.folders.general;
      const publicId = this.generatePublicId(file.originalname, folderPath);

      let uploadResult;

      // Route to appropriate upload method based on file type
      if (fileType === 'image') {
        uploadResult = await this.uploadImage(file, folderPath, publicId, options);
      } else if (fileType === 'video') {
        uploadResult = await this.uploadVideo(file, folderPath, publicId, options);
      } else {
        uploadResult = await this.uploadDocument(file, folderPath, publicId, options);
      }

      return {
        ...uploadResult,
        fileType,
        uploadedAt: new Date(),
        metadata: this.extractFileMetadata(file, uploadResult)
      };

    } catch (error) {
      console.error('❌ File upload error:', error);
      throw createInternalServerError(`File upload failed: ${error.message}`);
    }
  }


  async uploadImage(file, folderPath, publicId, options = {}) {
    const {
      generateThumbnail = true,
      generateMedium = true,
      generateLarge = false,
      isAvatar = false
    } = options;

    try {
      const uploadOptions = {
        public_id: publicId,
        folder: folderPath,
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
        use_filename: true,
        // Cloudinary AI optimizations
        quality: 'auto:good',
        fetch_format: 'auto',
        eager: [],
        // AI background removal for avatars
        ...(isAvatar && { background_removal: 'cloudinary_ai' })
      };

      // Add eager transformations for instant availability
      if (generateThumbnail) {
        uploadOptions.eager.push(this.config.transformations.thumbnail);
      }

      if (generateMedium) {
        uploadOptions.eager.push(this.config.transformations.medium);
      }

      if (generateLarge) {
        uploadOptions.eager.push(this.config.transformations.large);
      }

      if (isAvatar) {
        uploadOptions.eager.push(this.config.transformations.avatar);
      }

      // Upload to Cloudinary
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          uploadOptions,
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        ).end(file.buffer);
      });

      // Generate variant URLs
      const variants = this.generateImageVariants(result.public_id, {
        generateThumbnail,
        generateMedium,
        generateLarge,
        isAvatar
      });

      return {
        publicId: result.public_id,
        version: result.version,
        filename: result.original_filename || file.originalname,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: result.bytes,
        width: result.width,
        height: result.height,
        format: result.format,
        url: result.secure_url,
        variants,
        cloudinaryData: {
          signature: result.signature,
          resourceType: result.resource_type,
          createdAt: result.created_at,
          etag: result.etag
        }
      };

    } catch (error) {
      console.error('❌ Image upload failed:', error);
      throw createInternalServerError(`Image upload failed: ${error.message}`);
    }
  }


  async uploadVideo(file, folderPath, publicId, options = {}) {
    const {
      generateThumbnail = true,
      quality = 'auto:good'
    } = options;

    try {
      const uploadOptions = {
        public_id: publicId,
        folder: folderPath,
        resource_type: 'video',
        overwrite: false,
        unique_filename: false,
        use_filename: true,
        quality,
        eager: []
      };

      // Generate video thumbnail
      if (generateThumbnail) {
        uploadOptions.eager.push({
          width: 400,
          height: 300,
          crop: 'fill',
          quality: 'auto:good',
          format: 'jpg'
        });
      }

      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          uploadOptions,
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        ).end(file.buffer);
      });

      return {
        publicId: result.public_id,
        version: result.version,
        filename: result.original_filename || file.originalname,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: result.bytes,
        duration: result.duration,
        width: result.width,
        height: result.height,
        format: result.format,
        url: result.secure_url,
        thumbnailUrl: generateThumbnail ?
          cloudinary.url(result.public_id, {
            resource_type: 'video',
            format: 'jpg',
            transformation: [{ width: 400, height: 300, crop: 'fill' }]
          }) : null,
        cloudinaryData: {
          signature: result.signature,
          resourceType: result.resource_type,
          createdAt: result.created_at
        }
      };

    } catch (error) {
      console.error('❌ Video upload failed:', error);
      throw createInternalServerError(`Video upload failed: ${error.message}`);
    }
  }


  async uploadDocument(file, folderPath, publicId, options = {}) {
    try {
      const uploadOptions = {
        public_id: publicId,
        folder: folderPath,
        resource_type: 'raw',
        overwrite: false,
        unique_filename: false,
        use_filename: true
      };

      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          uploadOptions,
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        ).end(file.buffer);
      });

      return {
        publicId: result.public_id,
        version: result.version,
        filename: result.original_filename || file.originalname,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: result.bytes,
        format: result.format,
        url: result.secure_url,
        cloudinaryData: {
          signature: result.signature,
          resourceType: result.resource_type,
          createdAt: result.created_at
        }
      };

    } catch (error) {
      console.error('❌ Document upload failed:', error);
      throw createInternalServerError(`Document upload failed: ${error.message}`);
    }
  }


  async deleteFile(publicId, resourceType = 'image') {
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType
      });

      const success = result.result === 'ok';
      if (success) {
        console.log(`✅ File deleted successfully: ${publicId}`);
      } else {
        console.warn(`⚠️ File deletion failed: ${publicId}`, result);
      }

      return success;
    } catch (error) {
      console.error('❌ File deletion error:', error);
      return false;
    }
  }


  async deleteMultipleFiles(publicIds, resourceType = 'image') {
    if (!Array.isArray(publicIds) || publicIds.length === 0) {
      throw createBadRequestError('Public IDs array is required');
    }

    try {
      const result = await cloudinary.api.delete_resources(publicIds, {
        resource_type: resourceType
      });

      const deleted = Object.keys(result.deleted).length;
      const failed = Object.keys(result.not_found || {}).length;

      console.log(`✅ Bulk deletion completed: ${deleted} deleted, ${failed} failed`);

      return {
        deleted,
        failed,
        results: result
      };
    } catch (error) {
      console.error('❌ Bulk deletion error:', error);
      throw createInternalServerError(`Bulk deletion failed: ${error.message}`);
    }
  }


  async getFileInfo(publicId, resourceType = 'image') {
    try {
      const result = await cloudinary.api.resource(publicId, {
        resource_type: resourceType
      });

      return {
        exists: true,
        publicId: result.public_id,
        version: result.version,
        format: result.format,
        size: result.bytes,
        width: result.width,
        height: result.height,
        url: result.secure_url,
        createdAt: result.created_at,
        uploadedAt: result.uploaded_at
      };
    } catch (error) {
      if (error.http_code === 404) {
        return { exists: false };
      }
      console.error('❌ Error getting file info:', error);
      throw createInternalServerError(`Failed to get file info: ${error.message}`);
    }
  }


  generateTransformationUrl(publicId, transformation = {}) {
    return cloudinary.url(publicId, {
      secure: true,
      ...transformation
    });
  }


  generateImageVariants(publicId, options = {}) {
    const {
      generateThumbnail = true,
      generateMedium = true,
      generateLarge = false,
      isAvatar = false
    } = options;

    const variants = {};

    if (generateThumbnail) {
      variants.thumbnail = cloudinary.url(publicId, {
        secure: true,
        ...this.config.transformations.thumbnail
      });
    }

    if (generateMedium) {
      variants.medium = cloudinary.url(publicId, {
        secure: true,
        ...this.config.transformations.medium
      });
    }

    if (generateLarge) {
      variants.large = cloudinary.url(publicId, {
        secure: true,
        ...this.config.transformations.large
      });
    }

    if (isAvatar) {
      variants.avatar = cloudinary.url(publicId, {
        secure: true,
        ...this.config.transformations.avatar
      });
    }

    return variants;
  }


  async uploadMultipleFiles(files, folder = 'general', options = {}) {
    const { maxFiles = 10 } = options;

    if (!Array.isArray(files)) {
      throw createBadRequestError('Files must be an array');
    }

    if (files.length === 0) {
      throw createBadRequestError('No files provided');
    }

    if (files.length > maxFiles) {
      throw createBadRequestError(`Cannot upload more than ${maxFiles} files at once`);
    }

    const results = [];
    const errors = [];

    // Process files in parallel for better performance
    const uploadPromises = files.map(async (file, index) => {
      try {
        const result = await this.uploadFile(file, folder, options);
        results.push({ index, result });
      } catch (error) {
        errors.push({
          index,
          filename: file.originalname,
          error: error.message
        });
      }
    });

    await Promise.allSettled(uploadPromises);

    return {
      successful: results.sort((a, b) => a.index - b.index).map(r => r.result),
      failed: errors,
      totalUploaded: results.length,
      totalFailed: errors.length
    };
  }


  async getStorageStats() {
    try {
      const [usage, resources] = await Promise.all([
        cloudinary.api.usage(),
        cloudinary.api.resources({
          resource_type: 'image',
          max_results: 1
        })
      ]);

      return {
        provider: 'cloudinary',
        usage: {
          credits: usage.credits,
          usedCredits: usage.credits_used,
          limit: usage.credits_limit,
          storage: usage.storage,
          bandwidth: usage.bandwidth
        },
        resources: {
          totalCount: resources.total_count
        },
        supported: true
      };
    } catch (error) {
      console.error('❌ Error getting storage stats:', error);
      return {
        provider: 'cloudinary',
        error: error.message,
        supported: false
      };
    }
  }


  async searchFiles(expression, options = {}) {
    const {
      maxResults = 20,
      resourceType = 'image',
      sortBy = [{ created_at: 'desc' }]
    } = options;

    try {
      const result = await cloudinary.search
        .expression(expression)
        .sort_by(...sortBy)
        .max_results(maxResults)
        .with_field('context')
        .with_field('tags')
        .execute();

      return {
        totalCount: result.total_count,
        resources: result.resources.map(resource => ({
          publicId: resource.public_id,
          format: resource.format,
          version: resource.version,
          size: resource.bytes,
          width: resource.width,
          height: resource.height,
          url: resource.secure_url,
          createdAt: resource.created_at,
          tags: resource.tags || []
        }))
      };
    } catch (error) {
      console.error('❌ Search error:', error);
      throw createInternalServerError(`Search failed: ${error.message}`);
    }
  }


  validateFile(file) {
    if (!file) {
      throw createBadRequestError('No file provided');
    }

    if (!file.buffer) {
      throw createBadRequestError('Invalid file object - missing buffer');
    }

    const fileSize = file.buffer.length;
    if (fileSize > this.config.maxFileSize) {
      throw createBadRequestError(
        `File size exceeds limit of ${Math.round(this.config.maxFileSize / (1024 * 1024))}MB`
      );
    }

    if (file.mimetype && this.config.allowedTypes.length > 0) {
      if (!this.config.allowedTypes.includes(file.mimetype)) {
        throw createBadRequestError(`File type ${file.mimetype} is not allowed`);
      }
    }

    if (fileSize === 0) {
      throw createBadRequestError('Cannot upload empty file');
    }

    console.log(`✅ File validation passed: ${file.originalname} (${fileSize} bytes)`);
  }


  generatePublicId(originalName, folderPath) {
    const timestamp = Date.now();
    const random = crypto.randomBytes(4).toString('hex');
    const uuid = uuidv4().split('-')[0];

    const baseName = path.parse(originalName).name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 20);

    return `${folderPath}/${baseName}-${timestamp}-${uuid}`;
  }


  getFileType(mimetype) {
    if (!mimetype) return 'unknown';

    if (mimetype.startsWith('image/')) return 'image';
    if (mimetype.startsWith('video/')) return 'video';
    if (mimetype.startsWith('audio/')) return 'audio';
    if (mimetype.includes('pdf')) return 'pdf';
    if (mimetype.includes('word') || mimetype.includes('document')) return 'document';
    if (mimetype.includes('excel') || mimetype.includes('spreadsheet')) return 'spreadsheet';
    if (mimetype.includes('powerpoint') || mimetype.includes('presentation')) return 'presentation';
    if (mimetype.includes('zip') || mimetype.includes('compressed')) return 'archive';
    if (mimetype.startsWith('text/')) return 'text';

    return 'other';
  }


  extractFileMetadata(file, uploadResult) {
    return {
      originalName: file.originalname,
      mimetype: file.mimetype,
      size: uploadResult.size,
      format: uploadResult.format,
      cloudinary: {
        publicId: uploadResult.publicId,
        version: uploadResult.version,
        signature: uploadResult.cloudinaryData?.signature,
        createdAt: uploadResult.cloudinaryData?.createdAt
      }
    };
  }


  async cleanupOldFiles(options = {}) {
    const {
      olderThan = 30, // days
      tag = null,
      prefix = null,
      resourceType = 'image',
      dryRun = false
    } = options;

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThan);
      const cutoffTimestamp = Math.floor(cutoffDate.getTime() / 1000);

      let expression = `created_at<${cutoffTimestamp}`;

      if (tag) {
        expression += ` AND tags:${tag}`;
      }

      if (prefix) {
        expression += ` AND public_id:${prefix}*`;
      }

      const searchResult = await cloudinary.search
        .expression(expression)
        .max_results(500)
        .execute();

      if (dryRun) {
        return {
          dryRun: true,
          foundFiles: searchResult.total_count,
          files: searchResult.resources.map(r => r.public_id)
        };
      }

      if (searchResult.resources.length === 0) {
        return { cleaned: 0, errors: 0, message: 'No files found for cleanup' };
      }

      const publicIds = searchResult.resources.map(r => r.public_id);
      const deleteResult = await this.deleteMultipleFiles(publicIds, resourceType);

      console.log(`🧹 Cleanup completed: ${deleteResult.deleted} files cleaned`);

      return {
        cleaned: deleteResult.deleted,
        errors: deleteResult.failed,
        totalFound: searchResult.total_count
      };

    } catch (error) {
      console.error('❌ Cleanup failed:', error);
      return {
        cleaned: 0,
        errors: 1,
        error: error.message
      };
    }
  }
}

export default new FileService();
