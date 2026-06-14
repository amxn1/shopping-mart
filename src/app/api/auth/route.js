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

    // Query database for user
    const res = await query('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
    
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

    // Set session cookie
    const sessionPayload = {
      userId: user.user_id,
      name: user.name,
      email: user.email,
      isAdmin: user.is_admin,
    };
    await setSession(sessionPayload);

    return NextResponse.json({
      success: true,
      user: {
        userId: user.user_id,
        name: user.name,
        email: user.email,
        isAdmin: user.is_admin,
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
