import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import VendorRequestsClient from './VendorRequestsClient';

export const dynamic = 'force-dynamic';

export default async function VendorRequestsPage() {
  // Server-side admin verification
  const session = await getSession();
  if (!session || !session.isAdmin) {
    return redirect('/login');
  }

  return <VendorRequestsClient session={session} />;
}