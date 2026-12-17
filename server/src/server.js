const app = require('./app');
const env = require('./config/env');
const { testConnection } = require('./config/db');

async function start() {
  try {
    const dbCheck = await testConnection();
    console.log(`[DB] Connected to MySQL (${dbCheck.mysql_version}) database "${env.db.database}"`);
  } catch (err) {
    console.warn(`[DB] Warning: Could not connect to MySQL on startup: ${err.message}`);
  }

  app.listen(env.port, () => {
    console.log(`[Server] AcePeople AI running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

start();
