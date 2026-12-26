import type { BallotProofCertificate, ClaimPresetId } from './types';

export function redactWalletAddress(address: string): string {
  const clean = address.trim();
  if (/^0x[a-fA-F0-9]{40}$/.test(clean)) {
    return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
  }
  if (clean.length > 10) {
    return `${clean.slice(0, 5)}...${clean.slice(-4)}`;
  }
  return 'redacted';
}

export function truncateHash(hash: string, prefix = 10, suffix = 8): string {
  if (!hash) return '';
  if (hash.length <= prefix + suffix + 3) return hash;
  return `${hash.slice(0, prefix)}...${hash.slice(-suffix)}`;
}

export function formatCivicTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  } catch {
    return iso;
  }
}

export function formatCivicDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    });
  } catch {
    return iso;
  }
}

export function claimPresetLabel(id: ClaimPresetId, threshold?: number): string {
  switch (id) {
    case 'participated':
      return 'Participated in vote';
    case 'votingPower':
      return threshold
        ? `Voting power ≥ ${threshold.toLocaleString('en-US')} VP`
        : 'Voting power meets threshold';
    case 'delegated':
      return 'Delegated voting power active';
    case 'proposalEnded':
      return 'Proposal voting window closed';
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function certificatesToCsv(records: BallotProofCertificate[]): string {
  const headers = [
    'Record Number',
    'DAO Name',
    'DAO Space',
    'Proposal ID',
    'Proposal Title',
    'Provider',
    'Voter (Redacted)',
    'Verified Claims',
    'Vote Choice Attested',
    'Status',
    'Proof Hash',
    'Issued At (UTC)',
    'On-Chain Tx Hash',
  ];

  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = records.map((rec) => [
    rec.recordNumber,
    rec.daoName,
    rec.daoSpace,
    rec.proposalId,
    rec.proposalTitle,
    rec.providerName,
    rec.voterRedacted,
    rec.claims.filter((c) => c.satisfied).map((c) => c.expression).join('; '),
    'NO (Omitted by design)',
    rec.status.toUpperCase(),
    rec.proofHash,
    rec.issuedAt,
    rec.onChain?.txHash ?? '',
  ]);

  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}
