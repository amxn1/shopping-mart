import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import VendorDashboardClient from './VendorDashboardClient';

export const dynamic = 'force-dynamic';

export default async function VendorDashboardPage() {
  // Ensure vendor is logged in and approved
  const session = await getSession();
  if (!session || session.role !== 'retailer' || session.vendorStatus !== 'approved') {
    return redirect('/login');
  }

  return <VendorDashboardClient session={session} />;
}