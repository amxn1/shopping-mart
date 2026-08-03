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

/**
 * Get pending vendor requests (role=retailer, vendor_status='pending')
 */
export async function getPendingVendors() {
  const res = await query(
    `SELECT user_id, email, name, vendor_name, vendor_description, commission_rate, created_at
     FROM users
     WHERE role = 'retailer' AND vendor_status = 'pending'
     ORDER BY created_at ASC`,
    []
  );
  return res.rows;
}

/**
 * Approve a vendor by setting vendor_status = 'approved'
 */
export async function approveVendor(userId) {
  const res = await query(
    `UPDATE users
     SET vendor_status = 'approved'
     WHERE user_id = $1 AND role = 'retailer'
     RETURNING user_id, email, vendor_status`,
    [userId]
  );
  return res.rows[0];
}

/**
 * Reject a vendor by setting vendor_status = 'rejected'
 */
export async function rejectVendor(userId) {
  const res = await query(
    `UPDATE users
     SET vendor_status = 'rejected'
     WHERE user_id = $1 AND role = 'retailer'
     RETURNING user_id, email, vendor_status`,
    [userId]
  );
  return res.rows[0];
}

/**
 * Get a vendor by ID (including pending/approved/rejected)
 */
export async function getVendorById(userId) {
  const res = await query(
    `SELECT user_id, email, name, vendor_name, vendor_description, commission_rate, vendor_status, created_at
     FROM users
     WHERE user_id = $1 AND role = 'retailer'`,
    [userId]
  );
  return res.rows[0];
}

/**
 * Get products for a specific vendor (retailer)
 */
export async function getVendorProducts(vendorId) {
  const res = await query(
    `SELECT product_id, name, price, stock_quantity, image_url, created_at
     FROM products
     WHERE retailer_id = $1
     ORDER BY product_id ASC`,
    [vendorId]
  );
  return res.rows;
}

export default pool;
