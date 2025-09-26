import mongoose from 'mongoose';

const { Schema } = mongoose;

const categorySchema = new Schema({
  // Basic Information
  name: {
    type: String,
    required: [true, 'Category name is required'],
    trim: true,
    maxlength: [50, 'Category name cannot exceed 50 characters']
  },

  description: {
    type: String,
    trim: true,
    maxlength: [200, 'Category description cannot exceed 200 characters']
  },

  // Category Ownership
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Category creator is required']
  },

  // Category Organization
  project: {
    type: Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Category must belong to a project']
  },

  // Category Appearance
  color: {
    type: String,
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color'],
    default: '#6c757d'
  },

  // Category Settings
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual populate for tasks
categorySchema.virtual('tasks', {
  ref: 'Task',
  localField: '_id',
  foreignField: 'category'
});

// Indexes
categorySchema.index({ project: 1 });
categorySchema.index({ project: 1, name: 1 }, { unique: true }); // Unique name per project

const Category = mongoose.model('Category', categorySchema);

export default Category;
