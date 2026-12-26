import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ALLOWLISTED_PROVIDERS,
  fetchGovernanceRecord,
} from '@/lib/governance-providers';
import { issueBallotCertificate } from '@/lib/primus-zktls';
import { storeIssuedProof } from '@/lib/server-ledger';
import type { GovernanceProviderId } from '@/lib/types';

const claimSchema = z.object({
  id: z.enum(['participated', 'votingPower', 'delegated', 'proposalEnded']),
  threshold: z.number().int().min(1).max(100_000_000).optional(),
});

const attestRequestSchema = z.object({
  provider: z.enum(['snapshot', 'tally', 'demo']),
  daoSpace: z
    .string()
    .trim()
    .min(2, 'DAO space identifier is required.')
    .max(120)
    .regex(/^[a-zA-Z0-9._-]+$/, 'DAO space may only contain letters, numbers, dots, dashes, or underscores.'),
  proposalId: z
    .string()
    .trim()
    .min(1, 'Proposal ID is required.')
    .max(140)
    .regex(/^[a-zA-Z0-9._:-]+$/, 'Proposal ID contains unsupported characters.'),
  voterAddress: z
    .string()
    .trim()
    .min(4, 'Voter wallet address or identifier is required.')
    .max(120),
  claims: z.array(claimSchema).min(1, 'Select at least one claim to attest.').max(4),
  useLiveProvider: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Invalid JSON request payload.' },
        { status: 400 },
      );
    }

    const parsed = attestRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid ballot attestation request.',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        { status: 400 },
      );
    }

    const { provider, daoSpace, proposalId, voterAddress, claims, useLiveProvider } = parsed.data;

    if (!ALLOWLISTED_PROVIDERS[provider as GovernanceProviderId]) {
      return NextResponse.json(
        { error: 'Selected governance provider is not allowlisted.' },
        { status: 400 },
      );
    }

    // Fetch record from allowlisted upstream or deterministic civic provider
    const record = await fetchGovernanceRecord(
      provider,
      daoSpace,
      proposalId,
      voterAddress,
      useLiveProvider,
    );

    // Issue privacy-safe Primus zkTLS attestation certificate (vote choice excluded)
    const certificate = await issueBallotCertificate({
      provider,
      record,
      voterAddress,
      claimSelections: claims,
    });

    // Save in server-side verification cache so hash-only verification works seamlessly
    storeIssuedProof(certificate);

    return NextResponse.json({
      certificate,
      providerMeta: ALLOWLISTED_PROVIDERS[provider],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to generate ballot proof attestation.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
