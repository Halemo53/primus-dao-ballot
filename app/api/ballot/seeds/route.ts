import { NextResponse } from 'next/server';
import { getOrCreateSeededCertificates } from '@/lib/server-ledger';

export async function GET() {
  try {
    const certificates = await getOrCreateSeededCertificates();
    return NextResponse.json({ certificates });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load specimen certificates.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
