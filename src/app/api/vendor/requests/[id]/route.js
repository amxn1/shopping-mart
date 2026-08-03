import { query } from '@/lib/db';
import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';

export async function PATCH(req, { params }) {
  try {
    const session = await getSession();
    if (!session || !session.isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden. Admin privileges required.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const vendorId = parseInt(id, 10);
    if (isNaN(vendorId)) {
      return NextResponse.json({ error: 'Invalid vendor ID.' }, { status: 400 });
    }

    // Determine action from body: approve or reject
    const { action } = await req.json(); // expect { action: 'approve' } or { action: 'reject' }
    if (action === 'approve') {
      // Update vendor status to approved
      const res = await query(
        `UPDATE users
         SET vendor_status = 'approved'
         WHERE user_id = $1 AND role = 'retailer'
         RETURNING user_id, email, vendor_name, vendor_status`,
        [vendorId]
      );

      if (res.rowCount === 0) {
        return NextResponse.json({ error: 'Vendor not found or not a retailer.' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        message: 'Vendor approved successfully.',
        vendor: res.rows[0],
      });
    } else if (action === 'reject') {
      const res = await query(
        `UPDATE users
         SET vendor_status = 'rejected'
         WHERE user_id = $1 AND role = 'retailer'
         RETURNING user_id, email, vendor_name, vendor_status`,
        [vendorId]
      );

      if (res.rowCount === 0) {
        return NextResponse.json({ error: 'Vendor not found or not a retailer.' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        message: 'Vendor rejected.',
        vendor: res.rows[0],
      });
    } else {
      return NextResponse.json({ error: "Invalid action. Use 'approve' or 'reject'." }, { status: 400 });
    }
  } catch (err) {
    console.error('Error processing vendor request:', err);
    if (process.env.NODE_ENV === 'development') {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
