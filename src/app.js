import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';

// Import middlewares (note the .js extensions)
import errorHandler from './middlewares/errorHandler.js';
import { notFound } from './middlewares/errorHandler.js';

// Import routes (note the .js extensions)
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';

// Import constants
import { API_VERSION, CORS_OPTIONS } from './constants.js';

// Create Express app
const app = express();

// Trust proxy (important for deployment)
app.set('trust proxy', 1);

// Security middlewares
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// CORS configuration
app.use(cors(CORS_OPTIONS));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Body parsing middleware
app.use(express.json({
  limit: '10mb',
  type: 'application/json'
}));

app.use(express.urlencoded({
  extended: true,
  limit: '10mb'
}));

// API version prefix
const API_PREFIX = `/api/${API_VERSION}`;

// API Routes
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);
app.use(`${API_PREFIX}/projects`, projectRoutes);
app.use(`${API_PREFIX}/tasks`, taskRoutes);
app.use(`${API_PREFIX}/comments`, commentRoutes);
app.use(`${API_PREFIX}/categories`, categoryRoutes);

// Health check route
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Task Manager API is running!',
    version: API_VERSION,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API info route
app.get(`${API_PREFIX}`, (req, res) => {
  res.status(200).json({
    name: 'Task Manager API',
    version: API_VERSION,
    description: 'RESTful API for task management application',
    endpoints: {
      auth: `${API_PREFIX}/auth`,
      users: `${API_PREFIX}/users`,
      projects: `${API_PREFIX}/projects`,
      tasks: `${API_PREFIX}/tasks`,
      comments: `${API_PREFIX}/comments`,
      categories: `${API_PREFIX}/categories`
    },
    health: '/health'
  });
});

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

export default app;
