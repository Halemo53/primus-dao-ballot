'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Download,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useBallotStore } from '@/lib/ballot-store';
import {
  certificatesToCsv,
  downloadTextFile,
  formatCivicDate,
  truncateHash,
} from '@/lib/format';
import type {
  BallotProofCertificate,
  ClaimPresetId,
  OnChainRecord,
  VerificationStatus,
} from '@/lib/types';
import { BallotCertificate } from './BallotCertificate';

export function RecordsLedger() {
  const {
    records,
    hydrated,
    attachOnChainRecord,
    removeRecord,
    resetToSeeds,
  } = useBallotStore();

  const [query, setQuery] = useState('');
  const [daoFilter, setDaoFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [claimFilter, setClaimFilter] = useState<'all' | ClaimPresetId>('all');
  const [selected, setSelected] = useState<BallotProofCertificate | null>(null);
  const [resetting, setResetting] = useState(false);

  const daoOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => set.add(r.daoName));
    return Array.from(set).sort();
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (daoFilter !== 'all' && rec.daoName !== daoFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (
        claimFilter !== 'all' &&
        !rec.claims.some((c) => c.id === claimFilter && c.satisfied)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        rec.recordNumber.toLowerCase().includes(q) ||
        rec.daoName.toLowerCase().includes(q) ||
        rec.daoSpace.toLowerCase().includes(q) ||
        rec.proposalTitle.toLowerCase().includes(q) ||
        rec.proposalId.toLowerCase().includes(q) ||
        rec.proofHash.toLowerCase().includes(q)
      );
    });
  }, [records, query, daoFilter, statusFilter, claimFilter]);

  const activeCertificate = useMemo(() => {
    if (!selected) return null;
    return records.find((r) => r.proofHash === selected.proofHash) ?? selected;
  }, [records, selected]);

  const handleExportCsv = () => {
    downloadTextFile(
      'primus-dao-ballot-ledger.csv',
      certificatesToCsv(filtered),
      'text/csv;charset=utf-8',
    );
  };

  const handleExportJson = () => {
    downloadTextFile(
      'primus-dao-ballot-ledger.json',
      JSON.stringify(filtered, null, 2),
      'application/json',
    );
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetToSeeds();
      setSelected(null);
    } finally {
      setResetting(false);
    }
  };

  const handleOnChainRecorded = (proofHash: string, onChain: OnChainRecord) => {
    attachOnChainRecord(proofHash, onChain);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="pb-6 border-b border-[#D0D5DD] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Local Archive · Civic Participation Ledger
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold text-[#1E293B]">
            Ballot Proof Records
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#1E293B] hover:bg-[#EEF0F2] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#1E293B] hover:bg-[#EEF0F2] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={resetting}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-xs font-medium text-[#475569] hover:text-[#1E293B] hover:bg-[#EEF0F2] disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore Specimens
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="mt-6 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-5">
          <label htmlFor="ledger-search" className="block text-[11px] font-medium text-[#64748B] mb-1">
            Search Record, Proposal, or Hash
          </label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="ledger-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Arbitrum, PDB-2026, 0x..."
              className="w-full h-9 pl-8 pr-3 rounded-[2px] border border-[#D0D5DD] bg-white text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="filter-dao" className="block text-[11px] font-medium text-[#64748B] mb-1">
            DAO Space
          </label>
          <select
            id="filter-dao"
            value={daoFilter}
            onChange={(e) => setDaoFilter(e.target.value)}
            className="w-full h-9 px-2.5 rounded-[2px] border border-[#D0D5DD] bg-white text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
          >
            <option value="all">All DAOs ({records.length})</option>
            {daoOptions.map((dao) => (
              <option key={dao} value={dao}>
                {dao}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-status" className="block text-[11px] font-medium text-[#64748B] mb-1">
            Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | VerificationStatus)
            }
            className="w-full h-9 px-2.5 rounded-[2px] border border-[#D0D5DD] bg-white text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="invalid">Unsatisfied</option>
            <option value="revoked">Revoked</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-claim" className="block text-[11px] font-medium text-[#64748B] mb-1">
            Claim Type
          </label>
          <select
            id="filter-claim"
            value={claimFilter}
            onChange={(e) =>
              setClaimFilter(e.target.value as 'all' | ClaimPresetId)
            }
            className="w-full h-9 px-2.5 rounded-[2px] border border-[#D0D5DD] bg-white text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
          >
            <option value="all">All Claims</option>
            <option value="participated">Participated</option>
            <option value="votingPower">Voting Power</option>
            <option value="delegated">Delegated</option>
            <option value="proposalEnded">Proposal Ended</option>
          </select>
        </div>
      </div>

      {/* Ruled Ledger Table */}
      <div className="mt-6 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-[#D0D5DD] bg-[#F2F3F0] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#475569]">
              <th className="py-3 px-4">Record No.</th>
              <th className="py-3 px-4">DAO &amp; Proposal</th>
              <th className="py-3 px-4">Voter</th>
              <th className="py-3 px-4">Claims</th>
              <th className="py-3 px-4">Choice</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Issued</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-xs">
            {!hydrated ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[#64748B]">
                  Loading archived ballot records...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center space-y-2">
                  <p className="text-sm font-medium text-[#1E293B]">
                    No ballot records match the active filters.
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Adjust search criteria or{' '}
                    <Link href="/create" className="text-[#3730A3] hover:underline">
                      create a new Ballot Proof
                    </Link>
                    .
                  </p>
                </td>
              </tr>
            ) : (
              filtered.map((rec) => (
                <tr
                  key={rec.proofHash}
                  onClick={() => setSelected(rec)}
                  className="hover:bg-[#EEF0F2]/60 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#1E293B] whitespace-nowrap tabular-nums">
                    {rec.recordNumber}
                    {rec.onChain ? (
                      <span className="block text-[10px] text-[#64748B]">
                        {rec.onChain.chainName}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3.5 px-4 max-w-[260px]">
                    <p className="font-semibold text-[#1E293B] truncate">
                      {rec.daoName}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                      {rec.proposalTitle}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#475569] whitespace-nowrap tabular-nums">
                    {rec.voterRedacted}
                  </td>
                  <td className="py-3.5 px-4 text-[#475569] tabular-nums">
                    {rec.claims.filter((c) => c.satisfied).length}/{rec.claims.length} true
                    <span className="block text-[10px] text-[#64748B] font-mono">
                      {truncateHash(rec.proofHash, 8, 6)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[10px] font-semibold text-[#B91C1C] whitespace-nowrap">
                    REDACTED
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={
                        rec.status === 'verified'
                          ? 'font-mono text-[11px] font-semibold text-[#3730A3] uppercase'
                          : 'font-mono text-[11px] font-semibold text-[#B91C1C] uppercase'
                      }
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap tabular-nums">
                    {formatCivicDate(rec.issuedAt)}
                  </td>
                  <td
                    className="py-3.5 px-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/verify?hash=${encodeURIComponent(rec.proofHash)}`}
                        className="text-[#3730A3] hover:underline font-medium inline-flex items-center gap-0.5"
                        title="Verify independently"
                      >
                        Verify <ArrowUpRight className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          removeRecord(rec.proofHash);
                          if (selected?.proofHash === rec.proofHash) {
                            setSelected(null);
                          }
                        }}
                        aria-label={`Remove record ${rec.recordNumber}`}
                        className="p-1 text-[#64748B] hover:text-[#B91C1C] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Selected Record Certificate Inspection Panel */}
      {activeCertificate ? (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="font-serif text-lg font-bold text-[#1E293B]">
              Selected Certificate · {activeCertificate.recordNumber}
            </h2>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#1E293B]"
            >
              <X className="h-3.5 w-3.5" /> Close Preview
            </button>
          </div>
          <BallotCertificate
            certificate={activeCertificate}
            onOnChainRecorded={handleOnChainRecorded}
          />
        </section>
      ) : null}

      <p className="mt-4 text-xs text-[#64748B]">
        Showing <span className="font-mono tabular-nums">{filtered.length}</span> of{' '}
        <span className="font-mono tabular-nums">{records.length}</span> proof record(s) stored in browser localStorage. Click any ledger row to inspect or anchor its certificate.
      </p>
    </div>
  );
}
