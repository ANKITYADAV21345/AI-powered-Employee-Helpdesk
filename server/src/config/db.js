const mysql = require('mysql2/promise');
const env = require('./env');

const poolConfig = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  namedPlaceholders: false,
  multipleStatements: false,
};

if (env.db.ssl) {
  poolConfig.ssl = { rejectUnauthorized: false };
} else {
  poolConfig.allowPublicKeyRetrieval = true;
}

const pool = mysql.createPool(poolConfig);

/**
 * Execute a prepared SQL statement using the shared MySQL pool.
 * @param {string} sql
 * @param {Array} params
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Run a callback inside an explicit MySQL transaction with automatic rollback on error.
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<any>} fn
 */
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function testConnection() {
  const [rows] = await pool.execute('SELECT 1 AS ok, VERSION() AS mysql_version');
  return rows[0];
}

module.exports = {
  pool,
  query,
  withTransaction,
  testConnection,
};
