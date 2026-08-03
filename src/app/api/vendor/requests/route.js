import { query } from '@/lib/db';
import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';

// GET /api/vendor/requests?status=pending|approved|rejected - admin only: list vendors by status (default pending)
export async function GET(req) {
  try {
    const session = await getSession();
    if (!session || !session.isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden. Admin privileges required.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') ?? 'pending';

    // Validate status
    const allowedStatuses = ['pending', 'approved', 'rejected'];
    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: 'Invalid status parameter' },
        { status: 400 }
      );
    }

    const vendors = await query(
      `SELECT user_id, email, name, vendor_name, vendor_description, commission_rate, vendor_status, created_at
       FROM users
       WHERE role = 'retailer' AND vendor_status = $1
       ORDER BY created_at ASC`,
      [status]
    );

    return NextResponse.json({ success: true, vendors: vendors.rows });
  } catch (err) {
    console.error('Error fetching vendor requests:', err);
    if (process.env.NODE_ENV === 'development') {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
