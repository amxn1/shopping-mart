import pool from './src/lib/db.js';
import { readFileSync } from 'fs';
const sql = readFileSync('./add_vendor_schema.sql', 'utf8');
async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const statements = sql.split(';').map(s => s.trim()).filter(s => s.length > 0);
    for (const stmt of statements) {
      await client.query(stmt);
    }
    await client.query('COMMIT');
    console.log('Migration successful');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    throw err;
  } finally {
    client.release();
  }
}
run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
