import type { BallotProofCertificate } from './types';
import { getDeterministicGovernanceRecord } from './governance-providers';
import { issueBallotCertificate } from './primus-zktls';
import { buildSimulatedOnChainRecord } from './ballot-registry-contract';

const globalForLedger = globalThis as unknown as {
  __primusIssuedProofs?: Map<string, BallotProofCertificate>;
  __primusSeeded?: boolean;
};

function getMap(): Map<string, BallotProofCertificate> {
  if (!globalForLedger.__primusIssuedProofs) {
    globalForLedger.__primusIssuedProofs = new Map();
  }
  return globalForLedger.__primusIssuedProofs;
}

export function storeIssuedProof(cert: BallotProofCertificate) {
  const map = getMap();
  map.set(cert.proofHash.toLowerCase(), cert);
}

export function findIssuedProofByHash(proofHash: string): BallotProofCertificate | undefined {
  return getMap().get(proofHash.trim().toLowerCase());
}

export async function getOrCreateSeededCertificates(): Promise<BallotProofCertificate[]> {
  const map = getMap();
  if (globalForLedger.__primusSeeded && map.size >= 3) {
    return Array.from(map.values()).slice(0, 4);
  }

  const seedSpecs = [
    {
      provider: 'snapshot' as const,
      daoSpace: 'arbitrumfoundation.eth',
      proposalId: '0x9f4c2b81a7d3e05612c9f4b3d8a1e72f054b91ac82e3d4f5019ab72c48de6310',
      voterAddress: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      claims: [
        { id: 'participated' as const },
        { id: 'votingPower' as const, threshold: 1000 },
        { id: 'delegated' as const },
        { id: 'proposalEnded' as const },
      ],
      chain: 'base-sepolia' as const,
    },
    {
      provider: 'tally' as const,
      daoSpace: 'uniswapgovernance.eth',
      proposalId: '74',
      voterAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      claims: [
        { id: 'participated' as const },
        { id: 'votingPower' as const, threshold: 10000 },
        { id: 'proposalEnded' as const },
      ],
      chain: 'bsc-testnet' as const,
    },
    {
      provider: 'snapshot' as const,
      daoSpace: 'ens.eth',
      proposalId: '0x3b8e1102a49c5718f2046d3a92b0c841d7e25f36a8410c2b9f38e15a72c4d908',
      voterAddress: '0x4E83362442B8d1beC281594cEa3050c8EB01311C',
      claims: [
        { id: 'participated' as const },
        { id: 'votingPower' as const, threshold: 1000 },
      ],
    },
    {
      provider: 'demo' as const,
      daoSpace: 'optimism.eth',
      proposalId: 'PG-2026-042',
      voterAddress: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
      claims: [
        { id: 'participated' as const },
        { id: 'votingPower' as const, threshold: 100 },
        { id: 'proposalEnded' as const },
      ],
    },
  ];

  const results: BallotProofCertificate[] = [];
  for (const spec of seedSpecs) {
    const raw = getDeterministicGovernanceRecord(
      spec.provider,
      spec.daoSpace,
      spec.proposalId,
      spec.voterAddress,
    );
    const cert = await issueBallotCertificate({
      provider: spec.provider,
      record: raw,
      voterAddress: spec.voterAddress,
      claimSelections: spec.claims,
    });
    if (spec.chain) {
      cert.onChain = buildSimulatedOnChainRecord(cert.proofHash, spec.chain);
    }
    storeIssuedProof(cert);
    results.push(cert);
  }
  globalForLedger.__primusSeeded = true;
  return results;
}
