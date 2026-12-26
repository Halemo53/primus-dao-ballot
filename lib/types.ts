export type GovernanceProviderId = 'snapshot' | 'tally' | 'demo';

export type ClaimPresetId =
  | 'participated'
  | 'votingPower'
  | 'delegated'
  | 'proposalEnded';

export type AttestationMode = 'primus_zktls_live' | 'primus_zktls_demo';

export type VerificationStatus = 'verified' | 'revoked' | 'invalid';

export type ChainTargetId = 'base-sepolia' | 'bsc-testnet';

export interface GovernanceProviderMeta {
  id: GovernanceProviderId;
  name: string;
  shortName: string;
  allowlistedHost: string;
  endpointPath: string;
  description: string;
  supportedClaims: ClaimPresetId[];
}

export interface GovernanceProposalSample {
  provider: GovernanceProviderId;
  daoSpace: string;
  daoName: string;
  proposalId: string;
  proposalTitle: string;
  snapshotBlock: number;
  endedAt: string;
  proposalEnded: boolean;
  quorumVotes: number;
  totalParticipants: number;
  sampleWallet: string;
  sampleVotingPower: number;
  sampleDelegated: boolean;
}

export interface ClaimSelection {
  id: ClaimPresetId;
  threshold?: number;
}

export interface EvaluatedClaim {
  id: ClaimPresetId;
  label: string;
  expression: string;
  parsePath: string;
  satisfied: boolean;
  threshold?: number;
  note: string;
}

export interface AttestationEnvelope {
  mode: AttestationMode;
  sdkPackage: '@primuslabs/zktls-core-sdk';
  requestParams: {
    url: string;
    method: 'GET';
    parsePath: string[];
    parseType: 'json';
    redactedHeaders: string[];
  };
  signature: string;
  algorithm: string;
  issuedAt: string;
  nonce: string;
  attestationId: string;
}

export interface OnChainRecord {
  chainId: number;
  chainKey: ChainTargetId;
  chainName: string;
  contractAddress: string;
  txHash: string;
  blockNumber: number;
  recordedAt: string;
  mock: boolean;
  explorerUrl?: string;
}

export interface BallotProofCertificate {
  version: '1.0';
  recordNumber: string;
  proofHash: string;
  daoSpace: string;
  daoName: string;
  proposalId: string;
  proposalTitle: string;
  snapshotBlock: number;
  provider: GovernanceProviderId;
  providerName: string;
  voterRedacted: string;
  voterCommitment: string;
  claims: EvaluatedClaim[];
  privacyDeclaration: {
    voteChoiceAttested: false;
    voteChoiceStatus: 'OMITTED_BY_DESIGN';
    rawVotingPowerExposed: false;
    providerCredentialsExposed: false;
    excludedFields: string[];
  };
  attestation: AttestationEnvelope;
  status: VerificationStatus;
  issuedAt: string;
  expiresAt?: string;
  dataSource: 'live_api' | 'deterministic_demo';
  onChain?: OnChainRecord;
}

export interface VerificationCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface VerificationResult {
  valid: boolean;
  status: 'verified' | 'invalid' | 'not_found';
  checkedAt: string;
  proofHash?: string;
  recordNumber?: string;
  summary: string;
  checks: VerificationCheckItem[];
  certificate?: BallotProofCertificate;
}

export interface AttestRequestPayload {
  provider: GovernanceProviderId;
  daoSpace: string;
  proposalId: string;
  voterAddress: string;
  claims: ClaimSelection[];
  useLiveProvider?: boolean;
}
