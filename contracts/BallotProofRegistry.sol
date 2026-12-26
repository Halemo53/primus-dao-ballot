// SPDX-License-Identifier: MIT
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
}
