'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useBallotStore } from '@/lib/ballot-store';
import { formatCivicTimestamp } from '@/lib/format';
import type { VerificationResult } from '@/lib/types';
import { CivicStamp } from './CivicStamp';
import { BallotCertificate } from './BallotCertificate';

export function VerifyWorkspace() {
  const searchParams = useSearchParams();
  const initialHash = searchParams.get('hash') ?? '';
  const { records } = useBallotStore();

  const [input, setInput] = useState(initialHash);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autoCheckedRef = useRef<string | null>(null);

  const runVerification = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setError('Paste a Ballot Proof JSON certificate or 66-character proof hash.');
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: trimmed }),
      });
      const data = (await res.json()) as VerificationResult & { error?: string };
      if (!res.ok && data.error) {
        throw new Error(data.error);
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    if (!initialHash || autoCheckedRef.current === initialHash) {
      return;
    }
    autoCheckedRef.current = initialHash;
    let active = true;
    const verifyInitial = async () => {
      try {
        const res = await fetch('/api/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ input: initialHash.trim() }),
        });
        const data = (await res.json()) as VerificationResult & { error?: string };
        if (!active) return;
        if (!res.ok && data.error) {
          setError(data.error);
          return;
        }
        setResult(data);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Verification request failed.');
      }
    };
    void verifyInitial();
    return () => {
      active = false;
    };
  }, [initialHash]);

  const loadValidSample = () => {
    const sample = records[0];
    if (!sample) return;
    const text = JSON.stringify(sample, null, 2);
    setInput(text);
    void runVerification(text);
  };

  const loadTamperedSample = () => {
    const sample = records[0];
    if (!sample) return;
    const tampered = {
      ...sample,
      claims: sample.claims.map((c, idx) =>
        idx === 0 ? { ...c, note: 'Tampered participation description' } : c,
      ),
      daoName: `${sample.daoName} (Altered)`,
    };
    const text = JSON.stringify(tampered, null, 2);
    setInput(text);
    void runVerification(text);
  };

  const loadChoiceLeakSample = () => {
    const sample = records[0];
    if (!sample) return;
    const leaked = {
      ...sample,
      vote: { choice: 'FOR' },
    };
    const text = JSON.stringify(leaked, null, 2);
    setInput(text);
    void runVerification(text);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#D0D5DD] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Independent Verification Desk · Integrity &amp; Privacy Check
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold text-[#1E293B]">
            Verify Ballot Certificate
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={loadValidSample}
            disabled={records.length === 0}
            className="px-2.5 py-1.5 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-[#3730A3] font-medium hover:bg-[#EEF0F2] disabled:opacity-50 whitespace-nowrap"
          >
            Load Valid Proof
          </button>
          <button
            type="button"
            onClick={loadTamperedSample}
            disabled={records.length === 0}
            className="px-2.5 py-1.5 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-[#475569] hover:text-[#1E293B] hover:bg-[#EEF0F2] disabled:opacity-50 whitespace-nowrap"
          >
            Test Tampered Hash
          </button>
          <button
            type="button"
            onClick={loadChoiceLeakSample}
            disabled={records.length === 0}
            className="px-2.5 py-1.5 rounded-[2px] border border-[#D0D5DD] bg-[#F9F9F7] text-[#B91C1C] hover:bg-[#EEF0F2] disabled:opacity-50 whitespace-nowrap"
          >
            Test Choice Exclusion
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Submission Dossier */}
        <section className="lg:col-span-5 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-6 space-y-5">
          <div>
            <label
              htmlFor="verify-input"
              className="block font-serif text-lg font-bold text-[#1E293B]"
            >
              Submit Proof JSON or Hash
            </label>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Paste a full Ballot Record Certificate JSON for complete offline cryptographic verification, or a 66-character SHA-256 proof hash to query the registry.
            </p>
          </div>

          <textarea
            id="verify-input"
            rows={12}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='{ "version": "1.0", "proofHash": "0x...", ... }  or  0x...'
            className="w-full rounded-[2px] border border-[#D0D5DD] bg-white p-3 font-mono text-[11px] leading-relaxed text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3730A3] resize-y"
          />

          {error ? (
            <p className="text-xs text-[#B91C1C]">{error}</p>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setInput('');
                setResult(null);
                setError(null);
              }}
              className="text-xs font-medium text-[#64748B] hover:text-[#1E293B] whitespace-nowrap"
            >
              Clear Input
            </button>
            <button
              type="button"
              onClick={() => void runVerification(input)}
              disabled={verifying}
              className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#3730A3] px-5 py-2.5 text-sm font-semibold text-[#F9F9F7] hover:bg-[#312E81] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                'Verify Certificate'
              )}
            </button>
          </div>
        </section>

        {/* Right Column: Independent Verification Verdict */}
        <section className="lg:col-span-7 space-y-6">
          {!result ? (
            <div className="bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-8">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#64748B]">
                    Verification Report
                  </p>
                  <h2 className="mt-1 font-serif text-xl font-bold text-[#1E293B]">
                    Awaiting Certificate Submission
                  </h2>
                </div>
                <CivicStamp label="Idle" sublabel="No Input" variant="slate" />
              </div>
              <ol className="mt-5 space-y-3 text-xs text-[#475569] leading-relaxed list-decimal list-inside">
                <li>Checks the document contains zero forbidden vote-choice fields.</li>
                <li>Confirms the governance source host belongs to the civic allowlist.</li>
                <li>Recomputes the canonical SHA-256 hash over every attested claim.</li>
                <li>Verifies the attestation envelope signature and predicate outcomes.</li>
              </ol>
            </div>
          ) : (
            <>
              <article className="bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px]">
                <div
                  className={
                    result.valid ? 'h-1 bg-[#3730A3]' : 'h-1 bg-[#B91C1C]'
                  }
                  aria-hidden="true"
                />
                <div className="p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#D0D5DD]">
                    <div>
                      <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                        Checked {formatCivicTimestamp(result.checkedAt)}
                        {result.recordNumber ? ` · ${result.recordNumber}` : ''}
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-bold text-[#1E293B]">
                        {result.valid
                          ? 'Certificate Verified'
                          : result.status === 'not_found'
                            ? 'Record Not Found'
                            : 'Verification Failed'}
                      </h2>
                      <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                        {result.summary}
                      </p>
                    </div>
                    <CivicStamp
                      label={
                        result.valid
                          ? 'Verified'
                          : result.status === 'not_found'
                            ? 'Not Found'
                            : 'Rejected'
                      }
                      sublabel={result.valid ? 'Authentic' : 'Integrity Alert'}
                      variant={result.valid ? 'indigo' : 'vermilion'}
                    />
                  </div>

                  <ul className="mt-2 divide-y divide-[#E2E8F0]">
                    {result.checks.map((check) => (
                      <li
                        key={check.id}
                        className="py-3.5 flex items-start justify-between gap-4"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {check.passed ? (
                            <CheckCircle2 className="h-4 w-4 text-[#3730A3] shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="text-sm font-semibold text-[#1E293B]">
                              {check.label}
                            </p>
                            <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                              {check.detail}
                            </p>
                          </div>
                        </div>
                        <span
                          className={
                            check.passed
                              ? 'font-mono text-[11px] font-semibold text-[#3730A3] shrink-0'
                              : 'font-mono text-[11px] font-semibold text-[#B91C1C] shrink-0'
                          }
                        >
                          {check.passed ? 'PASS' : 'FAIL'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>

              {result.certificate ? (
                <BallotCertificate
                  certificate={result.certificate}
                  compact
                  showActions={false}
                />
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
