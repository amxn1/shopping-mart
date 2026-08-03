import pool from './src/lib/db.js';
import bcrypt from 'bcryptjs';
async function createAdmin() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('admin123', salt);
    const insertText = `
      INSERT INTO users (email, password_hash, name, role, vendor_status, vendor_name, vendor_description, commission_rate, is_admin, created_at, updated_at)
      VALUES ($1, $2, $3, 'admin', 'approved', NULL, NULL, 0.00, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING user_id, email, name, role, vendor_status, is_admin;
    `;
    const values = ['testadmin@example.com', passwordHash, 'Test Admin'];
    const res = await client.query(insertText, values);
    const admin = res.rows[0];
    console.log('Created admin user:', admin);
    await client.query('COMMIT');
    return admin;
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to create admin:', err);
    throw err;
  } finally {
    client.release();
  }
}
createAdmin().catch(console.error);
