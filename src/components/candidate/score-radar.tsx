'use client';

// The scored rubric dimensions on one radar, out of 5: all of them, or a campaign's chosen ones.
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { DIMENSIONS, type Dimension, type DimensionId } from '@/lib/rubric';

const config = {
  score: { label: 'Score', color: 'var(--foreground)' },
} satisfies ChartConfig;

// Short axis labels so the chart fits a phone; the full name is in the tooltip and the list below.
const SHORT: Partial<Record<DimensionId, string>> = {
  problemFraming: 'Framing',
  contextAndConstraints: 'Context',
  rootCauseReasoning: 'Root cause',
  criticalReview: 'Review',
  codebaseNavigation: 'Navigation',
  scopeControl: 'Scope',
};

export function ScoreRadar({ scores, dimensions = DIMENSIONS }: { scores: Partial<Record<DimensionId, number>>; dimensions?: Dimension[] }) {
  const data = dimensions.map((d) => ({ axis: SHORT[d.id] ?? d.name, name: d.name, score: scores[d.id] ?? 0 }));
  return (
    <ChartContainer config={config} className="mx-auto aspect-square w-full max-w-[300px]" aria-label="Scores by dimension, out of 5">
      <RadarChart data={data} outerRadius="64%" margin={{ top: 8, right: 28, bottom: 8, left: 28 }}>
        <ChartTooltip cursor={false} content={<ChartTooltipContent labelFormatter={(_, payload) => String(payload?.[0]?.payload?.name ?? '')} />} />
        <PolarGrid gridType="polygon" className="stroke-border" />
        <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={false} axisLine={false} />
        <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} />
        <Radar dataKey="score" fill="var(--color-score)" fillOpacity={0.12} stroke="var(--color-score)" strokeWidth={1.5} dot={{ r: 2, fillOpacity: 1 }} isAnimationActive />
      </RadarChart>
    </ChartContainer>
  );
}
