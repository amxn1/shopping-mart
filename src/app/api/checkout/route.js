import { getClient } from '@/lib/db';
import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';

export async function POST(req) {
  // 1. Authenticate user session
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized. Please sign in to checkout.' },
      { status: 401 }
    );
  }

  // 2. Parse request payload
  let payload;
  try {
    payload = await req.json();
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const { items, shipping_address, payment_method } = payload;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ success: false, error: 'Cart items are required.' }, { status: 400 });
  }
  if (!shipping_address || typeof shipping_address !== 'string' || shipping_address.trim() === '') {
    return NextResponse.json({ success: false, error: 'Delivery address is required.' }, { status: 400 });
  }
  const selectedPaymentMethod = payment_method || 'Cash on Delivery';

  // 3. Obtain dedicated client for the transaction
  const client = await getClient();

  try {
    // Start strict database transaction
    await client.query('BEGIN');

    // Calculate total amount
    let totalAmount = 0;
    for (const item of items) {
      const qty = parseInt(item.quantity);
      const prc = parseFloat(item.price);
      if (isNaN(qty) || qty <= 0 || isNaN(prc) || prc <= 0) {
        throw new Error('Invalid product quantity or price.');
      }
      totalAmount += qty * prc;
    }

    // Step 1: Insert new row into orders and return the order_id
    const orderInsertQuery = `
      INSERT INTO orders (user_id, total_amount, shipping_address, payment_method)
      VALUES ($1, $2, $3, $4)
      RETURNING order_id;
    `;
    const orderRes = await client.query(orderInsertQuery, [
      session.userId,
      totalAmount,
      shipping_address.trim(),
      selectedPaymentMethod
    ]);
    const orderId = orderRes.rows[0].order_id;

    // Step 2 & 3: Insert order items and update products stock
    for (const item of items) {
      const qty = parseInt(item.quantity);
      const prc = parseFloat(item.price);
      const productId = parseInt(item.product_id);

      // Insert item detail
      const itemInsertQuery = `
        INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase)
        VALUES ($1, $2, $3, $4);
      `;
      await client.query(itemInsertQuery, [orderId, productId, qty, prc]);

      // Deduct stock quantity from products with condition stock_quantity >= qty
      const stockUpdateQuery = `
        UPDATE products
        SET stock_quantity = stock_quantity - $1
        WHERE product_id = $2 AND stock_quantity >= $1;
      `;
      const updateRes = await client.query(stockUpdateQuery, [qty, productId]);

      // CRITICAL CHECK: If rowCount is 0, stock was insufficient or product does not exist
      if (updateRes.rowCount === 0) {
        // Fetch product name for descriptive error message
        const prodRes = await client.query('SELECT name, stock_quantity FROM products WHERE product_id = $1', [productId]);
        if (prodRes.rowCount === 0) {
          throw new Error(`Product with ID #${productId} not found.`);
        } else {
          const product = prodRes.rows[0];
          throw new Error(`Insufficient Stock: '${product.name}' only has ${product.stock_quantity} unit(s) remaining.`);
        }
      }
    }

    // Commit transaction
    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      orderId,
      message: 'Checkout completed successfully!'
    });

  } catch (err) {
    // Rollback entire transaction on any failure
    await client.query('ROLLBACK');
    console.error('Transaction rollback. Reason:', err.message);
    
    return NextResponse.json(
      { success: false, error: err.message || 'Checkout failed due to transaction error.' },
      { status: 400 }
    );
  } finally {
    // Release client back to the pool
    client.release();
  }
}
