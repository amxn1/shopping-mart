import pool from './src/lib/db.js';
async function listProducts() {
  const client = await pool.connect();
  try {
    const res = await client.query('SELECT product_id, name, tags FROM products ORDER BY product_id LIMIT 10;');
    console.log('Products:');
    res.rows.forEach(row => {
      console.log(`ID: ${row.product_id}, Name: ${row.name}, Tags: ${row.tags}`);
    });
  } catch (err) {
    console.error('Error:', err);
  } finally {
    client.release();
  }
}
listProducts();
