import mongoose from 'mongoose';

let dbState = 'not_configured';
let listenersBound = false;

function isPlaceholderUri(uri) {
  return (
    !uri ||
    typeof uri !== 'string' ||
    uri.trim() === '' ||
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.includes('<cluster-url>')
  );
}

function bindConnectionListeners() {
  if (listenersBound) return;
  listenersBound = true;

  mongoose.connection.on('connected', () => {
    dbState = 'connected';
  });

  mongoose.connection.on('disconnected', () => {
    if (dbState === 'connected') {
      dbState = 'disconnected';
      console.warn('MongoDB disconnected.');
    }
  });

  mongoose.connection.on('error', (error) => {
    dbState = 'error';
    console.error('MongoDB connection error:', error.message);
  });
}

export function getDbState() {
  if (isPlaceholderUri(process.env.MONGODB_URI)) return 'not_configured';
  if (mongoose.connection.readyState === 1) return 'connected';
  if (mongoose.connection.readyState === 2) return 'connecting';
  return dbState;
}

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (isPlaceholderUri(uri)) {
    dbState = 'not_configured';
    console.warn(
      'MONGODB_URI is not configured with real credentials. Server started without a database connection.'
    );
    return false;
  }

  bindConnectionListeners();

  try {
    dbState = 'connecting';
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    dbState = 'connected';
    console.log('MongoDB connected successfully.');
    return true;
  } catch (error) {
    dbState = 'error';
    console.error('MongoDB connection failed:', error.message);
    return false;
  }
}
