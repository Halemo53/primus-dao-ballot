'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  BALLOT_PROOF_REGISTRY_SOLIDITY,
  SUPPORTED_TESTNETS,
} from '@/lib/ballot-registry-contract';
import { CivicStamp } from './CivicStamp';

const PRIMUS_SDK_SNIPPET = `import { PrimusZKTLS } from "@primuslabs/zktls-core-sdk";

const primusZKTLS = new PrimusZKTLS();
await primusZKTLS.init(process.env.PRIMUS_APP_ID!, process.env.PRIMUS_APP_SECRET!);

const requestParams = {
  url: governanceProviderApiUrl, // Verified against civic allowlist
  method: "GET",
  header: { Authorization: "Bearer <server-side-provider-token>" },
  body: "",
  parsePath: "$.vote.participated", // NEVER "$.vote.choice"
  parseType: "json",
};

const attestation = await primusZKTLS.generateRequestParams(requestParams);
const signedAttestation = await primusZKTLS.startAttestation(attestation);
const isValid = await primusZKTLS.verifyAttestation(signedAttestation);`;

export function RegistryContractView() {
  const [copied, setCopied] = useState<'sol' | 'sdk' | null>(null);
  const isMockChain = process.env.NEXT_PUBLIC_MOCK_CHAIN !== 'false';

  const copyText = async (text: string, key: 'sol' | 'sdk') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#D0D5DD] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Technical Specification · Optional On-Chain Anchoring
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold text-[#1E293B]">
            BallotProofRegistry.sol &amp; zkTLS Spec
          </h1>
        </div>
        <CivicStamp
          label={isMockChain ? 'Mock Chain' : 'Live Testnet'}
          sublabel="Solidity 0.8.24"
          variant={isMockChain ? 'slate' : 'indigo'}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Solidity Contract Reference */}
        <section className="lg:col-span-7 bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px]">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#1E293B]">
                contracts/BallotProofRegistry.sol
              </h2>
              <p className="text-xs text-[#64748B]">
                Stores only 32-byte proof hashes, DAO space, proposal ID, and timestamp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyText(BALLOT_PROOF_REGISTRY_SOLIDITY, 'sol')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3730A3] hover:text-[#312E81] whitespace-nowrap"
            >
              {copied === 'sol' ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Solidity
                </>
              )}
            </button>
          </div>
          <pre className="p-5 overflow-x-auto font-mono text-[11.5px] leading-relaxed text-[#1E293B] bg-[#F2F3F0]">
            <code>{BALLOT_PROOF_REGISTRY_SOLIDITY}</code>
          </pre>
        </section>

        {/* Right: Network Config & Primus SDK Flow */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px] p-6">
            <h2 className="font-serif text-lg font-bold text-[#1E293B] pb-3 border-b border-[#E2E8F0]">
              Supported Testnet Registries
            </h2>
            <dl className="divide-y divide-[#E2E8F0] text-xs mt-1">
              {Object.values(SUPPORTED_TESTNETS).map((net) => (
                <div key={net.key} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-[#1E293B]">{net.name}</dt>
                    <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      Chain ID {net.chainId}
                    </span>
                  </div>
                  <dd className="font-mono text-[11px] text-[#475569] break-all">
                    {net.contractAddress}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 pt-3 border-t border-[#E2E8F0] text-xs text-[#64748B] leading-relaxed">
              When <span className="font-mono text-[#1E293B]">MOCK_CHAIN=true</span>, proof anchoring issues deterministic testnet-style receipts without gas fees. Set <span className="font-mono text-[#1E293B]">MOCK_CHAIN=false</span> and configure deployed addresses to submit directly via MetaMask.
            </p>
          </section>

          <section className="bg-[#F9F9F7] border border-[#D0D5DD] rounded-[2px]">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
              <h2 className="font-serif text-base font-bold text-[#1E293B]">
                Primus zkTLS Core Flow
              </h2>
              <button
                type="button"
                onClick={() => void copyText(PRIMUS_SDK_SNIPPET, 'sdk')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3730A3] hover:text-[#312E81] whitespace-nowrap"
              >
                {copied === 'sdk' ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 overflow-x-auto font-mono text-[10.5px] leading-relaxed text-[#1E293B] bg-[#F2F3F0]">
              <code>{PRIMUS_SDK_SNIPPET}</code>
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
