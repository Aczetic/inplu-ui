import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CandidatesTable, CandidatesTableFallback } from '@/components/dashboard/candidates-table';

export const metadata: Metadata = { title: 'Candidates' };

export default function CandidatesPage() {
  return (
    <Suspense fallback={<CandidatesTableFallback />}>
      <CandidatesTable />
    </Suspense>
  );
}
