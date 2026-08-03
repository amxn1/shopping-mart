import { query } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { setSession } from '@/lib/session';
import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Query database for user (include role and vendor_status)
    const res = await query(
      `SELECT user_id, name, email, password_hash, is_admin, role, vendor_status
       FROM users
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const user = res.rows[0];

    // Verify password hash
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // If retailer, ensure approved
    if (user.role === 'retailer' && user.vendor_status !== 'approved') {
      return NextResponse.json(
        { error: 'Your retailer account is pending approval. Please wait for admin approval.' },
        { status: 401 }
      );
    }

    // Set session cookie
    const sessionPayload = {
      userId: user.user_id,
      name: user.name,
      email: user.email,
      isAdmin: user.is_admin,
      role: user.role,
      vendorStatus: user.vendor_status,
    };
    await setSession(sessionPayload);

    return NextResponse.json({
      success: true,
      user: {
        userId: user.user_id,
        name: user.name,
        email: user.email,
        isAdmin: user.is_admin,
        role: user.role,
        vendorStatus: user.vendor_status,
      },
    });
  } catch (err) {
    console.error('API login error:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}