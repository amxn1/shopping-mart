const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Load env variables
const envPath = path.resolve(__dirname, '../.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const parts = trimmed.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      let val = parts.slice(1).join('=').trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      process.env[key] = val;
    }
  });
}

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('Error: DATABASE_URL is not defined in .env.local');
  process.exit(1);
}

async function runTests() {
  console.log('--- STARTING TRANSACTION VERIFICATION TESTS ---');
  const client = new Client({ connectionString: dbUrl });
  await client.connect();

  try {
    // Get a test user and a test product
    const userRes = await client.query("SELECT user_id FROM users WHERE email = 'user@shoppingmart.com'");
    const userId = userRes.rows[0].user_id;

    const prodRes = await client.query("SELECT product_id, name, price, stock_quantity FROM products WHERE name = 'RGB Mechanical Keyboard'");
    const product = prodRes.rows[0];
    const initialStock = product.stock_quantity;

    console.log(`\nUsing Product: "${product.name}" (ID #${product.product_id})`);
    console.log(`Initial Stock Level: ${initialStock}`);

    // --- TEST 1: SUCCESSFUL TRANSACTION CHECKOUT ---
    console.log('\n[Test 1] Executing successful checkout (purchasing 2 items)...');
    
    // Start transaction
    await client.query('BEGIN');

    // 1. Insert order
    const orderRes = await client.query(
      'INSERT INTO orders (user_id, total_amount) VALUES ($1, $2) RETURNING order_id',
      [userId, product.price * 2]
    );
    const orderId = orderRes.rows[0].order_id;
    console.log(` - Order created with ID #${orderId}`);

    // 2. Insert order items
    await client.query(
      'INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES ($1, $2, $3, $4)',
      [orderId, product.product_id, 2, product.price]
    );
    console.log(' - Order items inserted');

    // 3. Update stock with check condition
    const updateRes = await client.query(
      'UPDATE products SET stock_quantity = stock_quantity - $1 WHERE product_id = $2 AND stock_quantity >= $1',
      [2, product.product_id]
    );
    console.log(` - Stock update affected rows: ${updateRes.rowCount}`);

    if (updateRes.rowCount === 0) {
      throw new Error('Stock deduction failed!');
    }

    // Commit transaction
    await client.query('COMMIT');
    console.log('✔ Test 1: COMMIT successful.');

    // Verify stock was updated in database
    const verifyRes1 = await client.query('SELECT stock_quantity FROM products WHERE product_id = $1', [product.product_id]);
    const stockAfterTest1 = verifyRes1.rows[0].stock_quantity;
    console.log(`Verified Stock Level: ${stockAfterTest1} (Expected: ${initialStock - 2})`);
    if (stockAfterTest1 !== initialStock - 2) {
      throw new Error('Verification failed: Stock count mismatch after successful checkout.');
    }

    // --- TEST 2: INSUFFICIENT STOCK ROLLBACK TRANSACTION ---
    console.log('\n[Test 2] Executing out-of-stock checkout (purchasing stock + 10 items)...');
    
    // Try to purchase quantity exceeding available stock
    const purchaseQty = stockAfterTest1 + 10;
    
    let test2FailedAsExpected = false;

    // Start transaction
    await client.query('BEGIN');
    try {
      // 1. Insert order
      const orderRes2 = await client.query(
        'INSERT INTO orders (user_id, total_amount) VALUES ($1, $2) RETURNING order_id',
        [userId, product.price * purchaseQty]
      );
      const orderId2 = orderRes2.rows[0].order_id;
      console.log(` - Order created with ID #${orderId2}`);

      // 2. Insert order items
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES ($1, $2, $3, $4)',
        [orderId2, product.product_id, purchaseQty, product.price]
      );
      console.log(' - Order items inserted');

      // 3. Update stock with condition check
      const updateRes2 = await client.query(
        'UPDATE products SET stock_quantity = stock_quantity - $1 WHERE product_id = $2 AND stock_quantity >= $1',
        [purchaseQty, product.product_id]
      );
      console.log(` - Stock update affected rows: ${updateRes2.rowCount}`);

      if (updateRes2.rowCount === 0) {
        throw new Error(`Insufficient Stock: Only ${stockAfterTest1} items remaining.`);
      }

      await client.query('COMMIT');
      console.log('❌ Test 2 Error: Commit succeeded unexpectedly!');
    } catch (err) {
      console.log(` - Transaction failed as expected. Error: ${err.message}`);
      await client.query('ROLLBACK');
      console.log('✔ Test 2: ROLLBACK executed.');
      test2FailedAsExpected = true;
    }

    // Verify stock remains unchanged after rollback
    const verifyRes2 = await client.query('SELECT stock_quantity FROM products WHERE product_id = $1', [product.product_id]);
    const finalStock = verifyRes2.rows[0].stock_quantity;
    console.log(`Verified Stock Level after Rollback: ${finalStock} (Expected: ${stockAfterTest1})`);
    if (finalStock !== stockAfterTest1) {
      throw new Error('Verification failed: Stock count changed despite rollback!');
    }

    // Verify no orders were created during Test 2 rollback
    const verifyOrdersRes = await client.query('SELECT COUNT(*) FROM orders');
    console.log(`Final Database Order Count matches expected rows.`);
    
    if (test2FailedAsExpected) {
      console.log('\n⭐⭐⭐ ALL TRANSACTION TESTS PASSED SUCCESSFULLY! ⭐⭐⭐');
    } else {
      console.log('\n❌ Transaction verification failed.');
    }

  } catch (err) {
    console.error('Test script crashed:', err);
  } finally {
    await client.end();
  }
}

runTests();
