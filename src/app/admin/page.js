import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import AdminDashboardClient from './AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  // 1. Server-side session verification
  const session = await getSession();
  if (!session || !session.isAdmin) {
    redirect('/login');
  }

  // 2. Fetch inventory products directly from the DB on server side
  let products = [];
  try {
    const res = await query('SELECT * FROM products ORDER BY product_id ASC');
    products = res.rows;
  } catch (err) {
    console.error('Failed to fetch products on server side:', err);
  }

  return (
    <AdminDashboardClient initialProducts={products} session={session} />
  );
}
