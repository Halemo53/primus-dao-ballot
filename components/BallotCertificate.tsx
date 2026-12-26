'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Printer,
  ShieldOff,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { BallotProofCertificate, ChainTargetId, OnChainRecord } from '@/lib/types';
import {
  downloadTextFile,
  formatCivicTimestamp,
  truncateHash,
} from '@/lib/format';
import {
  connectMetaMaskWallet,
  SUPPORTED_TESTNETS,
} from '@/lib/ballot-registry-contract';
import { CivicStamp } from './CivicStamp';

interface BallotCertificateProps {
  certificate: BallotProofCertificate;
  onOnChainRecorded?: (proofHash: string, onChain: OnChainRecord) => void;
  compact?: boolean;
  showActions?: boolean;
}

export function BallotCertificate({
  certificate,
  onOnChainRecorded,
  compact = false,
  showActions = true,
}: BallotCertificateProps) {
  const [copiedKey, setCopiedKey] = useState<'hash' | 'share' | null>(null);
  const [selectedChain, setSelectedChain] = useState<ChainTargetId>('base-sepolia');
  const [anchoring, setAnchoring] = useState(false);
  const [anchorError, setAnchorError] = useState<string | null>(null);
  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);

  const isMockChain = process.env.NEXT_PUBLIC_MOCK_CHAIN !== 'false';
  const allSatisfied = certificate.claims.every((c) => c.satisfied);
  const isVerified = certificate.status === 'verified' && allSatisfied;

  const handleCopy = async (text: string, key: 'hash' | 'share') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleShareLink = () => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/verify?hash=${encodeURIComponent(certificate.proofHash)}`
        : `/verify?hash=${encodeURIComponent(certificate.proofHash)}`;
    void handleCopy(url, 'share');
  };

  const handleDownload = () => {
    downloadTextFile(
      `${certificate.recordNumber.toLowerCase()}.json`,
      JSON.stringify(certificate, null, 2),
      'application/json',
    );
  };

  const handleConnectWallet = async () => {
    setAnchorError(null);
    try {
      const account = await connectMetaMaskWallet();
      setConnectedWallet(account);
    } catch (err) {
      setAnchorError(err instanceof Error ? err.message : 'Unable to connect wallet.');
    }
  };

  const handleRecordOnChain = async () => {
    setAnchoring(true);
    setAnchorError(null);
    try {
      const res = await fetch('/api/ballot/registry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proofHash: certificate.proofHash,
          chain: selectedChain,
        }),
      });
      const data = (await res.json()) as {
        mode?: string;
        onChain?: OnChainRecord;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to record proof hash.');
      }
      if (data.onChain) {
        onOnChainRecorded?.(certificate.proofHash, data.onChain);
      } else if (data.message) {
        setAnchorError(data.message);
      }
    } catch (err) {
      setAnchorError(err instanceof Error ? err.message : 'Registry recording failed.');
    } finally {
      setAnchoring(false);
    }
  };

  const isLivePrimus = certificate.attestation.mode === 'primus_zktls_live';

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="print-document bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] text-[#1E293B]"
    >
      {/* Top civic rule bar */}
      <div className="h-1 bg-[#3730A3] w-full" aria-hidden="true" />

      <div className={compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'}>
        {/* Certificate header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#D0D5DD]">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[11px] font-medium text-[#64748B] tracking-[0.08em] uppercase">
              Official Ballot Record · {certificate.recordNumber}
            </p>
            <h2
              className={
                compact
                  ? 'font-serif text-xl font-bold text-[#1E293B] leading-snug'
                  : 'font-serif text-2xl font-bold text-[#1E293B] leading-snug'
              }
            >
              {certificate.daoName}
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              {certificate.proposalTitle}
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
            <CivicStamp
              label={isVerified ? 'Verified' : 'Unsatisfied'}
              sublabel={isLivePrimus ? 'Primus zkTLS' : 'Demo Attestation'}
              variant={isVerified ? 'vermilion' : 'slate'}
            />
          </div>
        </div>

        {/* Ruled accession metadata */}
        <dl className="divide-y divide-[#E2E8F0] text-sm mt-1">
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
            <dt className="sm:col-span-4 text-xs font-medium text-[#64748B]">
              Governance Provider
            </dt>
            <dd className="sm:col-span-8 text-[#1E293B] font-medium">
              {certificate.providerName}{' '}
              <span className="text-[#64748B] font-normal">· {certificate.daoSpace}</span>
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
            <dt className="sm:col-span-4 text-xs font-medium text-[#64748B]">
              Proposal Identifier
            </dt>
            <dd className="sm:col-span-8 font-mono text-xs text-[#1E293B] break-all tabular-nums">
              {compact ? truncateHash(certificate.proposalId, 16, 10) : certificate.proposalId}
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
            <dt className="sm:col-span-4 text-xs font-medium text-[#64748B]">
              Voter Wallet (Redacted)
            </dt>
            <dd className="sm:col-span-8 font-mono text-xs text-[#1E293B] tabular-nums">
              {certificate.voterRedacted}{' '}
              <span className="text-[#64748B]">
                · commitment {truncateHash(certificate.voterCommitment, 8, 6)}
              </span>
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
            <dt className="sm:col-span-4 text-xs font-medium text-[#64748B]">
              Snapshot Block
            </dt>
            <dd className="sm:col-span-8 font-mono text-xs text-[#1E293B] tabular-nums">
              #{certificate.snapshotBlock.toLocaleString('en-US')}
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
            <dt className="sm:col-span-4 text-xs font-medium text-[#64748B]">
              Issued Timestamp
            </dt>
            <dd className="sm:col-span-8 font-mono text-xs text-[#475569] tabular-nums">
              {formatCivicTimestamp(certificate.issuedAt)}
            </dd>
          </div>
        </dl>

        {/* Verified participation claims checklist */}
        <section className="mt-6 pt-5 border-t border-[#D0D5DD]">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="font-serif text-base font-bold text-[#1E293B]">
              Attested Participation Claims
            </h3>
            <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
              {certificate.claims.filter((c) => c.satisfied).length} of {certificate.claims.length} satisfied
            </span>
          </div>

          <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
            {certificate.claims.map((claim) => (
              <li
                key={claim.id}
                className="py-3 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {claim.satisfied ? (
                    <CheckCircle2
                      className="h-4 w-4 text-[#3730A3] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1E293B]">
                      {claim.label}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                      {claim.note}
                    </p>
                    {!compact ? (
                      <p className="font-mono text-[11px] text-[#64748B] mt-1">
                        {claim.expression} · path {claim.parsePath}
                      </p>
                    ) : null}
                  </div>
                </div>
                <span
                  className={
                    claim.satisfied
                      ? 'font-mono text-[11px] font-semibold text-[#3730A3] whitespace-nowrap shrink-0 mt-0.5'
                      : 'font-mono text-[11px] font-semibold text-[#B91C1C] whitespace-nowrap shrink-0 mt-0.5'
                  }
                >
                  {claim.satisfied ? 'TRUE' : 'FALSE'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Explicit Vote Choice Omission Covenant */}
        <section className="mt-5 py-3.5 px-4 bg-[#F2F3F0] border border-[#D0D5DD] rounded-[2px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldOff
              className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[#1E293B]">
                Vote Choice Omitted by Design
              </p>
              <p className="text-xs text-[#475569] mt-0.5">
                Ballot direction (for / against / abstain), exact token balances, and API credentials are excluded from attestation.
              </p>
            </div>
          </div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#B91C1C] whitespace-nowrap shrink-0">
            Choice Redacted
          </span>
        </section>

        {/* Canonical Proof Hash */}
        <section className="mt-5 pt-4 border-t border-[#E2E8F0]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">
              Canonical Proof Hash (SHA-256)
            </span>
            <button
              type="button"
              onClick={() => handleCopy(certificate.proofHash, 'hash')}
              className="no-print inline-flex items-center gap-1.5 text-xs font-medium text-[#3730A3] hover:text-[#312E81] transition-colors whitespace-nowrap"
            >
              {copiedKey === 'hash' ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Hash
                </>
              )}
            </button>
          </div>
          <p className="mt-1.5 font-mono text-xs text-[#1E293B] bg-[#EEF0F2] border border-[#D0D5DD] px-3 py-2 rounded-[2px] break-all tabular-nums">
            {certificate.proofHash}
          </p>
        </section>

        {/* On-chain Registry Section */}
        {certificate.onChain ? (
          <section className="mt-4 pt-4 border-t border-[#E2E8F0] text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#1E293B]">
                On-Chain Registry Anchor · {certificate.onChain.chainName}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#475569]">
                {certificate.onChain.mock ? 'Simulated Testnet Receipt' : 'Confirmed On-Chain'}
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#475569] flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
              <span>Tx: {truncateHash(certificate.onChain.txHash, 12, 8)}</span>
              <span>Block #{certificate.onChain.blockNumber.toLocaleString('en-US')}</span>
              {certificate.onChain.explorerUrl && !certificate.onChain.mock ? (
                <a
                  href={certificate.onChain.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#3730A3] hover:underline"
                >
                  Explorer <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          </section>
        ) : showActions ? (
          <section className="no-print mt-5 pt-4 border-t border-[#E2E8F0]">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor={`chain-${certificate.recordNumber}`}
                  className="block text-xs font-medium text-[#64748B] mb-1"
                >
                  Optional On-Chain Anchor (BallotProofRegistry.sol)
                </label>
                <select
                  id={`chain-${certificate.recordNumber}`}
                  value={selectedChain}
                  onChange={(e) => setSelectedChain(e.target.value as ChainTargetId)}
                  className="w-full h-9 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] px-2.5 text-xs font-medium text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
                >
                  <option value="base-sepolia">
                    {SUPPORTED_TESTNETS['base-sepolia'].name} (Chain {SUPPORTED_TESTNETS['base-sepolia'].chainId})
                  </option>
                  <option value="bsc-testnet">
                    {SUPPORTED_TESTNETS['bsc-testnet'].name} (Chain {SUPPORTED_TESTNETS['bsc-testnet'].chainId})
                  </option>
                </select>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isMockChain && !connectedWallet ? (
                  <button
                    type="button"
                    onClick={handleConnectWallet}
                    className="h-9 px-3 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#1E293B] hover:bg-[#EEF0F2] transition-colors whitespace-nowrap"
                  >
                    Connect Wallet
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleRecordOnChain}
                  disabled={anchoring || !isVerified}
                  className="h-9 px-4 rounded-[2px] border border-[#3730A3] text-xs font-semibold text-[#3730A3] hover:bg-[#3730A3] hover:text-[#F9F9F7] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  {anchoring
                    ? 'Anchoring...'
                    : isMockChain
                      ? 'Record Hash (Demo)'
                      : 'Record On-Chain'}
                </button>
              </div>
            </div>
            {connectedWallet ? (
              <p className="mt-1.5 text-[11px] font-mono text-[#64748B]">
                Connected: {truncateHash(connectedWallet, 8, 6)}
              </p>
            ) : null}
            {anchorError ? (
              <p className="mt-1.5 text-xs text-[#B91C1C]">{anchorError}</p>
            ) : null}
          </section>
        ) : null}

        {/* Action controls */}
        {showActions ? (
          <div className="no-print mt-5 pt-4 border-t border-[#D0D5DD] flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[2px] bg-[#3730A3] text-xs font-semibold text-[#F9F9F7] hover:bg-[#312E81] transition-colors whitespace-nowrap"
            >
              {copiedKey === 'share' ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Link Copied
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" /> Share Verification Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#1E293B] hover:bg-[#EEF0F2] transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" /> Download JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#1E293B] hover:bg-[#EEF0F2] transition-colors whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" /> Print Record
            </button>
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}
