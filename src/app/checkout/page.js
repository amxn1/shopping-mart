import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import CheckoutClient from './CheckoutClient';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  // Verify user is authenticated
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <CheckoutClient session={session} />
  );
}
