import React, { Suspense } from 'react';
import { VerifyWorkspace } from '@/components/VerifyWorkspace';

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 text-sm text-[#64748B]">
          Loading verification desk...
        </div>
      }
    >
      <VerifyWorkspace />
    </Suspense>
  );
}
