import { query } from '@/lib/db';
import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';

// GET /api/products
export async function GET() {
  try {
    const res = await query(`
      SELECT p.product_id, p.name, p.price, p.stock_quantity, p.image_url, p.created_at, p.retailer_id,
             u.vendor_name, u.name as vendor_user_name
      FROM products p
      LEFT JOIN users u ON p.retailer_id = u.user_id
      ORDER BY p.product_id ASC
    `);
    return NextResponse.json({ success: true, products: res.rows });
  } catch (err) {
    console.error('Failed to fetch products:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve products inventory.' },
      { status: 500 }
    );
  }
}

// POST /api/products
export async function POST(req) {
  try {
    const session = await getSession();
    // Allow admin or approved retailer
    const isAdmin = session?.isAdmin;
    const isRetailer = session?.role === 'retailer' && session?.vendorStatus === 'approved';
    if (!session || !(isAdmin || isRetailer)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Admin or approved retailer privileges required.' },
        { status: 403 }
      );
    }

    // 2. Parse payload
    const { name, price, stock_quantity, image_url } = await req.json();

    // 3. Validation
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return NextResponse.json({ success: false, error: 'Product name is required.' }, { status: 400 });
    }
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      return NextResponse.json({ success: false, error: 'Price must be a number greater than 0.' }, { status: 400 });
    }
    const parsedStock = parseInt(stock_quantity);
    if (isNaN(parsedStock) || parsedStock < 0) {
      return NextResponse.json({ success: false, error: 'Stock quantity must be a non-negative integer.' }, { status: 400 });
    }
    // image_url optional, but if provided must be string
    let imageUrl = null;
    if (image_url !== undefined && image_url !== null) {
      if (typeof image_url !== 'string') {
        return NextResponse.json({ success: false, error: 'Image URL must be a string.' }, { status: 400 });
      }
      imageUrl = image_url.trim();
      if (imageUrl === '') imageUrl = null;
    }

    // 4. Check for duplicate product names (case-insensitive)
    const checkRes = await query('SELECT * FROM products WHERE LOWER(name) = LOWER($1)', [name.trim()]);

    if (checkRes.rowCount > 0) {
      const existingProduct = checkRes.rows[0];
      const newStock = existingProduct.stock_quantity + parsedStock;

      // Update existing product's stock and price
      // Keep existing retailer_id and image_url unchanged (only adjust stock and price)
      const updateQuery = `
        UPDATE products
        SET stock_quantity = $1, price = $2
        WHERE product_id = $3
        RETURNING *;
      `;
      const updateRes = await query(updateQuery, [newStock, parsedPrice, existingProduct.product_id]);

      return NextResponse.json({
        success: true,
        product: updateRes.rows[0],
        message: `Updated '${existingProduct.name}' in inventory. Stock increased by ${parsedStock}.`
      }, { status: 200 });
    }

    // 5. Determine retailer_id: if retailer, use session userId; else null (admin-added)
    const retailerId = isRetailer ? session.userId : null;

    // 6. Parameterized Insert for new product
    const insertQuery = `
      INSERT INTO products (name, price, stock_quantity, retailer_id, image_url)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const res = await query(insertQuery, [name.trim(), parsedPrice, parsedStock, retailerId, imageUrl]);

    return NextResponse.json({
      success: true,
      product: res.rows[0],
      message: 'Product added successfully!'
    }, { status: 201 });
  } catch (err) {
    console.error('Failed to create product:', err);
    return NextResponse.json(
      { success: false, error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

// DELETE /api/products?id=[product_id]
export async function DELETE(req) {
  try {
    // 1. Authorize user is Admin (only admins can delete)
    const session = await getSession();
    if (!session || !session.isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Admin privileges required.' },
        { status: 403 }
      );
    }

    // 2. Parse product ID from query parameters
    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get('id'));
    if (isNaN(productId)) {
      return NextResponse.json({ success: false, error: 'Valid Product ID is required.' }, { status: 400 });
    }

    // 3. Delete product from database
    const res = await query('DELETE FROM products WHERE product_id = $1 RETURNING *', [productId]);

    if (res.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: `'${res.rows[0].name}' deleted successfully from database.`,
      deletedProduct: res.rows[0]
    });
  } catch (err) {
    console.error('Failed to delete product:', err);
    return NextResponse.json(
      { success: false, error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}