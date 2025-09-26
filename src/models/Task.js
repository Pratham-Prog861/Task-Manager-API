import mongoose from 'mongoose';
import { TASK_STATUS, TASK_PRIORITY } from '../constants.js';

const { Schema } = mongoose;

const taskSchema = new Schema({
  // Basic Information
  title: {
    type: String,
    required: [true, 'Task title is required'],
    trim: true,
    maxlength: [200, 'Task title cannot exceed 200 characters']
  },

  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Task description cannot exceed 1000 characters']
  },

  // Task Ownership & Assignment
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Task creator is required']
  },

  assignedTo: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  // Task Organization
  project: {
    type: Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Task must belong to a project']
  },

  category: {
    type: Schema.Types.ObjectId,
    ref: 'Category',
    default: null
  },

  // Task Properties
  status: {
    type: String,
    enum: Object.values(TASK_STATUS),
    default: TASK_STATUS.TODO
  },

  priority: {
    type: String,
    enum: Object.values(TASK_PRIORITY),
    default: TASK_PRIORITY.MEDIUM
  },

  // Task Timeline
  dueDate: {
    type: Date,
    validate: {
      validator: function(dueDate) {
        return !dueDate || dueDate > new Date();
      },
      message: 'Due date must be in the future'
    }
  },

  completedAt: {
    type: Date,
    default: null
  },

  // Task Progress
  progress: {
    type: Number,
    min: [0, 'Progress cannot be less than 0%'],
    max: [100, 'Progress cannot exceed 100%'],
    default: 0
  },

  // Task Attachments
  attachments: [{
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    mimetype: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true
    },
    path: {
      type: String,
      required: true
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for checking if task is overdue
taskSchema.virtual('isOverdue').get(function() {
  return this.dueDate &&
         this.dueDate < new Date() &&
         this.status !== TASK_STATUS.COMPLETED &&
         this.status !== TASK_STATUS.CANCELLED;
});

// Virtual populate for comments
taskSchema.virtual('comments', {
  ref: 'Comment',
  localField: '_id',
  foreignField: 'task'
});

// Indexes
taskSchema.index({ project: 1 });
taskSchema.index({ assignedTo: 1 });
taskSchema.index({ createdBy: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ dueDate: 1 });

// Pre-save middleware
taskSchema.pre('save', function(next) {
  if (this.isModified('status') && this.status === TASK_STATUS.COMPLETED) {
    this.completedAt = new Date();
    this.progress = 100;
  }
  next();
});

const Task = mongoose.model('Task', taskSchema);

export default Task;
