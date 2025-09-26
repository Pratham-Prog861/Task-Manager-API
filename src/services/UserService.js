import User from '../models/User.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import {
  createNotFoundError,
  createConflictError
} from '../utils/apiError.js';

class UserService {

  async getAllUsers(options = {}) {
    const {
      page = 1,
      limit = 20,
      search = '',
      role = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = options;

    const skip = (page - 1) * limit;
    const filter = { isActive: true };

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    if (role) filter.role = role;

    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const users = await User.find(filter)
      .select('-password')
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const totalUsers = await User.countDocuments(filter);

    return {
      users,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalUsers / limit),
        totalItems: totalUsers,
        hasNextPage: page < Math.ceil(totalUsers / limit),
        hasPrevPage: page > 1
      }
    };
  }


  async getUserById(userId) {
    const user = await User.findById(userId).select('-password');

    if (!user) {
      throw createNotFoundError('User not found');
    }

    return user;
  }


  async updateProfile(userId, updateData) {
    const allowedUpdates = ['firstName', 'lastName', 'username', 'preferences'];

    const filteredUpdates = {};
    Object.keys(updateData).forEach(key => {
      if (allowedUpdates.includes(key)) {
        filteredUpdates[key] = updateData[key];
      }
    });

    // Check username uniqueness
    if (filteredUpdates.username) {
      const existingUser = await User.findOne({
        username: filteredUpdates.username,
        _id: { $ne: userId }
      });

      if (existingUser) {
        throw createConflictError('Username already exists');
      }
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: filteredUpdates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      throw createNotFoundError('User not found');
    }

    return user;
  }


  async getUserStats(userId) {
    const user = await User.findById(userId);

    if (!user) {
      throw createNotFoundError('User not found');
    }

    // Get comprehensive user statistics
    const [
      ownedProjects,
      memberProjects,
      createdTasks,
      assignedTasks,
      completedTasks
    ] = await Promise.all([
      Project.countDocuments({ owner: userId }),
      Project.countDocuments({
        'members.user': userId,
        owner: { $ne: userId }
      }),
      Task.countDocuments({ createdBy: userId }),
      Task.countDocuments({ assignedTo: userId }),
      Task.countDocuments({
        $or: [
          { createdBy: userId },
          { assignedTo: userId }
        ],
        status: 'completed'
      })
    ]);

    const totalUserTasks = createdTasks + assignedTasks;
    const completionRate = totalUserTasks > 0
      ? Math.round((completedTasks / totalUserTasks) * 100)
      : 0;

    return {
      projects: {
        owned: ownedProjects,
        member: memberProjects,
        total: ownedProjects + memberProjects
      },
      tasks: {
        created: createdTasks,
        assigned: assignedTasks,
        completed: completedTasks,
        total: totalUserTasks,
        completionRate
      }
    };
  }


  async searchUsers(query, options = {}) {
    const { limit = 10, excludeIds = [] } = options;

    const filter = {
      isActive: true,
      _id: { $nin: excludeIds },
      $or: [
        { firstName: { $regex: query, $options: 'i' } },
        { lastName: { $regex: query, $options: 'i' } },
        { username: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } }
      ]
    };

    const users = await User.find(filter)
      .select('firstName lastName username email avatar')
      .limit(limit)
      .sort({ firstName: 1 });

    return users;
  }
}

export default new UserService();
