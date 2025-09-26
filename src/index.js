import 'dotenv/config';
import app from './app.js';
import connectDB from './db/connection.js';
import { PORT, NODE_ENV } from './constants.js';

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.log('💥 UNCAUGHT EXCEPTION! Shutting down...');
  console.log(err.name, err.message);
  console.log(err.stack);
  process.exit(1);
});

// Connect to database
connectDB()
  .then(() => {
    console.log('✅ Database connected successfully');
    startServer();
  })
  .catch((error) => {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  });

// Start server function
function startServer() {
  const server = app.listen(PORT, () => {
    console.log('🚀 ===================================');
    console.log(`🚀 Task Manager API is running!`);
    console.log(`🚀 Port: ${PORT}`);
    console.log(`🚀 Environment: ${NODE_ENV}`);
    console.log(`🚀 Health Check: http://localhost:${PORT}/health`);
    console.log(`🚀 API Docs: http://localhost:${PORT}/api/v1`);
    console.log('🚀 ===================================');
  });

  // Graceful shutdown handlers
  process.on('SIGTERM', () => {
    console.log('🔄 SIGTERM received. Shutting down gracefully...');
    server.close(() => {
      console.log('✅ Server closed. Process terminated');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('🔄 SIGINT received. Shutting down gracefully...');
    server.close(() => {
      console.log('✅ Server closed. Process terminated');
      process.exit(0);
    });
  });

  process.on('unhandledRejection', (err) => {
    console.log('💥 UNHANDLED REJECTION! Shutting down...');
    console.log(err.name, err.message);
    server.close(() => {
      process.exit(1);
    });
  });

  return server;
}

export default app;
