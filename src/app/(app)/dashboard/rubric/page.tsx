import type { Metadata } from 'next';
import { RubricView } from '@/components/dashboard/rubric-view';

export const metadata: Metadata = { title: 'Rubric' };

export default function RubricPage() {
  return <RubricView />;
}
