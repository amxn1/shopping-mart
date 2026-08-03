import { query } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const { email, password, name, vendor_name, vendor_description, commission_rate } = await req.json();

    // Basic validation
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Email, password, and name are required.' },
        { status: 400 }
      );
    }
    if (!vendor_name || vendor_name.trim() === '') {
      return NextResponse.json(
        { error: 'Vendor name (store/brand name) is required.' },
        { status: 400 }
      );
    }
    if (!vendor_description || vendor_description.trim() === '') {
      return NextResponse.json(
        { error: 'Vendor description is required.' },
        { status: 400 }
      );
    }
    if (commission_rate === undefined) {
      return NextResponse.json(
        { error: 'Commission rate (platform cut %) is required.' },
        { status: 400 }
      );
    }

    const parsedCommission = parseFloat(commission_rate);
    if (isNaN(parsedCommission) || parsedCommission < 0 || parsedCommission > 100) {
      return NextResponse.json(
        { error: 'Commission rate must be a number between 0 and 100.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const existingUser = await query('SELECT user_id FROM users WHERE email = $1', [normalizedEmail]);
    if (existingUser.rowCount > 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 400 }
      );
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Insert new user as retailer with pending status
    const insertQuery = `
      INSERT INTO users (email, password_hash, name, role, vendor_status, vendor_name, vendor_description, commission_rate, is_admin)
      VALUES ($1, $2, $3, 'retailer', 'pending', $4, $5, $6, false)
      RETURNING user_id, email, name, vendor_name, vendor_description, commission_rate, vendor_status, created_at;
    `;
    const values = [normalizedEmail, passwordHash, name, vendor_name, vendor_description, parsedCommission];
    const res = await query(insertQuery, values);

    const newVendor = res.rows[0];

    return NextResponse.json(
      {
        success: true,
        message: 'Vendor registration submitted successfully. Awaiting admin approval.',
        vendor: {
          userId: newVendor.user_id,
          email: newVendor.email,
          name: newVendor.name,
          vendorName: newVendor.vendor_name,
          vendorDescription: newVendor.vendor_description,
          commissionRate: newVendor.commission_rate,
          status: newVendor.vendor_status,
          createdAt: newVendor.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Vendor registration error:', err);
    // In development, send the actual error message for debugging
    if (process.env.NODE_ENV === 'development') {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}