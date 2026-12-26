'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { BallotProofCertificate, OnChainRecord } from './types';

const STORAGE_KEY = 'primus_dao_ballot_records_v1';

interface BallotStoreValue {
  records: BallotProofCertificate[];
  hydrated: boolean;
  addRecord: (cert: BallotProofCertificate) => void;
  attachOnChainRecord: (proofHash: string, onChain: OnChainRecord) => void;
  removeRecord: (proofHash: string) => void;
  getRecordByHash: (proofHash: string) => BallotProofCertificate | undefined;
  resetToSeeds: () => Promise<void>;
}

const BallotStoreContext = createContext<BallotStoreValue | null>(null);

export function BallotStoreProvider({ children }: { children: React.ReactNode }) {
  const [records, setRecords] = useState<BallotProofCertificate[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const loadSeeds = useCallback(async (): Promise<BallotProofCertificate[]> => {
    try {
      const res = await fetch('/api/ballot/seeds', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = (await res.json()) as { certificates?: BallotProofCertificate[] };
      return Array.isArray(data.certificates) ? data.certificates : [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as BallotProofCertificate[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (active) {
              setRecords(parsed);
              setHydrated(true);
            }
            return;
          }
        }
      } catch {
        // Ignore malformed localStorage
      }
      const seeds = await loadSeeds();
      if (active) {
        setRecords(seeds);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
        } catch {
          // Storage quota fallback
        }
        setHydrated(true);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [loadSeeds]);

  const persist = useCallback((next: BallotProofCertificate[]) => {
    setRecords(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const addRecord = useCallback(
    (cert: BallotProofCertificate) => {
      setRecords((prev) => {
        const filtered = prev.filter(
          (r) => r.proofHash.toLowerCase() !== cert.proofHash.toLowerCase(),
        );
        const next = [cert, ...filtered];
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage failures
        }
        return next;
      });
    },
    [],
  );

  const attachOnChainRecord = useCallback((proofHash: string, onChain: OnChainRecord) => {
    setRecords((prev) => {
      const next = prev.map((r) =>
        r.proofHash.toLowerCase() === proofHash.toLowerCase() ? { ...r, onChain } : r,
      );
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const removeRecord = useCallback((proofHash: string) => {
    setRecords((prev) => {
      const next = prev.filter(
        (r) => r.proofHash.toLowerCase() !== proofHash.toLowerCase(),
      );
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const getRecordByHash = useCallback(
    (proofHash: string) =>
      records.find((r) => r.proofHash.toLowerCase() === proofHash.trim().toLowerCase()),
    [records],
  );

  const resetToSeeds = useCallback(async () => {
    const seeds = await loadSeeds();
    persist(seeds);
  }, [loadSeeds, persist]);

  return (
    <BallotStoreContext.Provider
      value={{
        records,
        hydrated,
        addRecord,
        attachOnChainRecord,
        removeRecord,
        getRecordByHash,
        resetToSeeds,
      }}
    >
      {children}
    </BallotStoreContext.Provider>
  );
}

export function useBallotStore() {
  const ctx = useContext(BallotStoreContext);
  if (!ctx) {
    throw new Error('useBallotStore must be used inside BallotStoreProvider');
  }
  return ctx;
}
