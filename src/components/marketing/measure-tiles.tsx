'use client';

// "What we measure" on the landing page: one tile per rubric category, followed by a tile for each of its
// dimensions, in two columns. Each tile fades up as it scrolls into view, and its icon springs in a moment
// later. Names and descriptions come from src/lib/rubric.ts; only the icons are chosen here.
import { motion } from 'motion/react';
import {
  CodeXml,
  GitCompareArrows,
  Focus,
  GitFork,
  Goal,
  Layers,
  Lightbulb,
  type LucideIcon,
  Scale,
  Scan,
  SearchCheck,
  ShieldCheck,
  Signpost,
  UserRound,
  Zap,
} from 'lucide-react';
import { CATEGORIES, DIMENSIONS, type CategoryId, type DimensionId } from '@/lib/rubric';
import { cn } from '@/lib/utils';

const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  specification: Goal,
  reasoning: Scale,
  workflow: Zap,
  ownership: UserRound,
};

const DIMENSION_ICONS: Record<DimensionId, LucideIcon> = {
  problemFraming: Scan,
  contextAndConstraints: Layers,
  rootCauseReasoning: GitFork,
  criticalReview: SearchCheck,
  tradeOffs: GitCompareArrows,
  codebaseNavigation: CodeXml,
  verification: ShieldCheck,
  scopeControl: Focus,
  direction: Signpost,
  understanding: Lightbulb,
};

// Two columns of categories, each followed by its dimensions.
const COLUMNS: CategoryId[][] = [
  ['specification', 'workflow'],
  ['reasoning', 'ownership'],
];

type TileData = { key: string; icon: LucideIcon; title: string; body: string; category?: boolean; count?: number };

function tilesFor(categories: CategoryId[]): TileData[] {
  return categories.flatMap((cat) => {
    const dims = DIMENSIONS.filter((d) => d.category === cat);
    return [
      { key: cat, icon: CATEGORY_ICONS[cat], title: CATEGORIES[cat].name, body: CATEGORIES[cat].description, category: true, count: dims.length },
      ...dims.map((d) => ({ key: d.id, icon: DIMENSION_ICONS[d.id], title: d.name, body: d.measures })),
    ];
  });
}

// One grid for both columns, so tiles side by side share a row and its height: a description that wraps
// to two lines can't push one column out of line with the other. Each tile is placed by its row and
// column from md up; on phones the grid is one column and keeps the source order (left column first).
export function MeasureTiles() {
  return (
    <ul className="mt-12 grid gap-3 md:grid-cols-2 md:gap-4">
      {COLUMNS.map((categories, col) =>
        tilesFor(categories).map((tile, row) => (
          // Tiles in the same row reach the screen together, so the right column follows a beat later.
          <Tile key={tile.key} tile={tile} row={row} col={col} delay={col * 0.08} />
        )),
      )}
    </ul>
  );
}

function Tile({ tile, row, col, delay }: { tile: TileData; row: number; col: number; delay: number }) {
  const Icon = tile.icon;
  return (
    <motion.li
      className={cn(
        'flex items-center gap-5 rounded-2xl border px-5 py-5 sm:px-6 md:[grid-column:var(--col)] md:[grid-row:var(--row)]',
        tile.category ? 'bg-muted/40' : 'bg-card',
      )}
      style={{ '--row': row + 1, '--col': col + 1 } as React.CSSProperties}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay }}
    >
      <motion.span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center"
        initial={{ opacity: 0, scale: 0.5, rotate: -18 }}
        whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ type: 'spring', stiffness: 320, damping: 14, delay: delay + 0.15 }}
      >
        <Icon className="size-7" strokeWidth={1.6} />
      </motion.span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className={cn('tracking-tight', tile.category ? 'text-lg font-semibold' : 'text-[15px] font-semibold')}>{tile.title}</h3>
          {tile.count != null && <span className="shrink-0 text-xs text-muted-foreground">{tile.count} dimensions</span>}
        </div>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{tile.body.endsWith('.') ? tile.body : `${tile.body}.`}</p>
      </div>
    </motion.li>
  );
}
