import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSimulatedOnChainRecord,
  SUPPORTED_TESTNETS,
} from '@/lib/ballot-registry-contract';
import { findIssuedProofByHash, storeIssuedProof } from '@/lib/server-ledger';

const registryRequestSchema = z.object({
  proofHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/, 'Proof hash must be a 32-byte hex string.'),
  chain: z.enum(['base-sepolia', 'bsc-testnet']),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = registryRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registry request.' },
        { status: 400 },
      );
    }

    const { proofHash, chain } = parsed.data;
    const isMockChain = process.env.MOCK_CHAIN !== 'false';

    if (!isMockChain) {
      return NextResponse.json({
        mode: 'live_wallet_required',
        chain: SUPPORTED_TESTNETS[chain],
        message: 'Submit recordProof() directly through your connected EIP-1193 wallet.',
      });
    }

    const onChainRecord = buildSimulatedOnChainRecord(proofHash, chain);

    const existing = findIssuedProofByHash(proofHash);
    if (existing) {
      existing.onChain = onChainRecord;
      storeIssuedProof(existing);
    }

    return NextResponse.json({
      mode: 'mock_chain',
      onChain: onChainRecord,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to record proof hash.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
