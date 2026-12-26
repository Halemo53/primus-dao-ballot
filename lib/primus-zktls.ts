import crypto from 'crypto';
import type {
  AttestationEnvelope,
  BallotProofCertificate,
  ClaimPresetId,
  ClaimSelection,
  EvaluatedClaim,
  GovernanceProviderId,
} from './types';
import {
  ALLOWLISTED_PROVIDERS,
  buildProviderEndpointUrl,
  isAllowlistedProviderUrl,
  isForbiddenParsePath,
  type RawGovernanceRecord,
} from './governance-providers';
import { claimPresetLabel, redactWalletAddress } from './format';

const globalForKey = globalThis as unknown as {
  __primusDemoSigningKey?: string;
};

function getSigningSecret(): string {
  const configured = process.env.ATTESTATION_SIGNING_SECRET?.trim();
  if (configured) return configured;
  if (!globalForKey.__primusDemoSigningKey) {
    globalForKey.__primusDemoSigningKey = crypto.randomBytes(32).toString('hex');
  }
  return globalForKey.__primusDemoSigningKey;
}

export function extractAllowedField(record: RawGovernanceRecord, parsePath: string): unknown {
  if (isForbiddenParsePath(parsePath)) {
    throw new Error(`Refused forbidden privacy-sensitive parsePath: ${parsePath}`);
  }
  switch (parsePath) {
    case '$.vote.participated':
      return Boolean(record.vote.participated);
    case '$.vote.votingPower':
      return Number(record.vote.votingPower);
    case '$.vote.delegated':
      return Boolean(record.vote.delegated);
    case '$.proposal.ended':
      return Boolean(record.proposalEnded);
    default:
      throw new Error(`Unsupported parsePath: ${parsePath}`);
  }
}

export function evaluateBallotClaims(
  record: RawGovernanceRecord,
  selections: ClaimSelection[],
): EvaluatedClaim[] {
  return selections.map((sel) => {
    switch (sel.id) {
      case 'participated': {
        const parsePath = '$.vote.participated';
        const value = Boolean(extractAllowedField(record, parsePath));
        return {
          id: 'participated',
          label: claimPresetLabel('participated'),
          expression: 'participated === true',
          parsePath,
          satisfied: value === true,
          note: value
            ? 'Verified voter cast a ballot within the proposal window.'
            : 'No recorded ballot found for this wallet on the selected proposal.',
        };
      }
      case 'votingPower': {
        const threshold = Math.max(1, Math.floor(sel.threshold ?? 100));
        const parsePath = '$.vote.votingPower';
        const value = Number(extractAllowedField(record, parsePath));
        const satisfied = value >= threshold;
        return {
          id: 'votingPower',
          label: claimPresetLabel('votingPower', threshold),
          expression: `votingPower >= ${threshold}`,
          parsePath,
          threshold,
          satisfied,
          note: satisfied
            ? `Snapshot power met or exceeded ${threshold.toLocaleString('en-US')} VP (exact balance withheld).`
            : `Snapshot power fell below ${threshold.toLocaleString('en-US')} VP (exact balance withheld).`,
        };
      }
      case 'delegated': {
        const parsePath = '$.vote.delegated';
        const value = Boolean(extractAllowedField(record, parsePath));
        return {
          id: 'delegated',
          label: claimPresetLabel('delegated'),
          expression: 'delegated === true',
          parsePath,
          satisfied: value === true,
          note: value
            ? 'Active delegation authority confirmed at the snapshot block.'
            : 'No active delegation record found at the snapshot block.',
        };
      }
      case 'proposalEnded': {
        const parsePath = '$.proposal.ended';
        const value = Boolean(extractAllowedField(record, parsePath));
        return {
          id: 'proposalEnded',
          label: claimPresetLabel('proposalEnded'),
          expression: 'proposalEnded === true',
          parsePath,
          satisfied: value === true,
          note: value
            ? 'Proposal voting period has closed and tallies are finalized.'
            : 'Proposal voting window remains open.',
        };
      }
    }
  });
}

export function buildCanonicalPayloadForHash(cert: {
  version: string;
  recordNumber: string;
  daoSpace: string;
  daoName: string;
  proposalId: string;
  proposalTitle: string;
  snapshotBlock: number;
  provider: GovernanceProviderId;
  voterRedacted: string;
  voterCommitment: string;
  claims: EvaluatedClaim[];
  issuedAt: string;
  nonce: string;
}): string {
  return JSON.stringify({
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
    claims: cert.claims.map((c) => ({
      id: c.id,
      expression: c.expression,
      parsePath: c.parsePath,
      satisfied: c.satisfied,
      threshold: c.threshold ?? null,
    })),
    voteChoiceAttested: false,
    issuedAt: cert.issuedAt,
    nonce: cert.nonce,
  });
}

export function computeProofHash(canonicalPayload: string): string {
  return '0x' + crypto.createHash('sha256').update(canonicalPayload).digest('hex');
}

export function signCanonicalHash(proofHash: string, issuedAt: string, nonce: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${proofHash}|${issuedAt}|${nonce}`)
    .digest('hex');
}

export function verifyCanonicalSignature(
  proofHash: string,
  issuedAt: string,
  nonce: string,
  signature: string,
): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = signCanonicalHash(proofHash, issuedAt, nonce);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(signature, 'hex'),
    );
  } catch {
    return false;
  }
}

interface PrimusSdkInstance {
  init: (appId: string, appSecret: string) => Promise<void>;
  generateRequestParams: (params: Record<string, unknown>) => Promise<unknown>;
  startAttestation: (attestation: unknown) => Promise<unknown>;
  verifyAttestation: (signedAttestation: unknown) => Promise<boolean>;
}

async function tryLoadLivePrimusSdk(): Promise<PrimusSdkInstance | null> {
  const appId = process.env.PRIMUS_APP_ID?.trim();
  const appSecret = process.env.PRIMUS_APP_SECRET?.trim();
  if (!appId || !appSecret) {
    return null;
  }
  try {
    const pkgName = '@primuslabs/zktls-core-sdk';
    const mod = (await import(/* webpackIgnore: true */ pkgName)) as {
      PrimusZKTLS?: new () => PrimusSdkInstance;
    };
    if (!mod?.PrimusZKTLS) return null;
    const client = new mod.PrimusZKTLS();
    await client.init(appId, appSecret);
    return client;
  } catch {
    return null;
  }
}

export async function issueBallotCertificate(params: {
  provider: GovernanceProviderId;
  record: RawGovernanceRecord;
  voterAddress: string;
  claimSelections: ClaimSelection[];
}): Promise<BallotProofCertificate> {
  const { provider, record, voterAddress, claimSelections } = params;
  const providerMeta = ALLOWLISTED_PROVIDERS[provider];
  const endpointUrl = buildProviderEndpointUrl(provider, record.daoSpace, record.proposalId);

  if (!isAllowlistedProviderUrl(endpointUrl)) {
    throw new Error('Provider endpoint is not on the civic allowlist.');
  }

  const claims = evaluateBallotClaims(record, claimSelections);
  const parsePaths = claims.map((c) => c.parsePath);

  for (const path of parsePaths) {
    if (isForbiddenParsePath(path)) {
      throw new Error(`Forbidden parsePath blocked: ${path}`);
    }
  }

  const issuedAt = new Date().toISOString();
  const nonce = crypto.randomBytes(12).toString('hex');
  const attestationId = `att_${crypto.randomBytes(8).toString('hex')}`;
  const voterCommitment =
    '0x' +
    crypto
      .createHash('sha256')
      .update(`${record.daoSpace}:${record.proposalId}:${voterAddress.trim().toLowerCase()}:${nonce}`)
      .digest('hex')
      .slice(0, 32);

  const shortSuffix = crypto
    .createHash('sha256')
    .update(`${record.proposalId}:${issuedAt}:${nonce}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  const recordNumber = `PDB-${new Date().getUTCFullYear()}-${shortSuffix}`;

  const canonical = buildCanonicalPayloadForHash({
    version: '1.0',
    recordNumber,
    daoSpace: record.daoSpace,
    daoName: record.daoName,
    proposalId: record.proposalId,
    proposalTitle: record.proposalTitle,
    snapshotBlock: record.snapshotBlock,
    provider,
    voterRedacted: redactWalletAddress(voterAddress),
    voterCommitment,
    claims,
    issuedAt,
    nonce,
  });

  const proofHash = computeProofHash(canonical);

  let attestationMode: AttestationEnvelope['mode'] = 'primus_zktls_demo';
  let signature = signCanonicalHash(proofHash, issuedAt, nonce);
  let algorithm = 'HMAC-SHA256 (Primus zkTLS Demo Envelope)';

  // Exact @primuslabs/zktls-core-sdk flow when PRIMUS_APP_ID / PRIMUS_APP_SECRET are configured
  const livePrimus = await tryLoadLivePrimusSdk();
  if (livePrimus) {
    const providerToken = process.env.GOVERNANCE_PROVIDER_TOKEN?.trim();
    const requestParams = {
      url: endpointUrl,
      method: 'GET',
      header: providerToken ? { Authorization: `Bearer ${providerToken}` } : {},
      body: '',
      parsePath: parsePaths[0] ?? '$.vote.participated',
      parseType: 'json',
    };
    try {
      const request = await livePrimus.generateRequestParams(requestParams);
      const signedAttestation = await livePrimus.startAttestation(request);
      const isValid = await livePrimus.verifyAttestation(signedAttestation);
      if (isValid) {
        attestationMode = 'primus_zktls_live';
        algorithm = 'Primus zkTLS Attestation + Server Signature';
        // Still attach deterministic envelope hash signature for offline self-verification
        signature = signCanonicalHash(proofHash, issuedAt, nonce);
      }
    } catch {
      // Fallback safely to demo attestation envelope without exposing credentials
    }
  }

  const allSatisfied = claims.every((c) => c.satisfied);

  return {
    version: '1.0',
    recordNumber,
    proofHash,
    daoSpace: record.daoSpace,
    daoName: record.daoName,
    proposalId: record.proposalId,
    proposalTitle: record.proposalTitle,
    snapshotBlock: record.snapshotBlock,
    provider,
    providerName: providerMeta.name,
    voterRedacted: redactWalletAddress(voterAddress),
    voterCommitment,
    claims,
    privacyDeclaration: {
      voteChoiceAttested: false,
      voteChoiceStatus: 'OMITTED_BY_DESIGN',
      rawVotingPowerExposed: false,
      providerCredentialsExposed: false,
      excludedFields: [
        'vote.choice',
        'vote.reason',
        'vote.vp_by_strategy',
        'wallet.fullAddress',
        'wallet.tokenBalances',
        'provider.authorizationHeader',
      ],
    },
    attestation: {
      mode: attestationMode,
      sdkPackage: '@primuslabs/zktls-core-sdk',
      requestParams: {
        url: endpointUrl,
        method: 'GET',
        parsePath: parsePaths,
        parseType: 'json',
        redactedHeaders: ['Authorization: Bearer [REDACTED]'],
      },
      signature,
      algorithm,
      issuedAt,
      nonce,
      attestationId,
    },
    status: allSatisfied ? 'verified' : 'invalid',
    issuedAt,
    dataSource: record.dataSource,
  };
}

export function getDefaultClaimSelections(): ClaimSelection[] {
  return [
    { id: 'participated' },
    { id: 'votingPower', threshold: 1000 },
    { id: 'proposalEnded' },
  ];
}

export function isValidClaimPresetId(id: string): id is ClaimPresetId {
  return ['participated', 'votingPower', 'delegated', 'proposalEnded'].includes(id);
}

export function containsForbiddenChoiceField(input: unknown): boolean {
  if (!input || typeof input !== 'object') return false;
  const check = (obj: unknown, path: string): boolean => {
    if (!obj || typeof obj !== 'object') return false;
    if (Array.isArray(obj)) {
      return obj.some((item, i) => check(item, `${path}[${i}]`));
    }
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const lower = key.toLowerCase();
      // Ignore our explicit privacyDeclaration boolean/status fields
      if (lower === 'votechoiceattested' || lower === 'votechoicestatus' || lower === 'excludedfields') {
        continue;
      }
      if (lower === 'choice' || lower === 'choices' || lower === 'votechoice') {
        return true;
      }
      if (typeof value === 'object' && value !== null) {
        if (check(value, `${path}.${key}`)) return true;
      }
    }
    return false;
  };
  return check(input, '$');
}
