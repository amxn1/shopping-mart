import { query } from '@/lib/db';
import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';

// GET /api/vendor/dashboard - retailer only: get vendor profile and products
export async function GET(req) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'retailer' || session.vendorStatus !== 'approved') {
      return NextResponse.json(
        { error: 'Forbidden. Approved retailer only.' },
        { status: 403 }
      );
    }

    const vendorId = session.userId;

    // Fetch vendor profile
    const vendorRes = await query(
      `SELECT user_id, email, name, vendor_name, vendor_description, commission_rate, vendor_status, created_at
       FROM users
       WHERE user_id = $1 AND role = 'retailer'`,
      [vendorId]
    );

    if (vendorRes.rowCount === 0) {
      return NextResponse.json({ error: 'Vendor profile not found.' }, { status: 404 });
    }
    const vendor = vendorRes.rows[0];

    // Fetch vendor's products
    const productsRes = await query(
      `SELECT product_id, name, price, stock_quantity, image_url, created_at
       FROM products
       WHERE retailer_id = $1
       ORDER BY product_id ASC`,
      [vendorId]
    );

    return NextResponse.json({
      success: true,
      vendor: {
        userId: vendor.user_id,
        email: vendor.email,
        name: vendor.name,
        vendorName: vendor.vendor_name,
        vendorDescription: vendor.vendor_description,
        commissionRate: vendor.commission_rate,
        status: vendor.vendor_status,
        createdAt: vendor.created_at,
      },
      products: productsRes.rows,
    });
  } catch (err) {
    console.error('Error fetching vendor dashboard:', err);
    if (process.env.NODE_ENV === 'development') {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}