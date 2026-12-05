import type { Metadata } from 'next';
import { CandidateView } from '@/components/candidate/candidate-view';

export const metadata: Metadata = { title: 'Candidate' };

// The candidate is loaded in the browser: the data (and anything changed this session) lives there.
export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CandidateView id={id} />;
}
