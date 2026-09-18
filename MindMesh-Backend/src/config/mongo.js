// src/config/mongo.js
const mongoose = require('mongoose');
const dns = require('dns');

// mongodb+srv:// requires a DNS SRV lookup. On some networks the local/ISP
// resolver intermittently refuses SRV queries (querySrv ECONNREFUSED), even
// though public resolvers answer fine. Pin Node's resolver to public DNS so
// the Atlas SRV record resolves reliably.
try {
    dns.setServers(['8.8.8.8', '1.1.1.1', ...dns.getServers()]);
} catch {
    // setServers can throw on malformed input — ignore and use system default
}

const connectWithRetry = async (retries = 5, delayMs = 3000) => {
    mongoose.set('strictQuery', false);

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const conn = await mongoose.connect(process.env.MONGO_URI, {
                dbName: process.env.MONGODB_DB_NAME || 'mindmesh',
                serverSelectionTimeoutMS: 10000,
            });
            console.log(`🍃 MongoDB connected — host: ${conn.connection.host}, db: ${conn.connection.name}`);
            return;
        } catch (err) {
            console.error(`❌ MongoDB connect attempt ${attempt}/${retries} failed: ${err.message}`);
            if (attempt === retries) throw err;
            await new Promise((r) => setTimeout(r, delayMs));
        }
    }
};

const connectMongo = () => connectWithRetry();

mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error:', err.message);
});

module.exports = { connectMongo };
