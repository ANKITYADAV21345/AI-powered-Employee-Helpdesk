const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function initDatabase() {
  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  let schemaSql = fs.readFileSync(schemaPath, 'utf8');

  // Allow custom DB_NAME from env if different from acepeople_ai
  if (env.db.database && env.db.database !== 'acepeople_ai') {
    schemaSql = schemaSql.replace(/acepeople_ai/g, env.db.database);
  }

  const connConfig = {
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  };
  if (env.db.ssl) {
    connConfig.ssl = { rejectUnauthorized: false };
  } else {
    connConfig.allowPublicKeyRetrieval = true;
  }

  const connection = await mysql.createConnection(connConfig);
  try {
    await connection.query(schemaSql);
    console.log(`[DB Init] Schema initialized successfully in database "${env.db.database}".`);
  } finally {
    await connection.end();
  }
}

initDatabase()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[DB Init] Failed:', err.message);
    process.exit(1);
  });
