'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Loader2,
  ShieldOff,
} from 'lucide-react';
import {
  ALLOWLISTED_PROVIDERS,
  SAMPLE_PROPOSALS,
} from '@/lib/governance-providers';
import { useBallotStore } from '@/lib/ballot-store';
import { redactWalletAddress } from '@/lib/format';
import type {
  BallotProofCertificate,
  ClaimPresetId,
  ClaimSelection,
  GovernanceProviderId,
  OnChainRecord,
} from '@/lib/types';
import { BallotCertificate } from './BallotCertificate';
import { CivicStamp } from './CivicStamp';

const THRESHOLD_OPTIONS = [100, 1000, 10000, 50000];

const CLAIM_META: Array<{
  id: ClaimPresetId;
  title: string;
  expression: string;
  parsePath: string;
  description: string;
}> = [
  {
    id: 'participated',
    title: 'Participated in vote',
    expression: 'participated === true',
    parsePath: '$.vote.participated',
    description: 'Confirms a ballot was submitted by the voter wallet during the proposal window.',
  },
  {
    id: 'votingPower',
    title: 'Voting power meets threshold',
    expression: 'votingPower >= threshold',
    parsePath: '$.vote.votingPower',
    description: 'Evaluates minimum VP without disclosing exact token holdings.',
  },
  {
    id: 'delegated',
    title: 'Delegated voting power active',
    expression: 'delegated === true',
    parsePath: '$.vote.delegated',
    description: 'Confirms delegated governance authority at the snapshot block.',
  },
  {
    id: 'proposalEnded',
    title: 'Proposal voting window closed',
    expression: 'proposalEnded === true',
    parsePath: '$.proposal.ended',
    description: 'Attests the governance vote has concluded and cannot be altered.',
  },
];

export function CreateProofWorkspace() {
  const { addRecord, attachOnChainRecord } = useBallotStore();
  const initialSample = SAMPLE_PROPOSALS[0];

  const [provider, setProvider] = useState<GovernanceProviderId>(initialSample.provider);
  const [daoSpace, setDaoSpace] = useState(initialSample.daoSpace);
  const [proposalId, setProposalId] = useState(initialSample.proposalId);
  const [voterAddress, setVoterAddress] = useState(initialSample.sampleWallet);
  const [selectedClaims, setSelectedClaims] = useState<Record<ClaimPresetId, boolean>>({
    participated: true,
    votingPower: true,
    delegated: false,
    proposalEnded: true,
  });
  const [threshold, setThreshold] = useState<number>(1000);
  const [useLiveProvider, setUseLiveProvider] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCertificate, setIssuedCertificate] =
    useState<BallotProofCertificate | null>(null);

  const activeClaimSelections = useMemo<ClaimSelection[]>(() => {
    const list: ClaimSelection[] = [];
    if (selectedClaims.participated) list.push({ id: 'participated' });
    if (selectedClaims.votingPower) list.push({ id: 'votingPower', threshold });
    if (selectedClaims.delegated) list.push({ id: 'delegated' });
    if (selectedClaims.proposalEnded) list.push({ id: 'proposalEnded' });
    return list;
  }, [selectedClaims, threshold]);

  const applySample = (index: number) => {
    const sample = SAMPLE_PROPOSALS[index];
    if (!sample) return;
    setProvider(sample.provider);
    setDaoSpace(sample.daoSpace);
    setProposalId(sample.proposalId);
    setVoterAddress(sample.sampleWallet);
    setError(null);
    setIssuedCertificate(null);
  };

  const toggleClaim = (id: ClaimPresetId) => {
    setSelectedClaims((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (activeClaimSelections.length === 0) {
      setError('Select at least one participation claim to attest.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/ballot/attest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          daoSpace,
          proposalId,
          voterAddress,
          claims: activeClaimSelections,
          useLiveProvider,
        }),
      });
      const data = (await res.json()) as {
        certificate?: BallotProofCertificate;
        error?: string;
      };
      if (!res.ok || !data.certificate) {
        throw new Error(data.error || 'Failed to generate Ballot Proof certificate.');
      }
      setIssuedCertificate(data.certificate);
      addRecord(data.certificate);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attest ballot proof.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOnChainRecorded = (proofHash: string, onChain: OnChainRecord) => {
    attachOnChainRecord(proofHash, onChain);
    setIssuedCertificate((prev) =>
      prev && prev.proofHash === proofHash ? { ...prev, onChain } : prev,
    );
  };

  const providerMeta = ALLOWLISTED_PROVIDERS[provider];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header */}
      <div className="pb-6 border-b border-[#D0D5DD] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Ballot Proof Filing · Primus zkTLS Attestation
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold text-[#1E293B]">
            Create Ballot Proof
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#64748B] mr-1">Load specimen:</span>
          {SAMPLE_PROPOSALS.map((sample, idx) => (
            <button
              key={sample.proposalId}
              type="button"
              onClick={() => applySample(idx)}
              className="px-2.5 py-1 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-[#475569] hover:text-[#1E293B] hover:border-[#94A3B8] transition-colors whitespace-nowrap"
            >
              {sample.daoName}
            </button>
          ))}
        </div>
      </div>

      {/* Two-Column Filing Layout */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Numbered Filing Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-6 sm:p-8 space-y-8"
        >
          {/* Clause 01: Provider & Proposal */}
          <fieldset className="space-y-4">
            <legend className="w-full pb-2.5 border-b border-[#E2E8F0]">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#3730A3]">
                Clause 01
              </span>
              <span className="block font-serif text-lg font-bold text-[#1E293B] mt-0.5">
                Governance Provider &amp; Proposal
              </span>
            </legend>

            <div>
              <span className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                Allowlisted Provider
              </span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Governance provider">
                {(Object.keys(ALLOWLISTED_PROVIDERS) as GovernanceProviderId[]).map((id) => {
                  const meta = ALLOWLISTED_PROVIDERS[id];
                  const active = provider === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setProvider(id)}
                      className={
                        active
                          ? 'py-2.5 px-2 rounded-[2px] border border-[#3730A3] bg-[#3730A3]/[0.06] text-xs font-semibold text-[#3730A3] text-center transition-colors whitespace-nowrap'
                          : 'py-2.5 px-2 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#475569] hover:border-[#94A3B8] text-center transition-colors whitespace-nowrap'
                      }
                    >
                      {meta.shortName}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#64748B]">
                Host allowlist: <span className="font-mono">{providerMeta.allowlistedHost}</span>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label
                  htmlFor="dao-space"
                  className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                >
                  DAO Space Identifier
                </label>
                <input
                  id="dao-space"
                  type="text"
                  required
                  value={daoSpace}
                  onChange={(e) => setDaoSpace(e.target.value)}
                  placeholder="e.g. arbitrumfoundation.eth"
                  className="w-full h-10 rounded-[2px] border border-[#D0D5DD] bg-white px-3 font-mono text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
                />
              </div>

              <div>
                <label
                  htmlFor="proposal-id"
                  className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                >
                  Proposal ID
                </label>
                <input
                  id="proposal-id"
                  type="text"
                  required
                  value={proposalId}
                  onChange={(e) => setProposalId(e.target.value)}
                  placeholder="Snapshot hash or Tally proposal number"
                  className="w-full h-10 rounded-[2px] border border-[#D0D5DD] bg-white px-3 font-mono text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
                />
              </div>
            </div>

            {provider === 'snapshot' ? (
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useLiveProvider}
                  onChange={(e) => setUseLiveProvider(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#3730A3]"
                />
                <span className="text-xs text-[#475569] leading-relaxed">
                  Attempt live Snapshot GraphQL lookup first (falls back cleanly to deterministic demo record if unavailable).
                </span>
              </label>
            ) : null}
          </fieldset>

          {/* Clause 02: Voter Identity & Redaction */}
          <fieldset className="space-y-4">
            <legend className="w-full pb-2.5 border-b border-[#E2E8F0]">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#3730A3]">
                Clause 02
              </span>
              <span className="block font-serif text-lg font-bold text-[#1E293B] mt-0.5">
                Voter Identity (Redacted in Output)
              </span>
            </legend>

            <div>
              <label
                htmlFor="voter-address"
                className="block text-xs font-semibold text-[#1E293B] mb-1.5"
              >
                Voter Wallet Address
              </label>
              <input
                id="voter-address"
                type="text"
                required
                value={voterAddress}
                onChange={(e) => setVoterAddress(e.target.value)}
                placeholder="0x..."
                className="w-full h-10 rounded-[2px] border border-[#D0D5DD] bg-white px-3 font-mono text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
              />
              <p className="mt-1.5 text-xs text-[#64748B]">
                Public certificate prints only{' '}
                <span className="font-mono text-[#1E293B]">
                  {voterAddress.trim() ? redactWalletAddress(voterAddress) : '0x0000...0000'}
                </span>{' '}
                and a salted commitment hash. Provider tokens stay strictly server-side.
              </p>
            </div>
          </fieldset>

          {/* Clause 03: Participation & Threshold Claims */}
          <fieldset className="space-y-4">
            <legend className="w-full pb-2.5 border-b border-[#E2E8F0]">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#3730A3]">
                Clause 03
              </span>
              <span className="block font-serif text-lg font-bold text-[#1E293B] mt-0.5">
                Claim Presets to Attest
              </span>
            </legend>

            <div className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
              {CLAIM_META.map((claim) => {
                const checked = selectedClaims[claim.id];
                return (
                  <div key={claim.id} className="py-3.5">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClaim(claim.id)}
                        className="mt-0.5 h-4 w-4 accent-[#3730A3] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-[#1E293B]">
                            {claim.title}
                          </span>
                          <span className="font-mono text-[11px] text-[#64748B]">
                            {claim.parsePath}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
                          {claim.description}
                        </p>
                      </div>
                    </label>

                    {claim.id === 'votingPower' && checked ? (
                      <div className="mt-3 pl-7 flex flex-wrap items-center gap-2">
                        <span className="text-xs text-[#64748B] mr-1">Threshold:</span>
                        {THRESHOLD_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setThreshold(opt)}
                            className={
                              threshold === opt
                                ? 'px-2.5 py-1 rounded-[2px] border border-[#3730A3] bg-[#3730A3] text-[11px] font-mono font-semibold text-[#F9F9F7] tabular-nums'
                                : 'px-2.5 py-1 rounded-[2px] border border-[#D0D5DD] bg-white text-[11px] font-mono text-[#475569] hover:border-[#94A3B8] tabular-nums'
                            }
                          >
                            ≥ {opt.toLocaleString('en-US')} VP
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </fieldset>

          {/* Clause 04: Privacy Exclusion Covenant */}
          <section className="py-3.5 px-4 bg-[#F2F3F0] border border-[#D0D5DD] rounded-[2px] space-y-1.5">
            <div className="flex items-center gap-2">
              <ShieldOff className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-[#1E293B]">
                Clause 04 · Vote Choice Exclusion (Locked)
              </h2>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              The attestation request explicitly omits <span className="font-mono text-[#1E293B]">$.vote.choice</span> (<span className="font-mono">for / against / abstain</span>), <span className="font-mono text-[#1E293B]">$.vote.reason</span>, and full token balances. Any attempt to attest vote direction is rejected server-side.
            </p>
          </section>

          {error ? (
            <p className="text-xs font-medium text-[#B91C1C] bg-[#B91C1C]/[0.05] border border-[#B91C1C]/40 px-3 py-2.5 rounded-[2px]">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-4 pt-2">
            <Link
              href="/records"
              className="text-xs font-medium text-[#475569] hover:text-[#1E293B] hover:underline whitespace-nowrap"
            >
              View Ledger Records
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#3730A3] px-5 py-2.5 text-sm font-semibold text-[#F9F9F7] hover:bg-[#312E81] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Attesting Ballot...
                </>
              ) : (
                'Generate Ballot Proof'
              )}
            </button>
          </div>
        </form>

        {/* Right Column: Draft Record Preview or Issued Certificate */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          {issuedCertificate ? (
            <BallotCertificate
              certificate={issuedCertificate}
              onOnChainRecorded={handleOnChainRecorded}
            />
          ) : (
            <aside className="bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px]">
              <div className="h-1 bg-[#D0D5DD]" aria-hidden="true" />
              <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#D0D5DD]">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#64748B]">
                      Draft Ballot Record
                    </p>
                    <h2 className="mt-1 font-serif text-xl font-bold text-[#1E293B]">
                      {daoSpace.trim() || 'Awaiting DAO Space'}
                    </h2>
                  </div>
                  <CivicStamp label="Draft" sublabel="Pending Proof" variant="slate" />
                </div>

                <dl className="divide-y divide-[#E2E8F0] text-xs mt-1">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Provider</dt>
                    <dd className="text-[#1E293B] font-medium text-right">
                      {providerMeta.name}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Proposal ID</dt>
                    <dd className="font-mono text-[#1E293B] text-right break-all max-w-[260px]">
                      {proposalId.trim() || '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Redacted Voter</dt>
                    <dd className="font-mono text-[#1E293B] text-right">
                      {voterAddress.trim() ? redactWalletAddress(voterAddress) : '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Vote Choice</dt>
                    <dd className="font-mono font-semibold text-[#B91C1C] text-right">
                      EXCLUDED BY POLICY
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 pt-4 border-t border-[#E2E8F0]">
                  <p className="text-xs font-medium text-[#64748B] mb-2.5">
                    Selected parsePath Clauses ({activeClaimSelections.length})
                  </p>
                  {activeClaimSelections.length === 0 ? (
                    <p className="text-xs text-[#B91C1C]">
                      No claims selected. Choose at least one preset to attest.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {activeClaimSelections.map((sel) => {
                        const meta = CLAIM_META.find((m) => m.id === sel.id)!;
                        return (
                          <li key={sel.id} className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-[#1E293B]">
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#3730A3] shrink-0" />
                              {sel.id === 'votingPower'
                                ? `Voting power ≥ ${threshold.toLocaleString('en-US')} VP`
                                : meta.title}
                            </span>
                            <span className="font-mono text-[10px] text-[#64748B]">
                              {meta.parsePath}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <p className="mt-6 pt-4 border-t border-[#E2E8F0] text-xs text-[#64748B] leading-relaxed">
                  Submitting this filing runs server-side claim evaluation and Primus zkTLS attestation. Your completed Ballot Record Certificate will appear in this panel and be archived to your local ledger.
                </p>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
