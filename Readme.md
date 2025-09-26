# Task Manager API

[![Node.js Version](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-5.0+-blue.svg)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-8.0+-green.svg)](https://www.mongodb.com/)
[![License: ISC](https://img.shields.io/badge/License-ISC-yellow.svg)](https://opensource.org/licenses/ISC)

> A powerful, secure, and feature-rich RESTful API for comprehensive task and project management. Built with modern web technologies and best practices for scalability and maintainability.

## Table of Contents

- [Features](#-features)
- [Tech Stack](#️-tech-stack)
- [Quick Start](#-quick-start)
- [API Endpoints](#-api-endpoints)
- [Configuration](#-configuration)
- [Project Structure](#-project-structure)
- [Development](#️-development)
- [Security](#-security)
- [API Response Format](#-api-response-format)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Contributing](#-contributing)
- [License](#-license)

## Features

### Authentication & Authorization

- **JWT-based authentication** with secure token management
- **Role-based access control** (User, Admin, Manager)
- **Password hashing** with bcrypt
- **Email verification** and password reset functionality
- **Refresh token** support for seamless user experience

### User Management

- **User registration** and profile management
- **Avatar upload** with Cloudinary integration
- **User roles** and permissions system
- **Account activation/deactivation**
- **Profile customization** and settings

### Task Management

- **Full CRUD operations** for tasks
- **Task status tracking** (Todo, In Progress, Completed, Cancelled)
- **Priority levels** (Low, Medium, High, Urgent)
- **Due date management** with validation
- **Progress tracking** (0-100%)
- **Task assignment** to users
- **File attachments** support
- **Bulk operations** for efficiency

### Project Management

- **Project creation** and organization
- **Project status management** (Active, Completed, Archived, On Hold)
- **Team collaboration** features
- **Project categorization**
- **Member management** and role assignment

### Communication & Collaboration

- **Comments system** with threading support
- **Real-time notifications**
- **Email integration** with Nodemailer
- **File sharing** and attachment management

### Organization & Filtering

- **Category system** for task organization
- **Advanced filtering** and search capabilities
- **Label management**
- **Custom filters** and saved searches

### Analytics & Reporting

- **Dashboard analytics**
- **Progress tracking**
- **Time tracking** capabilities
- **Export functionality**

## Tech Stack

### Backend Framework

- **Node.js** - JavaScript runtime environment
- **Express.js** - Fast, unopinionated web framework
- **MongoDB** - NoSQL database with Mongoose ODM

### Security & Authentication

- **JWT** - JSON Web Tokens for authentication
- **bcryptjs** - Password hashing
- **Helmet** - Security middleware
- **CORS** - Cross-Origin Resource Sharing

### File Management

- **Multer** - Middleware for handling file uploads
- **Cloudinary** - Cloud-based image and video management

### Development Tools

- **ESLint** - JavaScript linting
- **Prettier** - Code formatting
- **Nodemon** - Development server with auto-reload
- **Winston** - Logging framework

### Communication

- **Nodemailer** - Email sending capabilities
- **Moment.js** - Date manipulation

### Validation & Error Handling

- **Joi** - Schema validation
- **Custom error handling** middleware

## Quick Start

### Prerequisites

- **Node.js** (v18 or higher)
- **MongoDB** (v4.4 or higher)
- **npm** or **yarn** package manager

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/pratham-prog861/task-manager-api.git
   cd task-manager-api
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Environment Configuration**

   ```bash
   cp .env.example .env
   ```

   Configure your environment variables in `.env`:

   ```env
   # Server Configuration
   PORT=3000
   NODE_ENV=development

   # Database Configuration
   MONGODB_URI=mongodb://localhost:27017/task_manager

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-in-production
   JWT_EXPIRES_IN=7d
   JWT_REFRESH_EXPIRES_IN=30d

   # Email Configuration (for notifications)
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password

   # Cloudinary Configuration (for file uploads)
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret

   # Frontend URL (for CORS)
   FRONTEND_URL=http://localhost:3000
   ```

4. **Start the development server**

   ```bash
   npm run dev
   ```

5. **Verify installation**
   Visit `http://localhost:3000/health` to check if the API is running

## API Endpoints

### Base URL

```
http://localhost:3000/api/v1
```

### Authentication Endpoints

| Method | Endpoint                      | Description            | Auth Required |
| ------ | ----------------------------- | ---------------------- | ------------- |
| POST   | `/auth/register`              | Register new user      | ❌            |
| POST   | `/auth/login`                 | User login             | ❌            |
| POST   | `/auth/logout`                | User logout            | ✅            |
| POST   | `/auth/refresh-token`         | Refresh access token   | ❌            |
| POST   | `/auth/forgot-password`       | Request password reset | ❌            |
| POST   | `/auth/reset-password/:token` | Reset password         | ❌            |
| GET    | `/auth/profile`               | Get user profile       | ✅            |
| PUT    | `/auth/change-password`       | Change password        | ✅            |

### User Management Endpoints

| Method | Endpoint            | Description    | Auth Required |
| ------ | ------------------- | -------------- | ------------- |
| GET    | `/users`            | Get all users  | ✅ (Admin)    |
| GET    | `/users/:id`        | Get user by ID | ✅            |
| PUT    | `/users/:id`        | Update user    | ✅            |
| DELETE | `/users/:id`        | Delete user    | ✅ (Admin)    |
| PUT    | `/users/:id/avatar` | Upload avatar  | ✅            |

### Task Management Endpoints

| Method | Endpoint            | Description         | Auth Required |
| ------ | ------------------- | ------------------- | ------------- |
| GET    | `/tasks`            | Get all tasks       | ✅            |
| POST   | `/tasks`            | Create new task     | ✅            |
| GET    | `/tasks/:id`        | Get task by ID      | ✅            |
| PUT    | `/tasks/:id`        | Update task         | ✅            |
| DELETE | `/tasks/:id`        | Delete task         | ✅            |
| PATCH  | `/tasks/:id/status` | Update task status  | ✅            |
| PATCH  | `/tasks/:id/assign` | Assign task to user | ✅            |

### Project Management Endpoints

| Method | Endpoint                | Description        | Auth Required |
| ------ | ----------------------- | ------------------ | ------------- |
| GET    | `/projects`             | Get all projects   | ✅            |
| POST   | `/projects`             | Create new project | ✅            |
| GET    | `/projects/:id`         | Get project by ID  | ✅            |
| PUT    | `/projects/:id`         | Update project     | ✅            |
| DELETE | `/projects/:id`         | Delete project     | ✅            |
| POST   | `/projects/:id/members` | Add project member | ✅            |

### Comment Endpoints

| Method | Endpoint            | Description       | Auth Required |
| ------ | ------------------- | ----------------- | ------------- |
| GET    | `/comments/:taskId` | Get task comments | ✅            |
| POST   | `/comments/:taskId` | Add comment       | ✅            |
| PUT    | `/comments/:id`     | Update comment    | ✅            |
| DELETE | `/comments/:id`     | Delete comment    | ✅            |

### Category Endpoints

| Method | Endpoint          | Description        | Auth Required |
| ------ | ----------------- | ------------------ | ------------- |
| GET    | `/categories`     | Get all categories | ✅            |
| POST   | `/categories`     | Create category    | ✅            |
| PUT    | `/categories/:id` | Update category    | ✅            |
| DELETE | `/categories/:id` | Delete category    | ✅            |

## Configuration

### Environment Variables

| Variable                | Description               | Default                                  | Required |
| ----------------------- | ------------------------- | ---------------------------------------- | -------- |
| `PORT`                  | Server port               | `3000`                                   | ❌       |
| `NODE_ENV`              | Environment mode          | `development`                            | ❌       |
| `MONGODB_URI`           | MongoDB connection string | `mongodb://localhost:27017/task_manager` | ✅       |
| `JWT_SECRET`            | JWT secret key            | -                                        | ✅       |
| `JWT_EXPIRES_IN`        | JWT expiration time       | `7d`                                     | ❌       |
| `EMAIL_PORT`            | SMTP port                 | `587`                                    | ❌       |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name     | -                                        | ✅     |
| `CLOUDINARY_API_KEY`    | Cloudinary API key        | -                                        | ✅       |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret     | -                                        | ✅       |
| `FRONTEND_URL`          | Frontend application URL  | -                                        | ❌       |

### CORS Configuration

The API supports CORS with the following origins by default:

- `http://localhost:3000`
- `http://localhost:3001`
- `http://localhost:5173`
- `http://127.0.0.1:3000`
- Environment variable `FRONTEND_URL`

## Project Structure

```bash
task-manager-api/
├── src/
│   ├── controllers/        # Route controllers
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── taskController.js
│   │   ├── projectController.js
│   │   ├── commentController.js
│   │   └── categoryController.js
│   ├── models/            # Database models
│   │   ├── User.js
│   │   ├── Task.js
│   │   ├── Project.js
│   │   ├── Comment.js
│   │   └── Category.js
│   ├── routes/            # API routes
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   ├── taskRoutes.js
│   │   ├── projectRoutes.js
│   │   ├── commentRoutes.js
│   │   └── categoryRoutes.js
│   ├── middlewares/       # Custom middleware
│   │   ├── auth.js
│   │   ├── validation.js
│   │   ├── errorHandler.js
│   │   └── rateLimiter.js
│   ├── services/          # Business logic
│   │   ├── emailService.js
│   │   ├── fileService.js
│   │   ├── notificationService.js
│   │   └── authService.js
│   ├── utils/             # Utility functions
│   │   ├── asyncHandler.js
│   │   ├── apiResponse.js
│   │   ├── emailTemplates.js
│   │   └── validationSchemas.js
│   ├── db/                # Database configuration
│   │   └── connection.js
│   ├── constants.js       # Application constants
│   ├── app.js            # Express app setup
│   └── index.js          # Application entry point
├── .env                   # Environment variables
├── .eslintrc.json        # ESLint configuration
├── .prettierrc           # Prettier configuration
├── .gitignore           # Git ignore rules
├── package.json         # Dependencies and scripts
└── README.md           # Project documentation
```

## Development

### Available Scripts

```bash
# Start development server
npm run dev

# Start production server
npm start

# Run linting
npm run lint

# Fix linting issues
npm run lint:fix

# Format code
npm run format

# Check code formatting
npm run format:check

# Run validation (lint + format check)
npm run validate
```

### Code Quality

- **ESLint** for code linting
- **Prettier** for code formatting
- **Pre-commit hooks** for automated quality checks

### Database Models

#### User Model

- Username, email, password
- Profile information (firstName, lastName, avatar)
- Role-based permissions (user, admin, manager)
- Account status and last login tracking

#### Task Model

- Title, description, status, priority
- Assignment and project association
- Due dates and progress tracking
- File attachments support

#### Project Model

- Project details and status
- Team member management
- Category organization
- Progress tracking

## Security

### Authentication

- **JWT tokens** with expiration
- **Password hashing** with bcrypt (12 salt rounds)
- **Rate limiting** on authentication endpoints
- **Secure headers** with Helmet middleware

### Authorization

- **Role-based access control**
- **Route protection** middleware
- **Input validation** with Joi schemas
- **CORS** configuration for cross-origin requests

### Data Protection

- **Input sanitization** and validation
- **SQL injection prevention** (NoSQL - MongoDB)
- **XSS protection** with Helmet
- **File upload restrictions**

## API Response Format

### Success Response

```json
{
  "status": "success",
  "message": "Operation completed successfully",
  "data": {
    // Response data
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Error Response

```json
{
  "status": "error",
  "message": "Error description",
  "error": {
    "code": "ERROR_CODE",
    "details": "Additional error information"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### HTTP Status Codes

- `200` - OK
- `201` - Created
- `204` - No Content
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Unprocessable Entity
- `500` - Internal Server Error

## Testing

### Running Tests

```bash
# Run test suite
npm test

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm test -- tests/controllers/authController.test.js
```

### Test Structure

```
tests/
├── controllers/
├── models/
├── routes/
├── services/
└── utils/
```

## Deployment

### Production Deployment

1. **Environment Setup**

   ```env
   NODE_ENV=production
   PORT=3000
   MONGODB_URI=your-production-mongodb-uri
   JWT_SECRET=your-production-jwt-secret
   ```

2. **Build Application**

   ```bash
   npm run build
   ```

3. **Start Production Server**
   ```bash
   npm start
   ```

### Cloud Platforms

- **AWS** (EC2, ECS, Lambda)
- **Google Cloud Platform**
- **Microsoft Azure**
- **DigitalOcean**
- **Heroku**

### Code Standards

- Follow ESLint and Prettier configurations
- Write meaningful commit messages
- Add tests for new features
- Update documentation as needed

## Support & Contact

- **Author**: Pratham Darji
- **Email**: pratham8355@gmail.com

## Acknowledgments

- Built with ❤️ using Node.js and Express.js
- Thanks to all contributors and the open-source community
- Special thanks to the MongoDB and Express.js teams

---

**Happy coding!** 🚀
