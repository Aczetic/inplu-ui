'use client';

// "What we measure" on the landing page: one card per rubric category, with its name, count and description
// at the top and its dimensions as rows inside. Each card fades up as it scrolls into view, and its icons
// spring in a moment later. Names and descriptions come from src/lib/rubric.ts; only the icons are chosen here.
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

// From md the cards sit two a row, paired by size so a row's cards are the same height and their headers line
// up: Specification and Ownership (two dimensions each), then Reasoning and Workflow (three each). Phones keep
// the rubric's order.
const PAIRED_ORDER: Record<CategoryId, string> = {
  specification: 'md:order-1',
  ownership: 'md:order-2',
  reasoning: 'md:order-3',
  workflow: 'md:order-4',
};

const sentence = (text: string) => (text.endsWith('.') ? text : `${text}.`);

export function MeasureTiles() {
  const categories = Object.keys(CATEGORIES) as CategoryId[];
  return (
    <ul className="mt-12 grid gap-3 md:grid-cols-2 md:gap-4">
      {categories.map((cat) => (
        // The right-hand card of each row follows a beat later.
        <CategoryCard key={cat} id={cat} delay={cat === 'ownership' || cat === 'workflow' ? 0.08 : 0} />
      ))}
    </ul>
  );
}

function CategoryCard({ id, delay }: { id: CategoryId; delay: number }) {
  const Icon = CATEGORY_ICONS[id];
  const dims = DIMENSIONS.filter((d) => d.category === id);
  return (
    <motion.li
      className={cn('overflow-hidden rounded-2xl border bg-card', PAIRED_ORDER[id])}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay }}
    >
      <div className="flex items-start gap-4 border-b bg-muted/40 px-4 py-4 sm:px-6 sm:py-5">
        <SpringIcon icon={Icon} delay={delay + 0.15} className="size-7" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-semibold tracking-tight">{CATEGORIES[id].name}</h3>
            <span className="shrink-0 text-xs text-muted-foreground">{dims.length} dimensions</span>
          </div>
          <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{sentence(CATEGORIES[id].description)}</p>
        </div>
      </div>
      <ul className="divide-y">
        {dims.map((d, i) => (
          <li key={d.id} className="flex items-start gap-4 px-4 py-3 sm:px-6 sm:py-4">
            <SpringIcon icon={DIMENSION_ICONS[d.id]} delay={delay + 0.25 + i * 0.06} className="size-5" />
            <div className="min-w-0 flex-1">
              <h4 className="text-[15px] font-medium tracking-tight">{d.name}</h4>
              <p className="mt-0.5 text-sm text-balance text-muted-foreground">{sentence(d.measures)}</p>
            </div>
          </li>
        ))}
      </ul>
    </motion.li>
  );
}

// An icon in a fixed 28 px slot (so titles line up whatever its size), springing in a moment after its card.
function SpringIcon({ icon: Icon, delay, className }: { icon: LucideIcon; delay: number; className: string }) {
  return (
    <motion.span
      aria-hidden
      className="grid size-7 shrink-0 place-items-center"
      initial={{ opacity: 0, scale: 0.5, rotate: -18 }}
      whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ type: 'spring', stiffness: 320, damping: 14, delay }}
    >
      <Icon className={className} strokeWidth={1.6} />
    </motion.span>
  );
}
