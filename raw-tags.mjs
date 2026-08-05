import pool from './src/lib/db.js';
async function rawTags() {
  const client = await pool.connect();
  try {
    const res = await client.query('SELECT product_id, name, tags FROM products WHERE product_id IN (1,2,3,4);');
    console.log('Raw tags:');
    res.rows.forEach(row => {
      console.log(`ID: ${row.product_id}, Name: ${row.name}, Tags: ${JSON.stringify(row.tags)} (type: ${typeof row.tags})`);
    });
  } catch (err) {
    console.error('Error:', err);
  } finally {
    client.release();
  }
}
rawTags();
