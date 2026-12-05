'use client';

import { ChevronsDownUp, ChevronsUpDown, Gauge } from 'lucide-react';
import { useState } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CATEGORIES, COMPUTED_CHECKS, DIMENSIONS, RUBRIC_VERSION, type CategoryId } from '@/lib/rubric';
import type { Tone } from '@/lib/stage';
import { FadeIn, HoverLift, StaggerItem, StaggerList } from './motion';
import { PageHeader, Panel } from './page-header';
import { StatusBadge } from './status';

const totalWeight = DIMENSIONS.reduce((sum, d) => sum + d.weight, 0);
const categoryIds = Object.keys(CATEGORIES) as CategoryId[];

const VALUE_TONE: Record<string, Tone> = { green: 'green', amber: 'amber', red: 'red', respected: 'green', violated: 'red' };

export function RubricView() {
  const [open, setOpen] = useState<string[]>([]);
  const allOpen = open.length === DIMENSIONS.length;

  return (
    <FadeIn className="space-y-6">
      <PageHeader
        title="Scoring rubric"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            What every report is scored on.
            <Badge variant="outline" className="font-mono tabular-nums">
              Rubric {RUBRIC_VERSION}
            </Badge>
          </span>
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => setOpen(allOpen ? [] : DIMENSIONS.map((d) => d.id))}>
            {allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />}
            {allOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        }
      />

      <Panel bodyClassName="space-y-4 p-4 sm:p-5">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/85">
          Every report scores these dimensions from 1 to 5, based on how the candidate worked with the coding agent across the sessions they chose to share.
          The overall score is the weighted average of the dimensions scored, so a dimension with weight 1.5 counts half as much again as one with weight 1.
          The descriptions for 1, 3 and 5 show what each level looks like; 2 and 4 sit between them.
        </p>
        <div>
          <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={categoryIds.map((c) => `${CATEGORIES[c].name}: ${share(c)}% of the overall score`).join(', ')}>
            {categoryIds.map((c, i) => (
              <span key={c} className="h-full" style={{ width: `${share(c)}%` }}>
                <span className="block h-full rounded-[1px] bg-foreground" style={{ opacity: 0.85 - i * 0.18 }} />
              </span>
            ))}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
            {categoryIds.map((c, i) => (
              <li key={c} className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-foreground" style={{ opacity: 0.85 - i * 0.18 }} aria-hidden />
                <span className="text-muted-foreground">{CATEGORIES[c].name}</span>
                <span className="ml-auto font-medium tabular-nums sm:ml-1">{share(c)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </Panel>

      <Accordion type="multiple" value={open} onValueChange={setOpen} className="space-y-6">
        {categoryIds.map((c) => {
          const dims = DIMENSIONS.filter((d) => d.category === c);
          if (dims.length === 0) return null;
          return (
            <section key={c} aria-labelledby={`cat-${c}`}>
              <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
                <h2 id={`cat-${c}`} className="text-sm font-semibold">
                  {CATEGORIES[c].name}
                </h2>
                <p className="text-sm text-muted-foreground">{CATEGORIES[c].description}</p>
              </div>
              <div className="rounded-xl border bg-card">
                {dims.map((d) => (
                  <AccordionItem key={d.id} value={d.id} className="px-4">
                    <AccordionTrigger className="gap-3 py-3.5 hover:no-underline">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{d.name}</span>
                        <span className="block text-sm font-normal text-muted-foreground">{d.measures}</span>
                      </span>
                      <span className="shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-normal text-muted-foreground tabular-nums" title={`Weight ${d.weight} of ${totalWeight}`}>
                        Weight {d.weight}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <ol className="grid gap-2 pb-1 sm:grid-cols-3">
                        {([1, 3, 5] as const).map((level) => (
                          <li key={level} className="rounded-lg border bg-muted/30 p-3">
                            <div className="mb-1.5 flex items-center gap-2">
                              <span className="grid size-5 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background tabular-nums">{level}</span>
                              <span className="text-xs text-muted-foreground">{level === 1 ? 'Weak' : level === 3 ? 'Typical' : 'Strong'}</span>
                            </div>
                            <p className="text-sm leading-snug">{d.anchors[level]}</p>
                          </li>
                        ))}
                      </ol>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </div>
            </section>
          );
        })}
      </Accordion>

      <section aria-labelledby="computed" className="space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 id="computed" className="text-sm font-semibold">
            Computed checks
          </h2>
          <p className="text-sm text-muted-foreground">Measured directly from what the cleaning step found, not scored and not part of the overall score.</p>
        </div>
        <StaggerList as="div" className="grid gap-3 md:grid-cols-2">
          {COMPUTED_CHECKS.map((check) => (
            <StaggerItem as="div" key={check.id}>
              <HoverLift className="h-full rounded-xl border bg-card p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div>
                    <h3 className="text-sm font-medium">{check.name}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{check.measures}</p>
                  </div>
                  <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">
                    <Gauge className="size-3" aria-hidden />
                    Measured directly, not scored
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {Object.entries(check.values).map(([key, text]) => (
                    <li key={key}>
                      <StatusBadge tone={VALUE_TONE[key] ?? 'neutral'}>{text}</StatusBadge>
                    </li>
                  ))}
                </ul>
              </HoverLift>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>
    </FadeIn>
  );
}

function share(c: CategoryId) {
  const w = DIMENSIONS.filter((d) => d.category === c).reduce((sum, d) => sum + d.weight, 0);
  return Math.round((w / totalWeight) * 100);
}
