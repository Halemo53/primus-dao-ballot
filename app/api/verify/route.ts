import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildCanonicalPayloadForHash,
  computeProofHash,
  containsForbiddenChoiceField,
  verifyCanonicalSignature,
} from '@/lib/primus-zktls';
import {
  isAllowlistedProviderUrl,
  isForbiddenParsePath,
} from '@/lib/governance-providers';
import { findIssuedProofByHash, getOrCreateSeededCertificates } from '@/lib/server-ledger';
import type { BallotProofCertificate, VerificationCheckItem, VerificationResult } from '@/lib/types';

const evaluatedClaimSchema = z.object({
  id: z.enum(['participated', 'votingPower', 'delegated', 'proposalEnded']),
  label: z.string(),
  expression: z.string(),
  parsePath: z.string(),
  satisfied: z.boolean(),
  threshold: z.number().optional(),
  note: z.string(),
});

const certificateSchema = z.object({
  version: z.literal('1.0'),
  recordNumber: z.string(),
  proofHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  daoSpace: z.string(),
  daoName: z.string(),
  proposalId: z.string(),
  proposalTitle: z.string(),
  snapshotBlock: z.number(),
  provider: z.enum(['snapshot', 'tally', 'demo']),
  providerName: z.string(),
  voterRedacted: z.string(),
  voterCommitment: z.string(),
  claims: z.array(evaluatedClaimSchema).min(1),
  privacyDeclaration: z.object({
    voteChoiceAttested: z.literal(false),
    voteChoiceStatus: z.literal('OMITTED_BY_DESIGN'),
    rawVotingPowerExposed: z.literal(false),
    providerCredentialsExposed: z.literal(false),
    excludedFields: z.array(z.string()),
  }),
  attestation: z.object({
    mode: z.enum(['primus_zktls_live', 'primus_zktls_demo']),
    sdkPackage: z.literal('@primuslabs/zktls-core-sdk'),
    requestParams: z.object({
      url: z.string(),
      method: z.literal('GET'),
      parsePath: z.array(z.string()),
      parseType: z.literal('json'),
      redactedHeaders: z.array(z.string()),
    }),
    signature: z.string(),
    algorithm: z.string(),
    issuedAt: z.string(),
    nonce: z.string(),
    attestationId: z.string(),
  }),
  status: z.enum(['verified', 'revoked', 'invalid']),
  issuedAt: z.string(),
  dataSource: z.enum(['live_api', 'deterministic_demo']),
});

function verifyCertificateIntegrity(cert: BallotProofCertificate, rawInput: unknown): VerificationResult {
  const checks: VerificationCheckItem[] = [];

  // 1. Forbidden vote-choice field check
  const hasChoiceField = containsForbiddenChoiceField(rawInput);
  checks.push({
    id: 'privacy_choice_omitted',
    label: 'Vote choice omitted by design',
    passed: !hasChoiceField && cert.privacyDeclaration.voteChoiceAttested === false,
    detail: !hasChoiceField
      ? 'No vote direction or ballot choice field is present in this certificate.'
      : 'Rejected: certificate payload contains a forbidden vote-choice field.',
  });

  // 2. Provider URL allowlist & parsePath safety
  const allowlistedUrl = isAllowlistedProviderUrl(cert.attestation.requestParams.url);
  const forbiddenPathFound = cert.attestation.requestParams.parsePath.some((p) =>
    isForbiddenParsePath(p),
  );
  checks.push({
    id: 'provider_allowlist',
    label: 'Allowlisted governance provider & safe parsePath',
    passed: allowlistedUrl && !forbiddenPathFound,
    detail:
      allowlistedUrl && !forbiddenPathFound
        ? `Source host verified against civic allowlist; ${cert.attestation.requestParams.parsePath.length} safe extraction path(s).`
        : 'Source endpoint or parsePath violates privacy or allowlist policy.',
  });

  // 3. Canonical proof hash recomputation
  const canonical = buildCanonicalPayloadForHash({
    version: cert.version,
    recordNumber: cert.recordNumber,
    daoSpace: cert.daoSpace,
    daoName: cert.daoName,
    proposalId: cert.proposalId,
    proposalTitle: cert.proposalTitle,
    snapshotBlock: cert.snapshotBlock,
    provider: cert.provider,
    voterRedacted: cert.voterRedacted,
    voterCommitment: cert.voterCommitment,
    claims: cert.claims,
    issuedAt: cert.issuedAt,
    nonce: cert.attestation.nonce,
  });
  const recomputedHash = computeProofHash(canonical);
  const hashMatches = recomputedHash.toLowerCase() === cert.proofHash.toLowerCase();
  checks.push({
    id: 'canonical_hash',
    label: 'Canonical proof hash integrity',
    passed: hashMatches,
    detail: hashMatches
      ? 'SHA-256 hash matches all attested claims, proposal metadata, and commitment fields.'
      : 'Tampering detected: recomputed SHA-256 hash does not match the stated proof hash.',
  });

  // 4. Cryptographic attestation signature verification
  const signatureValid = verifyCanonicalSignature(
    cert.proofHash,
    cert.issuedAt,
    cert.attestation.nonce,
    cert.attestation.signature,
  );
  checks.push({
    id: 'attestation_signature',
    label: 'Attestation envelope signature',
    passed: signatureValid,
    detail: signatureValid
      ? `Signature confirmed using ${cert.attestation.algorithm}.`
      : 'Signature could not be verified with the active attestation authority.',
  });

  // 5. Claim predicate satisfaction
  const allClaimsSatisfied = cert.claims.every((c) => c.satisfied);
  checks.push({
    id: 'claims_satisfied',
    label: 'Claim predicates evaluated true',
    passed: allClaimsSatisfied,
    detail: allClaimsSatisfied
      ? `All ${cert.claims.length} attested governance claim(s) satisfied.`
      : 'One or more requested claim predicates were not satisfied.',
  });

  const valid = checks.every((c) => c.passed);

  return {
    valid,
    status: valid ? 'verified' : 'invalid',
    checkedAt: new Date().toISOString(),
    proofHash: cert.proofHash,
    recordNumber: cert.recordNumber,
    summary: valid
      ? 'Independent verification succeeded. Participation claims are authentic and vote choice remains redacted.'
      : 'Verification failed. One or more integrity, signature, or privacy checks did not pass.',
    checks,
    certificate: cert,
  };
}

export async function POST(req: NextRequest) {
  try {
    await getOrCreateSeededCertificates();

    const body = (await req.json().catch(() => null)) as {
      input?: unknown;
      proofHash?: string;
      certificate?: unknown;
    } | null;

    if (!body) {
      return NextResponse.json(
        { error: 'Provide a proof JSON certificate or proof hash to verify.' },
        { status: 400 },
      );
    }

    // Hash-only lookup path
    const rawCandidate =
      typeof body.proofHash === 'string'
        ? body.proofHash.trim()
        : typeof body.input === 'string'
          ? body.input.trim()
          : '';

    if (rawCandidate && /^0x[a-fA-F0-9]{64}$/.test(rawCandidate)) {
      const found = findIssuedProofByHash(rawCandidate);
      if (!found) {
        const notFound: VerificationResult = {
          valid: false,
          status: 'not_found',
          checkedAt: new Date().toISOString(),
          proofHash: rawCandidate,
          summary:
            'No matching proof hash found in the active registry cache. Paste the full proof JSON certificate for offline cryptographic verification.',
          checks: [
            {
              id: 'registry_lookup',
              label: 'Proof hash lookup',
              passed: false,
              detail: 'Hash was not issued in the current registry session.',
            },
          ],
        };
        return NextResponse.json(notFound);
      }
      return NextResponse.json(verifyCertificateIntegrity(found, found));
    }

    // Parse full JSON certificate string or object
    let rawObject: unknown = body.certificate ?? body.input;
    if (typeof rawObject === 'string') {
      try {
        rawObject = JSON.parse(rawObject);
      } catch {
        return NextResponse.json(
          {
            valid: false,
            status: 'invalid',
            checkedAt: new Date().toISOString(),
            summary: 'Input is neither a valid 66-character proof hash nor valid JSON certificate.',
            checks: [
              {
                id: 'json_syntax',
                label: 'Certificate JSON syntax',
                passed: false,
                detail: 'Could not parse the submitted text as JSON.',
              },
            ],
          } satisfies VerificationResult,
          { status: 200 },
        );
      }
    }

    if (!rawObject || typeof rawObject !== 'object') {
      return NextResponse.json(
        { error: 'Invalid verification input.' },
        { status: 400 },
      );
    }

    const parsedCert = certificateSchema.safeParse(rawObject);
    if (!parsedCert.success) {
      return NextResponse.json({
        valid: false,
        status: 'invalid',
        checkedAt: new Date().toISOString(),
        summary: 'Submitted document does not conform to the Primus DAO Ballot Certificate v1.0 schema.',
        checks: [
          {
            id: 'schema_validation',
            label: 'Certificate schema compliance',
            passed: false,
            detail: parsedCert.error.issues[0]?.message || 'Required fields are missing or malformed.',
          },
          {
            id: 'privacy_choice_omitted',
            label: 'Vote choice omitted by design',
            passed: !containsForbiddenChoiceField(rawObject),
            detail: containsForbiddenChoiceField(rawObject)
              ? 'Forbidden vote-choice field detected in submitted document.'
              : 'No forbidden vote-choice field detected.',
          },
        ],
      } satisfies VerificationResult);
    }

    return NextResponse.json(
      verifyCertificateIntegrity(parsedCert.data as BallotProofCertificate, rawObject),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Verification failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
