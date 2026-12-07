const dns = require('dns');
const mongoose = require('mongoose');

let connectPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is missing in .env');
  }

  // On Windows, Node's default c-ares DNS can point to 127.0.0.1 and fail SRV lookups for Atlas
  if (uri.startsWith('mongodb+srv://')) {
    const currentDns = dns.getServers();
    if (currentDns.length === 0 || currentDns.every((ip) => ip === '127.0.0.1' || ip === '::1')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }

  connectPromise = (async () => {
    try {
      await mongoose.connect(uri);
      console.log(`MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
      return mongoose.connection;
    } catch (err) {
      if (uri.startsWith('mongodb+srv://') && /querySrv|ECONNREFUSED|ETIMEOUT/i.test(err.message)) {
        try {
          dns.setServers(['8.8.8.8', '1.1.1.1']);
          await mongoose.connect(uri);
          console.log(`MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
          return mongoose.connection;
        } catch (retryErr) {
          throw new Error(`MongoDB connection failed: ${retryErr.message}`);
        }
      }
      throw new Error(`MongoDB connection failed: ${err.message}`);
    }
  })().finally(() => {
    connectPromise = null;
  });

  return connectPromise;
};

module.exports = connectDB;
