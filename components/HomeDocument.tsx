'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, ShieldOff } from 'lucide-react';
import { motion } from 'motion/react';
import { useBallotStore } from '@/lib/ballot-store';
import { truncateHash } from '@/lib/format';
import { CivicStamp } from './CivicStamp';

const CLAUSES = [
  {
    number: 'Clause 01',
    title: 'Public ballots expose political alignment',
    body: 'Linking a full Snapshot or Governor history to a reward claim, compliance dossier, or delegate profile reveals how a member voted on unrelated proposals—and screenshots are trivial to forge.',
  },
  {
    number: 'Clause 02',
    title: 'Selective zkTLS extraction excludes vote direction',
    body: 'Server-side Primus zkTLS requests target allowlisted governance providers and parse only participation status, voting-power thresholds, delegation flags, and proposal closure. Fields such as $.vote.choice are refused by policy.',
  },
  {
    number: 'Clause 03',
    title: 'Independent verification without trust assumptions',
    body: 'Every issued Ballot Record carries a canonical SHA-256 hash and attestation envelope that any third party can verify at /verify—or optionally anchor on Base Sepolia or BSC Testnet via BallotProofRegistry.sol.',
  },
];

const ATTESTED_FIELDS = [
  { field: '$.vote.participated', desc: 'Boolean proof a ballot was cast inside the proposal window' },
  { field: '$.vote.votingPower', desc: 'Threshold predicate only (e.g., ≥ 1,000 VP); raw balance withheld' },
  { field: '$.vote.delegated', desc: 'Active delegation status at the snapshot block' },
  { field: '$.proposal.ended', desc: 'Confirmation that voting concluded and tallies are closed' },
];

const EXCLUDED_FIELDS = [
  { field: '$.vote.choice', desc: 'FOR / AGAINST / ABSTAIN selection is never queried or attested' },
  { field: '$.vote.reason', desc: 'Free-text rationale and public vote comments are excluded' },
  { field: '$.wallet.tokenBalances', desc: 'Full portfolio holdings and unrelated token transfers omitted' },
  { field: 'Authorization Header', desc: 'Provider API tokens remain server-side and redacted from output' },
];

export function HomeDocument() {
  const { records } = useBallotStore();
  const specimen = records[0];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* Main Two-Column Civic Document Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Primary Charter & Numbered Clauses */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-6 sm:p-10"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E8F0]">
            <p className="text-xs font-medium text-[#64748B]">
              Public Governance Ledger · Primus zkTLS Protocol
            </p>
            <span className="font-mono text-[11px] text-[#475569] tabular-nums">
              Registry Spec 1.0
            </span>
          </div>

          <div className="mt-7">
            <h1 className="font-serif text-[clamp(2rem,3.4vw,2.75rem)] font-bold text-[#1E293B] leading-[1.18] tracking-tight">
              Prove DAO vote participation without revealing how you voted.
            </h1>
            <p className="mt-5 text-[16px] text-[#475569] leading-[1.7] max-w-[60ch]">
              Primus DAO Ballot issues cryptographically verifiable participation certificates for governance rewards, delegate accountability, and compliance reviews. Your vote choice, exact token holdings, and API credentials never leave the boundary.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/create"
              className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#3730A3] px-5 py-3 text-sm font-semibold text-[#F9F9F7] hover:bg-[#312E81] transition-colors whitespace-nowrap"
            >
              Create Ballot Proof
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/verify"
              className="inline-flex items-center justify-center rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] px-5 py-3 text-sm font-medium text-[#1E293B] hover:bg-[#EEF0F2] transition-colors whitespace-nowrap"
            >
              Verify a Certificate
            </Link>
          </div>

          {/* Numbered Civic Clauses */}
          <div className="mt-10 pt-6 border-t border-[#D0D5DD] divide-y divide-[#E2E8F0]">
            {CLAUSES.map((clause) => (
              <div key={clause.number} className="py-5 first:pt-2 last:pb-0">
                <p className="font-mono text-[11px] font-semibold text-[#3730A3] uppercase tracking-[0.1em]">
                  {clause.number}
                </p>
                <h2 className="mt-1.5 font-serif text-lg font-bold text-[#1E293B]">
                  {clause.title}
                </h2>
                <p className="mt-2 text-sm text-[#475569] leading-[1.68] max-w-[62ch]">
                  {clause.body}
                </p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Right Column: Official Specimen Ballot Record Panel */}
        <motion.aside
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px]"
        >
          <div className="h-1 bg-[#3730A3]" aria-hidden="true" />
          <div className="p-6 sm:p-7">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#D0D5DD]">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#64748B]">
                  Specimen Ballot Record
                </p>
                <h2 className="mt-1 font-serif text-lg font-bold text-[#1E293B]">
                  {specimen ? specimen.daoName : 'Arbitrum DAO'}
                </h2>
              </div>
              <CivicStamp label="Verified" sublabel="Choice Omitted" variant="vermilion" />
            </div>

            <dl className="divide-y divide-[#E2E8F0] text-xs mt-1">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">Record No.</dt>
                <dd className="font-mono text-[#1E293B] text-right tabular-nums">
                  {specimen ? specimen.recordNumber : 'PDB-2026-AR1042'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">Provider</dt>
                <dd className="text-[#1E293B] text-right font-medium">
                  {specimen ? specimen.providerName : 'Snapshot Governance Hub'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">Proposal</dt>
                <dd className="text-[#1E293B] text-right line-clamp-1 max-w-[210px]">
                  {specimen
                    ? specimen.proposalTitle
                    : 'AIP-1.24: Security Council Election Cadence'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">Voter Wallet</dt>
                <dd className="font-mono text-[#1E293B] text-right tabular-nums">
                  {specimen ? specimen.voterRedacted : '0x71C7...976F'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">Vote Choice</dt>
                <dd className="font-mono font-semibold text-[#B91C1C] text-right">
                  OMITTED BY DESIGN
                </dd>
              </div>
            </dl>

            <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
              <p className="text-[11px] font-medium text-[#64748B] mb-2.5">
                Attested Claims Checklist
              </p>
              <ul className="space-y-2 text-xs">
                {(specimen?.claims ?? [
                  { id: 'participated', label: 'Participated in vote', expression: 'participated === true', satisfied: true },
                  { id: 'votingPower', label: 'Voting power ≥ 1,000 VP', expression: 'votingPower >= 1000', satisfied: true },
                  { id: 'delegated', label: 'Delegated voting power active', expression: 'delegated === true', satisfied: true },
                  { id: 'proposalEnded', label: 'Proposal voting window closed', expression: 'proposalEnded === true', satisfied: true },
                ]).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#1E293B] min-w-0">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#3730A3] shrink-0" />
                      <span className="truncate">{c.label}</span>
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[#3730A3] shrink-0">
                      TRUE
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E2E8F0]">
              <p className="text-[11px] text-[#64748B] mb-1">Proof Hash</p>
              <p className="font-mono text-[11px] text-[#1E293B] bg-[#EEF0F2] border border-[#D0D5DD] px-2.5 py-1.5 rounded-[2px] tabular-nums">
                {specimen
                  ? truncateHash(specimen.proofHash, 14, 12)
                  : '0x94c1a0e8b2d5...f71308b4d2e9'}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 text-xs font-medium">
              <Link
                href={
                  specimen
                    ? `/verify?hash=${encodeURIComponent(specimen.proofHash)}`
                    : '/verify'
                }
                className="text-[#3730A3] hover:underline whitespace-nowrap"
              >
                Verify this specimen
              </Link>
              <Link
                href="/records"
                className="text-[#475569] hover:text-[#1E293B] hover:underline whitespace-nowrap"
              >
                Browse ledger ({records.length || 4})
              </Link>
            </div>
          </div>
        </motion.aside>
      </div>

      {/* Ruled Privacy Boundary Schedule */}
      <section className="mt-10 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-6 sm:p-10">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 pb-5 border-b border-[#D0D5DD]">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1E293B]">
            Schedule of Attested &amp; Excluded Fields
          </h2>
          <p className="text-xs text-[#64748B]">
            Enforced server-side via Primus zkTLS parsePath policy
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#3730A3] pb-2.5 border-b border-[#3730A3]/30">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Permitted for Attestation
            </h3>
            <dl className="divide-y divide-[#E2E8F0]">
              {ATTESTED_FIELDS.map((item) => (
                <div key={item.field} className="py-3">
                  <dt className="font-mono text-xs font-semibold text-[#1E293B]">
                    {item.field}
                  </dt>
                  <dd className="mt-1 text-xs text-[#475569] leading-relaxed">
                    {item.desc}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#B91C1C] pb-2.5 border-b border-[#B91C1C]/30">
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              Permanently Excluded
            </h3>
            <dl className="divide-y divide-[#E2E8F0]">
              {EXCLUDED_FIELDS.map((item) => (
                <div key={item.field} className="py-3">
                  <dt className="font-mono text-xs font-semibold text-[#1E293B]">
                    {item.field}
                  </dt>
                  <dd className="mt-1 text-xs text-[#475569] leading-relaxed">
                    {item.desc}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Bottom inline filing prompt */}
        <div className="mt-8 pt-6 border-t border-[#D0D5DD] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm text-[#475569]">
            Ready to file a privacy-preserving proof for Snapshot, Tally, or the Civic Demo registry?
          </div>
          <Link
            href="/create"
            className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#3730A3] px-5 py-2.5 text-xs font-semibold text-[#F9F9F7] hover:bg-[#312E81] transition-colors whitespace-nowrap shrink-0"
          >
            Create Ballot Proof
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
