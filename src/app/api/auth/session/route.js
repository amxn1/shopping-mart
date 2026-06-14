import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const session = await getSession();
    return NextResponse.json({ session });
  } catch (err) {
    console.error('Session retrieval error:', err);
    return NextResponse.json({ session: null });
  }
}
