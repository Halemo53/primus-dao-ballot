'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/verify', label: 'Verify' },
  { href: '/records', label: 'Records' },
  { href: '/contract', label: 'Contract' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F9F9F7]/95 backdrop-blur-sm border-b border-[#D0D5DD]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          href="/"
          className="font-serif text-[19px] font-bold tracking-tight text-[#1E293B] hover:text-[#3730A3] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3730A3] rounded-[2px]"
        >
          Primus DAO Ballot
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'py-1 border-b transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3730A3]',
                  active
                    ? 'text-[#1E293B] border-[#3730A3] font-semibold'
                    : 'border-transparent hover:text-[#1E293B] hover:border-[#94A3B8]',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button + mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/create"
            className="hidden sm:inline-flex items-center justify-center rounded-[2px] bg-[#3730A3] px-4 py-2 text-xs font-semibold tracking-wide text-[#F9F9F7] hover:bg-[#312E81] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3730A3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F9F9F7]"
          >
            Create Proof
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#D0D5DD] text-[#1E293B] hover:bg-[#EEF0F2] transition-colors"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <div className="md:hidden border-t border-[#E2E8F0] bg-[#F9F9F7] px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'block py-2.5 px-3 text-sm font-medium border-b border-[#E2E8F0] last:border-b-0',
                  active ? 'text-[#3730A3] font-semibold' : 'text-[#475569]',
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/create"
            onClick={() => setMobileOpen(false)}
            className="mt-3 block w-full text-center rounded-[2px] bg-[#3730A3] px-4 py-2.5 text-sm font-semibold text-[#F9F9F7]"
          >
            Create Proof
          </Link>
        </div>
      ) : null}
    </header>
  );
}
