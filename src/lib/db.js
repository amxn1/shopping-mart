import { Pool } from 'pg';

// Maintain a single pool instance in development to prevent exhausting connections during hot-reloads
let pool;

if (!global.pgPool) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not defined in environment variables.');
  }

  global.pgPool = new Pool({
    connectionString,
    max: 20, // maximum number of clients in the pool
    idleTimeoutMillis: 30000, // close idle clients after 30 seconds
    connectionTimeoutMillis: 2000, // return an error after 2 seconds if connection cannot be established
  });
}

pool = global.pgPool;

/**
 * Execute a parameterized query on the pool.
 * @param {string} text - SQL query string
 * @param {any[]} params - Parameter values
 * @returns {Promise<import('pg').QueryResult>}
 */
export async function query(text, params) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Executed query:', {
      text: text.trim().substring(0, 100) + (text.length > 100 ? '...' : ''),
      duration: `${duration}ms`,
      rows: res.rowCount
    });
    return res;
  } catch (err) {
    console.error('Database query execution failed:', err);
    throw err;
  }
}

/**
 * Obtain a dedicated client from the pool.
 * Useful for executing transaction blocks (BEGIN, COMMIT, ROLLBACK).
 * Remember to call release() after completing or aborting the transaction.
 */
export async function getClient() {
  const client = await pool.connect();
  return client;
}

export default pool;
