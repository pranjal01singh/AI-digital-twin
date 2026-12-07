const mongoose = require('mongoose');
require('dotenv').config();

async function fix() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is missing in .env');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
    
    // Drop the index from the users collection
    await mongoose.connection.collection('users').dropIndex('googleId_1');
    console.log('Successfully dropped googleId_1 index.');
  } catch (err) {
    console.log('Could not drop index (it might not exist or has been dropped already):', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

fix();
