import React from 'react';
import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[#D0D5DD] bg-[#F9F9F7]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-1">
            <p className="font-serif text-base font-bold text-[#1E293B]">
              Primus DAO Ballot
            </p>
            <p className="text-xs text-[#64748B] max-w-md leading-relaxed">
              Privacy-preserving governance participation registry built on Primus zkTLS. Vote direction and full wallet balances are omitted from every issued certificate.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#475569]"
          >
            <Link href="/" className="hover:text-[#1E293B] transition-colors whitespace-nowrap">
              Overview
            </Link>
            <Link href="/create" className="hover:text-[#1E293B] transition-colors whitespace-nowrap">
              Create Proof
            </Link>
            <Link href="/verify" className="hover:text-[#1E293B] transition-colors whitespace-nowrap">
              Verify Certificate
            </Link>
            <Link href="/records" className="hover:text-[#1E293B] transition-colors whitespace-nowrap">
              Ledger Records
            </Link>
            <Link href="/contract" className="hover:text-[#1E293B] transition-colors whitespace-nowrap">
              Registry Contract
            </Link>
          </nav>
        </div>
        <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-[#64748B]">
          <span>Public Governance Ledger · Privacy-Safe Attestation Standard</span>
          <span className="font-mono">Schema v1.0 · Vote Choice Excluded</span>
        </div>
      </div>
    </footer>
  );
}
