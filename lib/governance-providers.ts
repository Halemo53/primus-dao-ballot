import crypto from 'crypto';
import type {
  GovernanceProposalSample,
  GovernanceProviderId,
  GovernanceProviderMeta,
} from './types';

export const ALLOWLISTED_PROVIDERS: Record<GovernanceProviderId, GovernanceProviderMeta> = {
  snapshot: {
    id: 'snapshot',
    name: 'Snapshot Governance Hub',
    shortName: 'Snapshot',
    allowlistedHost: 'hub.snapshot.org',
    endpointPath: '/api/votes/record',
    description:
      'Off-chain signed governance ballots indexed by Snapshot space and proposal CID.',
    supportedClaims: ['participated', 'votingPower', 'delegated', 'proposalEnded'],
  },
  tally: {
    id: 'tally',
    name: 'Tally Governor API',
    shortName: 'Tally',
    allowlistedHost: 'api.tally.xyz',
    endpointPath: '/v1/governance/ballots',
    description:
      'On-chain OpenZeppelin Governor proposals and delegation checkpoints indexed by Tally.',
    supportedClaims: ['participated', 'votingPower', 'delegated', 'proposalEnded'],
  },
  demo: {
    id: 'demo',
    name: 'Primus Civic Demo Registry',
    shortName: 'Civic Demo',
    allowlistedHost: 'governance.primus-demo.local',
    endpointPath: '/v1/ballots',
    description:
      'Deterministic governance provider for reproducible testing without external API keys.',
    supportedClaims: ['participated', 'votingPower', 'delegated', 'proposalEnded'],
  },
};

export const ALLOWLISTED_HOSTS = new Set<string>(
  Object.values(ALLOWLISTED_PROVIDERS).map((p) => p.allowlistedHost),
);

export const SAMPLE_PROPOSALS: GovernanceProposalSample[] = [
  {
    provider: 'snapshot',
    daoSpace: 'arbitrumfoundation.eth',
    daoName: 'Arbitrum DAO',
    proposalId: '0x9f4c2b81a7d3e05612c9f4b3d8a1e72f054b91ac82e3d4f5019ab72c48de6310',
    proposalTitle: 'AIP-1.24: Security Council Election Cadence Amendment',
    snapshotBlock: 254180200,
    endedAt: '2026-11-18T18:00:00Z',
    proposalEnded: true,
    quorumVotes: 132000000,
    totalParticipants: 18422,
    sampleWallet: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    sampleVotingPower: 14850,
    sampleDelegated: true,
  },
  {
    provider: 'snapshot',
    daoSpace: 'ens.eth',
    daoName: 'ENS DAO',
    proposalId: '0x3b8e1102a49c5718f2046d3a92b0c841d7e25f36a8410c2b9f38e15a72c4d908',
    proposalTitle: 'EP 5.14: Ecosystem Working Group Term Funding',
    snapshotBlock: 21104215,
    endedAt: '2026-11-04T15:30:00Z',
    proposalEnded: true,
    quorumVotes: 1000000,
    totalParticipants: 4921,
    sampleWallet: '0x4E83362442B8d1beC281594cEa3050c8EB01311C',
    sampleVotingPower: 2340,
    sampleDelegated: true,
  },
  {
    provider: 'tally',
    daoSpace: 'uniswapgovernance.eth',
    daoName: 'Uniswap DAO',
    proposalId: '74',
    proposalTitle: 'Uniswap v4 Canonical Cross-Chain Governance Bridge',
    snapshotBlock: 21210488,
    endedAt: '2026-12-01T22:00:00Z',
    proposalEnded: true,
    quorumVotes: 40000000,
    totalParticipants: 9104,
    sampleWallet: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    sampleVotingPower: 42100,
    sampleDelegated: true,
  },
  {
    provider: 'demo',
    daoSpace: 'optimism.eth',
    daoName: 'Optimism Collective',
    proposalId: 'PG-2026-042',
    proposalTitle: 'Season 8 Retroactive Public Goods Quorum Policy',
    snapshotBlock: 128440910,
    endedAt: '2026-12-10T12:00:00Z',
    proposalEnded: true,
    quorumVotes: 30000000,
    totalParticipants: 6318,
    sampleWallet: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
    sampleVotingPower: 1250,
    sampleDelegated: false,
  },
];

export const FORBIDDEN_PARSE_PATHS = [
  'choice',
  'choices',
  'vote.choice',
  '$.vote.choice',
  '$.choices',
  'reason',
  '$.vote.reason',
  'vp_by_strategy',
  '$.vote.vp_by_strategy',
  'balance',
  '$.wallet.balance',
];

export function isForbiddenParsePath(path: string): boolean {
  const normalized = path.trim().toLowerCase();
  return FORBIDDEN_PARSE_PATHS.some(
    (forbidden) =>
      normalized === forbidden ||
      normalized.includes('.choice') ||
      normalized.endsWith('choice') ||
      normalized.includes('choices') ||
      normalized.includes('reason') ||
      normalized.includes('strategy') ||
      normalized.includes('tokenbalance'),
  );
}

export function isAllowlistedProviderUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    // Block loopback, private, and link-local addresses
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.startsWith('169.254.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
    ) {
      return false;
    }
    return ALLOWLISTED_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

export function buildProviderEndpointUrl(
  provider: GovernanceProviderId,
  daoSpace: string,
  proposalId: string,
): string {
  const meta = ALLOWLISTED_PROVIDERS[provider];
  const safeSpace = encodeURIComponent(daoSpace.trim());
  const safeProposal = encodeURIComponent(proposalId.trim());
  return `https://${meta.allowlistedHost}${meta.endpointPath}?space=${safeSpace}&proposal=${safeProposal}`;
}

export interface RawGovernanceRecord {
  daoSpace: string;
  daoName: string;
  proposalId: string;
  proposalTitle: string;
  snapshotBlock: number;
  proposalEnded: boolean;
  endedAt: string;
  vote: {
    participated: boolean;
    votingPower: number;
    delegated: boolean;
    // Note: intentionally never passed into attestation parsePath or returned to client
    choice?: string;
  };
  dataSource: 'live_api' | 'deterministic_demo';
}

function deriveDaoName(space: string): string {
  const clean = space.replace(/\.eth$/i, '').replace(/[-_.]+/g, ' ').trim();
  if (!clean) return 'Governance Collective';
  return clean
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') + ' DAO';
}

export function getDeterministicGovernanceRecord(
  provider: GovernanceProviderId,
  daoSpace: string,
  proposalId: string,
  voterAddress: string,
): RawGovernanceRecord {
  const normalizedSpace = daoSpace.trim().toLowerCase();
  const normalizedProposal = proposalId.trim().toLowerCase();
  const normalizedVoter = voterAddress.trim().toLowerCase();

  const sample = SAMPLE_PROPOSALS.find(
    (s) =>
      s.daoSpace.toLowerCase() === normalizedSpace &&
      s.proposalId.toLowerCase() === normalizedProposal,
  );

  // Deterministic pseudo-values for non-sample inputs
  const seed = crypto
    .createHash('sha256')
    .update(`${provider}:${normalizedSpace}:${normalizedProposal}:${normalizedVoter}`)
    .digest();

  const matchesSampleWallet =
    sample && sample.sampleWallet.toLowerCase() === normalizedVoter;

  const votingPower = matchesSampleWallet
    ? sample.sampleVotingPower
    : 120 + (seed.readUInt16BE(0) % 24500);

  const delegated = matchesSampleWallet ? sample.sampleDelegated : seed[2] % 4 !== 0;

  return {
    daoSpace: sample ? sample.daoSpace : daoSpace.trim(),
    daoName: sample ? sample.daoName : deriveDaoName(daoSpace),
    proposalId: sample ? sample.proposalId : proposalId.trim(),
    proposalTitle: sample
      ? sample.proposalTitle
      : `Governance Proposal ${proposalId.trim().slice(0, 18)}`,
    snapshotBlock: sample ? sample.snapshotBlock : 20000000 + (seed.readUInt32BE(4) % 1500000),
    proposalEnded: sample ? sample.proposalEnded : true,
    endedAt: sample ? sample.endedAt : '2026-12-01T18:00:00Z',
    vote: {
      participated: true,
      votingPower,
      delegated,
      // Present internally solely to verify our privacy filter excludes it
      choice: seed[5] % 2 === 0 ? 'FOR' : 'AGAINST',
    },
    dataSource: 'deterministic_demo',
  };
}

export async function fetchGovernanceRecord(
  provider: GovernanceProviderId,
  daoSpace: string,
  proposalId: string,
  voterAddress: string,
  useLiveProvider?: boolean,
): Promise<RawGovernanceRecord> {
  // Attempt live Snapshot GraphQL query only when explicitly requested and allowed
  if (useLiveProvider && provider === 'snapshot') {
    const endpoint = process.env.SNAPSHOT_GRAPHQL_URL || 'https://hub.snapshot.org/graphql';
    if (isAllowlistedProviderUrl(endpoint)) {
      try {
        const query = `
          query BallotLookup($proposal: String!, $voter: String!) {
            proposal(id: $proposal) {
              id
              title
              state
              snapshot
              end
              space { id name }
            }
            votes(where: { proposal: $proposal, voter: $voter }, first: 1) {
              id
              vp
              created
            }
          }
        `;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (process.env.GOVERNANCE_PROVIDER_TOKEN) {
          headers['Authorization'] = `Bearer ${process.env.GOVERNANCE_PROVIDER_TOKEN}`;
        }
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            query,
            variables: {
              proposal: proposalId.trim(),
              voter: voterAddress.trim(),
            },
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            data?: {
              proposal?: {
                id: string;
                title: string;
                state: string;
                snapshot: string;
                end: number;
                space?: { id: string; name: string };
              } | null;
              votes?: Array<{ id: string; vp: number; created: number }>;
            };
          };
          const proposal = json.data?.proposal;
          const vote = json.data?.votes?.[0];
          if (proposal) {
            return {
              daoSpace: proposal.space?.id || daoSpace.trim(),
              daoName: proposal.space?.name || deriveDaoName(daoSpace),
              proposalId: proposal.id,
              proposalTitle: proposal.title,
              snapshotBlock: Number(proposal.snapshot) || 0,
              proposalEnded: proposal.state === 'closed',
              endedAt: proposal.end
                ? new Date(proposal.end * 1000).toISOString()
                : new Date().toISOString(),
              vote: {
                participated: Boolean(vote),
                votingPower: Math.floor(vote?.vp ?? 0),
                delegated: false,
              },
              dataSource: 'live_api',
            };
          }
        }
      } catch {
        // Fall through cleanly to deterministic demo record when upstream is unreachable
      }
    }
  }

  return getDeterministicGovernanceRecord(provider, daoSpace, proposalId, voterAddress);
}
