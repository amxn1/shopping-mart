import { getSession } from '@/lib/session';
import { query } from '@/lib/db';
import StorefrontClient from './StorefrontClient';

export const dynamic = 'force-dynamic';

export default async function StorefrontPage() {
  // 1. Get current user session on server side
  const session = await getSession();

  // 2. Fetch products directly from the database
  let products = [];
  try {
    const res = await query('SELECT * FROM products ORDER BY product_id ASC');
    products = res.rows;
  } catch (err) {
    console.error('Failed to fetch products on server side:', err);
  }

  return (
    <StorefrontClient initialProducts={products} session={session} />
  );
}
