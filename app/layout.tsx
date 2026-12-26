import type { Metadata } from 'next';
import { Libre_Baskerville, Public_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { BallotStoreProvider } from '@/lib/ballot-store';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';

const libreBaskerville = Libre_Baskerville({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-libre-baskerville',
  display: 'swap',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-public-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Primus DAO Ballot — Privacy-Preserving Governance Proof Ledger',
  description:
    'Cryptographically prove off-chain DAO voting participation and voting-power thresholds via Primus zkTLS without exposing your vote choice or full holdings.',
  openGraph: {
    title: 'Primus DAO Ballot — Privacy-Preserving Governance Proof Ledger',
    description:
      'Prove DAO governance participation and threshold voting power using Primus zkTLS while keeping vote direction confidential.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Primus DAO Ballot',
    description:
      'Privacy-preserving off-chain DAO voting proof certificates powered by Primus zkTLS.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${libreBaskerville.variable} ${publicSans.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-[#EEF0F2] text-[#1E293B] font-sans antialiased"
      >
        <BallotStoreProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </BallotStoreProvider>
      </body>
    </html>
  );
}
