const dns = require('dns');
const mongoose = require('mongoose');

const connectDB = async () => {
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

  try {
    await mongoose.connect(uri);
    console.log(`MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
  } catch (err) {
    if (uri.startsWith('mongodb+srv://') && /querySrv|ECONNREFUSED|ETIMEOUT/i.test(err.message)) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(uri);
        console.log(`MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
        return;
      } catch (retryErr) {
        throw new Error(`MongoDB connection failed: ${retryErr.message}`);
      }
    }
    throw new Error(`MongoDB connection failed: ${err.message}`);
  }
};

module.exports = connectDB;
