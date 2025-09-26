import mongoose from 'mongoose';

const { Schema } = mongoose;

const commentSchema = new Schema({
  // Comment Content
  content: {
    type: String,
    required: [true, 'Comment content is required'],
    trim: true,
    maxlength: [1000, 'Comment cannot exceed 1000 characters']
  },

  // Comment Author
  author: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Comment author is required']
  },

  // Comment Target
  task: {
    type: Schema.Types.ObjectId,
    ref: 'Task',
    required: [true, 'Comment must be associated with a task']
  },

  // Comment Thread (for replies)
  parentComment: {
    type: Schema.Types.ObjectId,
    ref: 'Comment',
    default: null
  },

  // Comment Reactions
  likes: [{
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    likedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Comment Status
  isDeleted: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for like count
commentSchema.virtual('likeCount').get(function() {
  return this.likes ? this.likes.length : 0;
});

// Indexes
commentSchema.index({ task: 1 });
commentSchema.index({ author: 1 });

// Instance method to toggle like
commentSchema.methods.toggleLike = function(userId) {
  const existingLike = this.likes.find(
    like => like.user.toString() === userId.toString()
  );

  if (existingLike) {
    this.likes = this.likes.filter(
      like => like.user.toString() !== userId.toString()
    );
  } else {
    this.likes.push({
      user: userId,
      likedAt: new Date()
    });
  }

  return this.save();
};

const Comment = mongoose.model('Comment', commentSchema);

export default Comment;
