'use client';

import React from 'react';
import { cn } from '@/lib/utils';

type StampVariant = 'vermilion' | 'indigo' | 'slate';

interface CivicStampProps {
  label: string;
  sublabel?: string;
  variant?: StampVariant;
  className?: string;
}

export function CivicStamp({
  label,
  sublabel,
  variant = 'vermilion',
  className,
}: CivicStampProps) {
  const tone =
    variant === 'vermilion'
      ? 'text-[#B91C1C] border-[#B91C1C] bg-[#B91C1C]/[0.04]'
      : variant === 'indigo'
        ? 'text-[#3730A3] border-[#3730A3] bg-[#3730A3]/[0.04]'
        : 'text-[#475569] border-[#475569] bg-[#475569]/[0.04]';

  return (
    <div
      className={cn(
        'inline-flex flex-col items-center justify-center border px-3 py-1.5 rounded-[2px] select-none shrink-0',
        tone,
        className,
      )}
    >
      <div className="border border-current/50 px-2.5 py-0.5 text-center">
        <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] whitespace-nowrap leading-tight">
          {label}
        </span>
        {sublabel ? (
          <span className="block font-mono text-[9px] uppercase tracking-[0.12em] opacity-80 whitespace-nowrap leading-tight mt-0.5">
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
