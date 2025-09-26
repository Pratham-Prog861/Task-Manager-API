import fetch from 'node-fetch';
import { createBadRequestError, createInternalServerError } from '../utils/apiError.js';

const ONESIGNAL_CONFIG = {
  // Get these from OneSignal dashboard → Settings → Keys & IDs
  appId: process.env.ONESIGNAL_APP_ID,
  restApiKey: process.env.ONESIGNAL_REST_API_KEY,
  userAuthKey: process.env.ONESIGNAL_USER_AUTH_KEY, // Optional

  apiUrl: 'https://onesignal.com/api/v1',

  // FREE tier limits (incredibly generous!)
  limits: {
    webPushSubscribers: 10000, // 10K web push subscribers FREE forever!
    mobilePushSubscribers: 'unlimited', // Unlimited mobile push FREE!
    emailsPerMonth: 10000, // 10K emails per month FREE
    inAppMessages: 1, // 1 active in-app message FREE
    segments: 6, // 6 segments FREE
    dataTags: 2, // 2 data tags FREE
    retryAttempts: 3,
    retryDelay: 2000
  },

  // Default settings
  defaults: {
    webPush: {
      icon: '/icon-192x192.png',
      badge: '/badge-72x72.png',
      ttl: 3600,
      priority: 10
    },
    email: {
      fromName: process.env.EMAIL_FROM_NAME || 'Task Manager',
      fromEmail: process.env.EMAIL_FROM_ADDRESS || 'noreply@taskmanager.com'
    }
  }
};

class OneSignalNotificationService {
  constructor() {
    this.config = ONESIGNAL_CONFIG;
    this.notificationCounts = {
      emails: { sent: 0, month: new Date().getMonth() },
      inApp: { active: 0 }
    };

    this.validateConfiguration();
  }

  validateConfiguration() {
    if (!this.config.appId || !this.config.restApiKey) {
      throw new Error('OneSignal App ID and REST API Key required. Get them from https://onesignal.com');
    }

    console.log('✅ OneSignal NotificationService initialized');
    console.log('📊 FREE Limits: 10K web push subscribers, unlimited mobile push, 10K emails/month');
  }


  async sendPushNotification(notificationData) {
    try {
      const {
        userIds,           // Array of OneSignal user IDs
        title,            // Notification title
        message,          // Notification body
        url = null,       // Click URL
        data = {},        // Custom data
        icon = null,      // Custom icon
        image = null,     // Large image
        priority = 'normal', // normal, high
        scheduleTime = null // Schedule for later
      } = notificationData;

      if (!title || !message) {
        throw createBadRequestError('Notification title and message required');
      }

      if (!userIds || userIds.length === 0) {
        throw createBadRequestError('User IDs required');
      }

      // Build payload
      const payload = {
        app_id: this.config.appId,
        include_player_ids: userIds,
        headings: { en: title },
        contents: { en: message },
        data: data,

        // Web push settings
        web_url: url,
        chrome_web_icon: icon || this.config.defaults.webPush.icon,
        chrome_web_image: image,
        chrome_web_badge: this.config.defaults.webPush.badge,

        // Mobile push settings
        ios_sound: 'default',
        android_sound: 'default',
        priority: priority === 'high' ? 10 : 5,
        ttl: this.config.defaults.webPush.ttl,

        // Scheduling
        send_after: scheduleTime ? new Date(scheduleTime).toISOString() : undefined
      };

      const response = await this.makeOneSignalRequest('/notifications', 'POST', payload);

      console.log(`✅ Push notification sent: ${title}`);

      return {
        success: true,
        id: response.id,
        recipients: response.recipients,
        provider: 'onesignal',
        type: 'push'
      };

    } catch (error) {
      console.error('❌ Push notification failed:', error);
      throw createInternalServerError(`Push notification failed: ${error.message}`);
    }
  }


  // Welcome notification
  async sendWelcomeNotification(user, devices = {}) {
    const { webPushId, mobilePushId } = devices;

    if (!webPushId && !mobilePushId) {
      return null;
    }

    const userIds = [webPushId, mobilePushId].filter(Boolean);

    return await this.sendPushNotification({
      userIds,
      title: '🎉 Welcome to Task Manager!',
      message: `Hi ${user.firstName}! Ready to organize your tasks and boost productivity?`,
      url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard`,
      data: {
        type: 'welcome',
        userId: user._id.toString(),
        action: 'open_dashboard'
      },
      priority: 'high'
    });
  }

  // Task assignment notification
  async sendTaskAssignmentNotification(task, assignedUser, assignedBy, devices = {}) {
    const { webPushId, mobilePushId } = devices;

    if (!webPushId && !mobilePushId) {
      throw createBadRequestError('No notification devices found');
    }

    const userIds = [webPushId, mobilePushId].filter(Boolean);
    const dueText = task.dueDate ? ` (Due: ${task.dueDate.toLocaleDateString()})` : '';

    return await this.sendPushNotification({
      userIds,
      title: '📋 New Task Assigned',
      message: `${assignedBy.fullName} assigned you: ${task.title}${dueText}`,
      url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/tasks/${task._id}`,
      data: {
        type: 'task_assignment',
        taskId: task._id.toString(),
        projectId: task.project?._id.toString(),
        assignedBy: assignedBy._id.toString(),
        priority: task.priority
      },
      priority: task.priority === 'urgent' || task.priority === 'high' ? 'high' : 'normal',
      icon: '/icons/task-assignment.png'
    });
  }

  // Task reminder notification
  async sendTaskReminderNotification(task, user, devices = {}) {
    const { webPushId, mobilePushId } = devices;

    if (!webPushId && !mobilePushId) {
      return null;
    }

    const userIds = [webPushId, mobilePushId].filter(Boolean);
    const daysUntilDue = Math.ceil((task.dueDate - new Date()) / (1000 * 60 * 60 * 24));

    let title, message, priority = 'normal';

    if (daysUntilDue < 0) {
      title = '🚨 Task Overdue!';
      message = `"${task.title}" was due ${Math.abs(daysUntilDue)} day(s) ago`;
      priority = 'high';
    } else if (daysUntilDue === 0) {
      title = '⏰ Task Due Today!';
      message = `"${task.title}" is due today`;
      priority = 'high';
    } else if (daysUntilDue === 1) {
      title = '📅 Task Due Tomorrow';
      message = `Don't forget: "${task.title}" is due tomorrow`;
      priority = 'high';
    } else {
      title = `📋 Task Reminder`;
      message = `"${task.title}" is due in ${daysUntilDue} days`;
    }

    return await this.sendPushNotification({
      userIds,
      title,
      message,
      url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/tasks/${task._id}`,
      data: {
        type: 'task_reminder',
        taskId: task._id.toString(),
        daysUntilDue,
        isOverdue: daysUntilDue < 0
      },
      priority,
      icon: daysUntilDue < 0 ? '/icons/overdue.png' : '/icons/reminder.png'
    });
  }

  // Task completion notification
  async sendTaskCompletionNotification(task, completedBy, projectMembers, devices = {}) {
    const notifications = [];

    for (const member of projectMembers) {
      if (member._id.toString() === completedBy._id.toString()) {
        continue; // Don't notify the person who completed it
      }

      const memberDevices = devices[member._id.toString()];
      if (!memberDevices?.webPushId && !memberDevices?.mobilePushId) {
        continue;
      }

      const userIds = [memberDevices.webPushId, memberDevices.mobilePushId].filter(Boolean);

      const notification = await this.sendPushNotification({
        userIds,
        title: '✅ Task Completed',
        message: `${completedBy.fullName} completed: ${task.title}`,
        url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/tasks/${task._id}`,
        data: {
          type: 'task_completion',
          taskId: task._id.toString(),
          completedBy: completedBy._id.toString()
        },
        icon: '/icons/task-completed.png'
      });

      notifications.push(notification);
    }

    return notifications;
  }

  // Project invitation notification
  async sendProjectInvitationNotification(project, invitedUser, invitedBy, invitationToken, devices = {}) {
    const { webPushId, mobilePushId } = devices;

    const invitationLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/accept-invitation?token=${invitationToken}`;

    if (webPushId || mobilePushId) {
      const userIds = [webPushId, mobilePushId].filter(Boolean);

      return await this.sendPushNotification({
        userIds,
        title: '🤝 Project Invitation',
        message: `${invitedBy.fullName} invited you to join "${project.name}"`,
        url: invitationLink,
        data: {
          type: 'project_invitation',
          projectId: project._id.toString(),
          invitedBy: invitedBy._id.toString(),
          token: invitationToken
        },
        priority: 'high',
        icon: '/icons/project-invitation.png'
      });
    }

    return null;
  }

  // Daily digest notification
  async sendDailyDigestNotification(user, digestData, devices = {}) {
    const { webPushId, mobilePushId } = devices;

    if (!webPushId && !mobilePushId) {
      return null;
    }

    const userIds = [webPushId, mobilePushId].filter(Boolean);
    const { tasksCompleted, tasksDue, overdueTasks } = digestData;

    let message = `You completed ${tasksCompleted} tasks today! `;
    if (tasksDue > 0) {
      message += `${tasksDue} tasks due today.`;
    }
    if (overdueTasks > 0) {
      message += ` ${overdueTasks} overdue tasks need attention.`;
    }

    return await this.sendPushNotification({
      userIds,
      title: `📊 Daily Summary - ${new Date().toLocaleDateString()}`,
      message: message,
      url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard`,
      data: {
        type: 'daily_digest',
        date: new Date().toISOString().split('T')[0],
        ...digestData
      },
      icon: '/icons/daily-digest.png'
    });
  }


  async createUser(userData) {
    try {
      const {
        externalUserId,   // Your app's user ID
        email = null,
        firstName = null,
        lastName = null,
        tags = {}
      } = userData;

      if (!externalUserId) {
        throw createBadRequestError('External user ID required');
      }

      const payload = {
        app_id: this.config.appId,
        identifier: externalUserId,
        email: email,
        first_name: firstName,
        last_name: lastName,
        tags: tags
      };

      const response = await this.makeOneSignalRequest('/players', 'POST', payload);

      console.log(`✅ OneSignal user created: ${externalUserId}`);

      return {
        success: true,
        playerId: response.id,
        externalUserId: externalUserId
      };

    } catch (error) {
      console.error('❌ User creation failed:', error);
      throw createInternalServerError(`User creation failed: ${error.message}`);
    }
  }

  async updateUserTags(playerId, tags) {
    try {
      const payload = {
        app_id: this.config.appId,
        tags: tags
      };

      await this.makeOneSignalRequest(`/players/${playerId}`, 'PUT', payload);

      console.log(`✅ User tags updated: ${playerId}`);

      return {
        success: true,
        playerId: playerId,
        tags: tags
      };

    } catch (error) {
      console.error('❌ Tag update failed:', error);
      throw createInternalServerError(`Tag update failed: ${error.message}`);
    }
  }


  async makeOneSignalRequest(endpoint, method = 'GET', data = null) {
    const url = `${this.config.apiUrl}${endpoint}`;

    const options = {
      method: method,
      headers: {
        'Authorization': `Basic ${this.config.restApiKey}`,
        'Content-Type': 'application/json'
      }
    };

    if (data) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`OneSignal API error: ${response.status} - ${errorData.errors?.[0] || response.statusText}`);
    }

    return await response.json();
  }

  getRemainingQuota() {
    return {
      webPushSubscribers: this.config.limits.webPushSubscribers,
      mobilePush: this.config.limits.mobilePushSubscribers,
      emails: this.config.limits.emailsPerMonth - this.notificationCounts.emails.sent,
      inAppMessages: this.config.limits.inAppMessages - this.notificationCounts.inApp.active
    };
  }

  getServiceStatus() {
    return {
      provider: 'OneSignal',
      appId: this.config.appId.substring(0, 8) + '...',
      limits: {
        webPushSubscribers: this.config.limits.webPushSubscribers + ' FREE',
        mobilePush: this.config.limits.mobilePushSubscribers + ' FREE',
        emails: this.config.limits.emailsPerMonth + '/month FREE'
      },
      remainingQuota: this.getRemainingQuota(),
      status: 'active'
    };
  }

  async testConfiguration() {
    try {
      const appInfo = await this.makeOneSignalRequest(`/apps/${this.config.appId}`);

      return {
        success: true,
        message: `OneSignal connection successful! App: "${appInfo.name}"`,
        appName: appInfo.name,
        playerCount: appInfo.players,
        remainingQuota: this.getRemainingQuota()
      };

    } catch (error) {
      return {
        success: false,
        message: `OneSignal test failed: ${error.message}`,
        error: error.message
      };
    }
  }
}

export default new OneSignalNotificationService();
