import mongoose from 'mongoose';
import { PROJECT_STATUS, TASK_PRIORITY } from '../constants.js';

const { Schema } = mongoose;

const projectSchema = new Schema({
  // Basic Information
  name: {
    type: String,
    required: [true, 'Project name is required'],
    trim: true,
    maxlength: [100, 'Project name cannot exceed 100 characters']
  },

  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Project description cannot exceed 500 characters']
  },

  // Project Ownership
  owner: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Project owner is required']
  },

  // Team Members
  members: [{
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member', 'viewer'],
      default: 'member'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Project Status & Priority
  status: {
    type: String,
    enum: Object.values(PROJECT_STATUS),
    default: PROJECT_STATUS.ACTIVE
  },

  priority: {
    type: String,
    enum: Object.values(TASK_PRIORITY),
    default: TASK_PRIORITY.MEDIUM
  },

  // Project Timeline
  startDate: {
    type: Date,
    default: Date.now
  },

  endDate: {
    type: Date,
    validate: {
      validator: function(endDate) {
        return !endDate || !this.startDate || endDate > this.startDate;
      },
      message: 'End date must be after start date'
    }
  },

  // Project Metadata
  color: {
    type: String,
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color'],
    default: '#3498db'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual populate for tasks
projectSchema.virtual('tasks', {
  ref: 'Task',
  localField: '_id',
  foreignField: 'project'
});

// Indexes
projectSchema.index({ owner: 1 });
projectSchema.index({ 'members.user': 1 });
projectSchema.index({ status: 1 });

// Instance methods
projectSchema.methods.isMember = function(userId) {
  return this.members.some(
    member => member.user.toString() === userId.toString()
  );
};

projectSchema.methods.addMember = function(userId, role = 'member') {
  if (this.isMember(userId)) {
    throw new Error('User is already a member of this project');
  }

  this.members.push({
    user: userId,
    role: role,
    joinedAt: new Date()
  });

  return this.save();
};

const Project = mongoose.model('Project', projectSchema);

export default Project;
