import pool from './src/lib/db.js';
async function addColumn() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('Adding tags column...');
    await client.query('ALTER TABLE products ADD COLUMN tags TEXT[];');
    await client.query('COMMIT');
    console.log('Column added successfully');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error adding column:', err);
    throw err;
  } finally {
    client.release();
  }
}
addColumn();
