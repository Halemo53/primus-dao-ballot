import type { ChainTargetId, OnChainRecord } from './types';

export interface ChainConfig {
  key: ChainTargetId;
  chainId: number;
  chainHex: string;
  name: string;
  nativeSymbol: string;
  explorerBase: string;
  contractAddress: string;
}

export const SUPPORTED_TESTNETS: Record<ChainTargetId, ChainConfig> = {
  'base-sepolia': {
    key: 'base-sepolia',
    chainId: 84532,
    chainHex: '0x14a34',
    name: 'Base Sepolia',
    nativeSymbol: 'ETH',
    explorerBase: 'https://sepolia.basescan.org',
    contractAddress:
      process.env.NEXT_PUBLIC_BALLOT_REGISTRY_BASE_SEPOLIA ||
      '0x000000000000000000000000000000000000dEaD',
  },
  'bsc-testnet': {
    key: 'bsc-testnet',
    chainId: 97,
    chainHex: '0x61',
    name: 'BSC Testnet',
    nativeSymbol: 'tBNB',
    explorerBase: 'https://testnet.bscscan.com',
    contractAddress:
      process.env.NEXT_PUBLIC_BALLOT_REGISTRY_BSC_TESTNET ||
      '0x000000000000000000000000000000000000dEaD',
  },
};

export const BALLOT_PROOF_REGISTRY_SOLIDITY = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title BallotProofRegistry
/// @notice Anchors privacy-preserving Primus zkTLS ballot proof hashes.
///         Vote choices, wallet holdings, and provider credentials are never stored.
contract BallotProofRegistry {
    struct ProofEntry {
        bytes32 proofHash;
        string daoSpace;
        string proposalId;
        address submitter;
        uint64 recordedAt;
        bool exists;
    }

    mapping(bytes32 => ProofEntry) private entries;

    event BallotProofRecorded(
        bytes32 indexed proofHash,
        string daoSpace,
        string proposalId,
        address indexed submitter,
        uint64 recordedAt
    );

    error ProofAlreadyRecorded(bytes32 proofHash);
    error InvalidProofHash();

    function recordProof(
        bytes32 proofHash,
        string calldata daoSpace,
        string calldata proposalId
    ) external {
        if (proofHash == bytes32(0)) revert InvalidProofHash();
        if (entries[proofHash].exists) revert ProofAlreadyRecorded(proofHash);

        uint64 timestamp = uint64(block.timestamp);
        entries[proofHash] = ProofEntry({
            proofHash: proofHash,
            daoSpace: daoSpace,
            proposalId: proposalId,
            submitter: msg.sender,
            recordedAt: timestamp,
            exists: true
        });

        emit BallotProofRecorded(proofHash, daoSpace, proposalId, msg.sender, timestamp);
    }

    function getProof(bytes32 proofHash) external view returns (ProofEntry memory) {
        return entries[proofHash];
    }

    function isRecorded(bytes32 proofHash) external view returns (bool) {
        return entries[proofHash].exists;
    }
}`;

export const BALLOT_PROOF_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'recordProof',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'proofHash', type: 'bytes32' },
      { name: 'daoSpace', type: 'string' },
      { name: 'proposalId', type: 'string' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'isRecorded',
    stateMutability: 'view',
    inputs: [{ name: 'proofHash', type: 'bytes32' }],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const;

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

export async function connectMetaMaskWallet(): Promise<string> {
  if (typeof window === 'undefined') {
    throw new Error('Wallet connection is only available in the browser.');
  }
  const eth = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
  if (!eth) {
    throw new Error('No EIP-1193 wallet extension detected. Use simulated registry mode instead.');
  }
  const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
  if (!accounts || accounts.length === 0) {
    throw new Error('Wallet connection request returned no account.');
  }
  return accounts[0];
}

export function buildSimulatedOnChainRecord(
  proofHash: string,
  chainKey: ChainTargetId,
): OnChainRecord {
  const chain = SUPPORTED_TESTNETS[chainKey];
  const cleanHash = proofHash.replace(/^0x/, '');
  const txHash =
    '0x' +
    (cleanHash.slice(0, 32) + cleanHash.slice(16, 48)).padEnd(64, 'a').slice(0, 64);
  const seedInt = parseInt(cleanHash.slice(0, 8) || '1234', 16);
  const blockNumber =
    chainKey === 'base-sepolia' ? 19400000 + (seedInt % 250000) : 45800000 + (seedInt % 250000);

  return {
    chainId: chain.chainId,
    chainKey: chain.key,
    chainName: chain.name,
    contractAddress: chain.contractAddress,
    txHash,
    blockNumber,
    recordedAt: new Date().toISOString(),
    mock: true,
    explorerUrl: `${chain.explorerBase}/tx/${txHash}`,
  };
}
