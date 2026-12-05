import type { Metadata } from 'next';
import { CampaignView } from '@/components/campaigns/campaign-view';

export const metadata: Metadata = { title: 'Campaign' };

// The campaign is loaded in the browser, like the candidate page: the data lives there.
export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignView id={id} />;
}
