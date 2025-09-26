import nodemailer from 'nodemailer';
import { MailtrapClient } from 'mailtrap';
import handlebars from 'handlebars';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { createBadRequestError, createInternalServerError } from '../utils/apiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAILTRAP_CONFIG = {
  // Choose method: 'smtp' or 'api' (API recommended for better performance)
  method: process.env.MAILTRAP_METHOD || 'smtp',

  defaultSender: {
    name: process.env.EMAIL_FROM_NAME || 'Task Manager',
    email: process.env.EMAIL_FROM_ADDRESS || 'hello@yourdomain.com'
  },

  // SMTP Configuration
  smtp: {
    host: 'live.smtp.mailtrap.io', // Production
    // host: 'sandbox.smtp.mailtrap.io', // For testing
    port: 587,
    secure: false,
    auth: {
      user: process.env.MAILTRAP_USER || 'api',
      pass: process.env.MAILTRAP_PASSWORD
    }
  },

  // API Configuration (Recommended)
  api: {
    token: process.env.MAILTRAP_API_TOKEN,
    stream: process.env.MAILTRAP_STREAM || 'transactional'
  },

  // Generous FREE limits
  limits: {
    monthlyLimit: 3500, // 3,500 emails per month FREE!
    dailyLimit: 150,    // Conservative daily limit
    hourlyLimit: 25,    // Conservative hourly limit
    retryAttempts: 3,
    retryDelay: 2000
  },

  templates: {
    directory: path.join(__dirname, '../templates/emails'),
    cache: true
  }
};

class EmailService {
  constructor() {
    this.config = MAILTRAP_CONFIG;
    this.templateCache = new Map();
    this.emailCounts = {
      daily: { count: 0, date: new Date().toDateString() },
      hourly: { count: 0, hour: new Date().getHours() },
      monthly: { count: 0, month: new Date().getMonth() }
    };

    this.initializeMailtrap();
  }

  async initializeMailtrap() {
    try {
      if (this.config.method === 'api') {
        await this.initializeAPI();
      } else {
        await this.initializeSMTP();
      }

      console.log(`✅ Mailtrap initialized using ${this.config.method.toUpperCase()}`);
      console.log(`📊 FREE Limits: ${this.config.limits.monthlyLimit}/month`);

    } catch (error) {
      console.error('❌ Mailtrap initialization failed:', error);
      throw new Error(`Mailtrap initialization failed: ${error.message}`);
    }
  }

  async initializeAPI() {
    if (!this.config.api.token) {
      throw new Error('Mailtrap API token required');
    }

    this.mailtrapClient = new MailtrapClient({
      token: this.config.api.token
    });

    console.log(`🚀 Using Mailtrap API (${this.config.api.stream} stream)`);
  }

  async initializeSMTP() {
    if (!this.config.smtp.auth.pass) {
      throw new Error('Mailtrap SMTP password required');
    }

    this.smtpTransporter = nodemailer.createTransporter(this.config.smtp);
    await this.smtpTransporter.verify();
    console.log('📧 Using Mailtrap SMTP');
  }


  async sendEmail(emailData) {
    try {
      this.validateEmailData(emailData);
      await this.checkMailtrapLimits();

      const emailContent = await this.prepareEmailContent(emailData);

      let result;
      if (this.config.method === 'api') {
        result = await this.sendViaAPI(emailContent);
      } else {
        result = await this.sendViaSMTP(emailContent);
      }

      this.updateEmailCounters();

      console.log(`✅ Email sent via Mailtrap ${this.config.method.toUpperCase()}: ${emailContent.subject}`);

      return {
        success: true,
        messageId: result.messageId,
        method: this.config.method,
        provider: 'mailtrap',
        timestamp: new Date(),
        remainingQuota: this.getRemainingQuota()
      };

    } catch (error) {
      console.error('❌ Mailtrap send failed:', error);

      // Smart retry for transient errors
      if (this.isRetryableError(error) && (emailData.retryCount || 0) < this.config.limits.retryAttempts) {
        await this.delay(this.config.limits.retryDelay);
        return await this.sendEmail({
          ...emailData,
          retryCount: (emailData.retryCount || 0) + 1
        });
      }

      throw createInternalServerError(`Mailtrap send failed: ${error.message}`);
    }
  }

  async sendViaAPI(emailContent) {
    const emailData = {
      from: {
        email: emailContent.from.email,
        name: emailContent.from.name
      },
      to: Array.isArray(emailContent.to)
        ? emailContent.to.map(email => ({ email }))
        : [{ email: emailContent.to }],
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html
    };

    if (emailContent.attachments?.length > 0) {
      emailData.attachments = emailContent.attachments.map(att => ({
        filename: att.filename,
        content: att.content,
        type: att.contentType
      }));
    }

    const response = await this.mailtrapClient.send(emailData);

    return {
      messageId: response.message_ids?.[0] || response.id || 'api-' + Date.now()
    };
  }

  async sendViaSMTP(emailContent) {
    const mailOptions = {
      from: `${emailContent.from.name} <${emailContent.from.email}>`,
      to: emailContent.to,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
      attachments: emailContent.attachments
    };

    const result = await this.smtpTransporter.sendMail(mailOptions);
    return { messageId: result.messageId };
  }

  /**
   * Send templated email
   */
  async sendTemplatedEmail(templateName, templateData, emailOptions) {
    try {
      const { html, text, subject } = await this.renderTemplate(templateName, templateData);

      return await this.sendEmail({
        to: emailOptions.to,
        subject: emailOptions.subject || subject,
        html,
        text,
        from: emailOptions.from || this.config.defaultSender,
        attachments: emailOptions.attachments
      });

    } catch (error) {
      console.error('❌ Templated email failed:', error);
      throw createInternalServerError(`Templated email failed: ${error.message}`);
    }
  }



  // Welcome email with Mailtrap's excellent deliverability
  async sendWelcomeEmail(user, options = {}) {
    const templateData = {
      firstName: user.firstName,
      username: user.username,
      activationLink: options.activationLink,
      appName: 'Task Manager',
      supportEmail: 'support@taskmanager.com',
      year: new Date().getFullYear()
    };

    return await this.sendTemplatedEmail('welcome', templateData, {
      to: user.email,
      subject: `🎉 Welcome to Task Manager, ${user.firstName}!`
    });
  }

  // Password reset with security features
  async sendPasswordResetEmail(user, resetToken) {
    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

    const templateData = {
      firstName: user.firstName,
      resetLink,
      expiryHours: 24,
      appName: 'Task Manager',
      timestamp: new Date().toLocaleString()
    };

    return await this.sendTemplatedEmail('password-reset', templateData, {
      to: user.email,
      subject: '🔐 Reset Your Task Manager Password'
    });
  }

  // Task assignment with rich context
  async sendTaskAssignmentEmail(task, assignedUser, assignedBy) {
    const taskLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/tasks/${task._id}`;

    const templateData = {
      assigneeName: assignedUser.firstName,
      taskTitle: task.title,
      taskDescription: task.description?.substring(0, 200),
      projectName: task.project?.name,
      assignedByName: assignedBy.fullName,
      dueDate: task.dueDate?.toLocaleDateString(),
      priority: task.priority,
      taskLink,
      appName: 'Task Manager'
    };

    return await this.sendTemplatedEmail('task-assignment', templateData, {
      to: assignedUser.email,
      subject: `📋 New Task: ${task.title}`
    });
  }

  // Task reminder with urgency levels
  async sendTaskReminderEmail(task, user) {
    const taskLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/tasks/${task._id}`;
    const daysUntilDue = Math.ceil((task.dueDate - new Date()) / (1000 * 60 * 60 * 24));

    const templateData = {
      userName: user.firstName,
      taskTitle: task.title,
      projectName: task.project?.name,
      dueDate: task.dueDate.toLocaleDateString(),
      daysUntilDue: Math.abs(daysUntilDue),
      isOverdue: daysUntilDue < 0,
      isUrgent: Math.abs(daysUntilDue) <= 1,
      priority: task.priority,
      taskLink,
      appName: 'Task Manager'
    };

    let subject;
    if (daysUntilDue < 0) {
      subject = `🚨 OVERDUE: ${task.title}`;
    } else if (daysUntilDue === 0) {
      subject = `⏰ DUE TODAY: ${task.title}`;
    } else if (daysUntilDue === 1) {
      subject = `📅 Due Tomorrow: ${task.title}`;
    } else {
      subject = `📋 Due in ${daysUntilDue} days: ${task.title}`;
    }

    return await this.sendTemplatedEmail('task-reminder', templateData, {
      to: user.email,
      subject
    });
  }


  async renderTemplate(templateName, data) {
    try {
      if (this.templateCache.has(templateName)) {
        const template = this.templateCache.get(templateName);
        return {
          html: template.html(data),
          text: template.text(data),
          subject: template.subject(data)
        };
      }

      // Load custom templates or use built-in defaults
      const templateDir = path.join(this.config.templates.directory, 'en', templateName);

      const [htmlTemplate, textTemplate, subjectTemplate] = await Promise.all([
        this.loadTemplateFile(path.join(templateDir, 'html.hbs')),
        this.loadTemplateFile(path.join(templateDir, 'text.hbs')),
        this.loadTemplateFile(path.join(templateDir, 'subject.hbs'))
      ]);

      const compiledTemplates = {
        html: handlebars.compile(htmlTemplate || this.getDefaultHtmlTemplate()),
        text: handlebars.compile(textTemplate || this.getDefaultTextTemplate()),
        subject: handlebars.compile(subjectTemplate || '{{appName}} Notification')
      };

      this.templateCache.set(templateName, compiledTemplates);

      return {
        html: compiledTemplates.html(data),
        text: compiledTemplates.text(data),
        subject: compiledTemplates.subject(data)
      };

    } catch (error) {
      console.error(`❌ Template error: ${templateName}`, error);
      return this.createFallbackTemplate(templateName, data);
    }
  }

  async loadTemplateFile(filePath) {
    try {
      return await fs.readFile(filePath, 'utf8');
    } catch (error) {
      return null;
    }
  }


  getDefaultHtmlTemplate() {
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>{{subject}}</title>
          <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f4f4f4; }
              .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; }
              .content { padding: 30px; line-height: 1.6; color: #333; }
              .button { display: inline-block; background: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
              .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666; }
              .task-card { background: #f8f9fa; border-left: 4px solid #007bff; padding: 15px; margin: 15px 0; border-radius: 4px; }
              .priority-high { border-left-color: #dc3545; }
              .priority-urgent { border-left-color: #fd7e14; }
              .overdue { background: #fff5f5; border-left-color: #e53e3e; }
          </style>
      </head>
      <body>
          <div class="container">
              <div class="header">
                  <h1>{{#if isOverdue}}🚨{{else if isUrgent}}⏰{{else}}📋{{/if}} {{appName}}</h1>
              </div>
              <div class="content">
                  <h2>Hello {{firstName || userName || 'there'}}!</h2>

                  {{#if taskTitle}}
                  <div class="task-card {{#if isOverdue}}overdue{{else if priority}}priority-{{priority}}{{/if}}">
                      <h3>{{taskTitle}}</h3>
                      {{#if taskDescription}}<p>{{taskDescription}}</p>{{/if}}
                      {{#if projectName}}<p><strong>Project:</strong> {{projectName}}</p>{{/if}}
                      {{#if dueDate}}<p><strong>Due:</strong> {{dueDate}}</p>{{/if}}
                      {{#if assignedByName}}<p><strong>Assigned by:</strong> {{assignedByName}}</p>{{/if}}
                  </div>
                  {{/if}}

                  {{#if activationLink}}
                  <p style="text-align: center;">
                      <a href="{{activationLink}}" class="button">Verify Email Address</a>
                  </p>
                  {{/if}}

                  {{#if resetLink}}
                  <p style="text-align: center;">
                      <a href="{{resetLink}}" class="button">Reset Password</a>
                  </p>
                  <p><small>This link expires in {{expiryHours}} hours.</small></p>
                  {{/if}}

                  {{#if taskLink}}
                  <p style="text-align: center;">
                      <a href="{{taskLink}}" class="button">View Task Details</a>
                  </p>
                  {{/if}}

                  <p>Best regards,<br><strong>The {{appName}} Team</strong></p>
              </div>
              <div class="footer">
                  <p>&copy; {{year}} {{appName}}. All rights reserved.</p>
                  <p>Powered by <a href="https://mailtrap.io" style="color: #007bff;">Mailtrap</a></p>
              </div>
          </div>
      </body>
      </html>
    `;
  }

  getDefaultTextTemplate() {
    return `
      {{appName}} - {{subject}}

      Hello {{firstName || userName || 'there'}},

      {{#if taskTitle}}
      Task: {{taskTitle}}
      {{#if projectName}}Project: {{projectName}}{{/if}}
      {{#if dueDate}}Due: {{dueDate}}{{/if}}
      {{/if}}

      {{#if activationLink}}
      Verify your email: {{activationLink}}
      {{/if}}

      {{#if resetLink}}
      Reset password: {{resetLink}}
      {{/if}}

      {{#if taskLink}}
      View task: {{taskLink}}
      {{/if}}

      Best regards,
      The {{appName}} Team

      ---
      Powered by Mailtrap
    `;
  }

  createFallbackTemplate(templateName, data) {
    const compiledTemplates = {
      html: handlebars.compile(this.getDefaultHtmlTemplate()),
      text: handlebars.compile(this.getDefaultTextTemplate()),
      subject: handlebars.compile('{{appName}} Notification')
    };

    return {
      html: compiledTemplates.html(data),
      text: compiledTemplates.text(data),
      subject: compiledTemplates.subject(data)
    };
  }


  async checkMailtrapLimits() {
    const now = new Date();
    const currentDate = now.toDateString();
    const currentHour = now.getHours();
    const currentMonth = now.getMonth();

    // Reset counters
    if (this.emailCounts.daily.date !== currentDate) {
      this.emailCounts.daily = { count: 0, date: currentDate };
    }

    if (this.emailCounts.hourly.hour !== currentHour) {
      this.emailCounts.hourly = { count: 0, hour: currentHour };
    }

    if (this.emailCounts.monthly.month !== currentMonth) {
      this.emailCounts.monthly = { count: 0, month: currentMonth };
    }

    // Check limits
    if (this.emailCounts.monthly.count >= this.config.limits.monthlyLimit) {
      throw createBadRequestError(`Monthly Mailtrap limit exceeded (${this.config.limits.monthlyLimit})`);
    }

    if (this.emailCounts.daily.count >= this.config.limits.dailyLimit) {
      throw createBadRequestError(`Daily limit exceeded (${this.config.limits.dailyLimit})`);
    }

    if (this.emailCounts.hourly.count >= this.config.limits.hourlyLimit) {
      throw createBadRequestError(`Hourly limit exceeded (${this.config.limits.hourlyLimit})`);
    }

    // Warn when approaching limits
    if (this.emailCounts.monthly.count >= this.config.limits.monthlyLimit * 0.8) {
      console.warn(`⚠️ Approaching Mailtrap monthly limit: ${this.emailCounts.monthly.count}/${this.config.limits.monthlyLimit}`);
    }
  }

  updateEmailCounters() {
    this.emailCounts.daily.count++;
    this.emailCounts.hourly.count++;
    this.emailCounts.monthly.count++;
  }

  getRemainingQuota() {
    return {
      daily: this.config.limits.dailyLimit - this.emailCounts.daily.count,
      hourly: this.config.limits.hourlyLimit - this.emailCounts.hourly.count,
      monthly: this.config.limits.monthlyLimit - this.emailCounts.monthly.count
    };
  }


  validateEmailData(emailData) {
    if (!emailData.to) {
      throw createBadRequestError('Recipient email required');
    }

    if (!emailData.subject) {
      throw createBadRequestError('Email subject required');
    }

    if (!emailData.html && !emailData.text) {
      throw createBadRequestError('Email content required');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const recipients = Array.isArray(emailData.to) ? emailData.to : [emailData.to];

    for (const email of recipients) {
      if (!emailRegex.test(email)) {
        throw createBadRequestError(`Invalid email: ${email}`);
      }
    }
  }

  async prepareEmailContent(emailData) {
    const content = {
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
      from: emailData.from || this.config.defaultSender,
      attachments: emailData.attachments || []
    };

    // Auto-generate text from HTML
    if (content.html && !content.text) {
      content.text = content.html
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    return content;
  }

  isRetryableError(error) {
    const retryableErrors = ['ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND', 'timeout', 'network'];

    return retryableErrors.some(retryError =>
      error.message.toLowerCase().includes(retryError.toLowerCase()) ||
      error.code === retryError
    );
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }


  getServiceStatus() {
    return {
      provider: 'Mailtrap',
      method: this.config.method.toUpperCase(),
      limits: {
        monthly: `${this.config.limits.monthlyLimit}/month`,
        daily: `${this.config.limits.dailyLimit}/day`,
        hourly: `${this.config.limits.hourlyLimit}/hour`
      },
      usage: {
        monthly: this.emailCounts.monthly.count,
        daily: this.emailCounts.daily.count,
        hourly: this.emailCounts.hourly.count
      },
      remainingQuota: this.getRemainingQuota(),
      status: 'active'
    };
  }

  async testConfiguration() {
    try {
      const result = await this.sendEmail({
        to: this.config.defaultSender.email,
        subject: `✅ Mailtrap ${this.config.method.toUpperCase()} Test`,
        html: `
          <h2>🚀 Mailtrap Test Successful!</h2>
          <p><strong>Method:</strong> ${this.config.method.toUpperCase()}</p>
          <p><strong>Remaining Quota:</strong> ${this.getRemainingQuota().monthly}/${this.config.limits.monthlyLimit}</p>
          <p style="color: #28a745;"><strong>✅ Integration working perfectly!</strong></p>
        `,
        text: `Mailtrap test successful! Method: ${this.config.method.toUpperCase()}`
      });

      return {
        success: true,
        message: `Test email sent via Mailtrap ${this.config.method.toUpperCase()}`,
        messageId: result.messageId,
        quota: this.getRemainingQuota()
      };

    } catch (error) {
      return {
        success: false,
        message: `Mailtrap test failed: ${error.message}`,
        error: error.message
      };
    }
  }
}

export default new EmailService();
