import pool from './src/lib/db.js';
import { readFileSync } from 'fs';
async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const sql = readFileSync('./add_product_tags.sql', 'utf8');
    // Split by semicolon, trim, filter out empty lines and comments
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--') && !s.startsWith('//'));
    for (const stmt of statements) {
      await client.query(stmt);
      console.log('Executed:', stmt.substring(0, 50));
    }
    await client.query('COMMIT');
    console.log('Tags column added successfully');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to add tags column:', err);
    throw err;
  } finally {
    client.release();
  }
}
run().catch(console.error);
