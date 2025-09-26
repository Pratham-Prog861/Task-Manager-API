import mongoose from 'mongoose';
import { MONGODB_URI, NODE_ENV } from '../constants.js';

/**
 * Connect to MongoDB database
 */
const connectDB = async () => {
  try {
    // Connect to MongoDB
    const connection = await mongoose.connect(MONGODB_URI);

    console.log(`✅ MongoDB Connected: ${connection.connection.host}`);
    console.log(`📊 Database: ${connection.connection.name}`);
    console.log(`🌍 Environment: ${NODE_ENV}`);

    return connection;

  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }
};

// Connection event listeners
mongoose.connection.on('connected', () => {
  console.log('🔗 Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('🔌 Mongoose disconnected from MongoDB');
});

// Handle app termination - close mongoose connection
process.on('SIGINT', async () => {
  try {
    await mongoose.connection.close();
    console.log('🔌 MongoDB connection closed through app termination');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error closing MongoDB connection:', error);
    process.exit(1);
  }
});

export default connectDB;

// Export connection instance if needed elsewhere
export const getConnection = () => mongoose.connection;
