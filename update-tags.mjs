import pool from './src/lib/db.js';
async function updateTags() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Update product 1
    await client.query("UPDATE products SET tags = '{mouse,electronics}' WHERE product_id = 1");
    console.log('Updated product 1');
    // Update product 2
    await client.query("UPDATE products SET tags = '{sweater,winter,clothing}' WHERE product_id = 2");
    console.log('Updated product 2');
    // Update product 3
    await client.query("UPDATE products SET tags = '{heater,winter,appliance}' WHERE product_id = 3");
    console.log('Updated product 3');
    // Update product 4
    await client.query("UPDATE products SET tags = '{ice cream,summer,food}' WHERE product_id = 4");
    console.log('Updated product 4');
    await client.query('COMMIT');
    console.log('All updates committed');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error updating tags:', err);
    throw err;
  } finally {
    client.release();
  }
}
updateTags();
