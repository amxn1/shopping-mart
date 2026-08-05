import pool from './src/lib/db.js';
async function createIndex() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('Creating index on tags column...');
    await client.query('CREATE INDEX IF NOT EXISTS idx_products_tags ON products USING GIN(tags);');
    await client.query('COMMIT');
    console.log('Index created successfully');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating index:', err);
    throw err;
  } finally {
    client.release();
  }
}
createIndex();
