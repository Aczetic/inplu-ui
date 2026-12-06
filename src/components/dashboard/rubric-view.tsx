'use client';

// The Rubric page: the account's rubric library (eval-backend docs/ACCOUNTS.md "Rubric library per account"), which
// campaigns pick from (GET /admin/rubric). The ten built-ins with their 1/3/5 cards, each with Edit and, once edited,
// an "Edited" badge and Reset to default (after a confirmation; eval-backend docs/ACCOUNTS.md "Editing built-in
// dimensions"); then the account's own dimensions with Add, Edit and Delete (after a confirmation). Both forms are
// src/components/campaigns/dimension-form.tsx, with Enhance with AI. Campaigns copy what they pick, so a change here
// applies only to campaigns created or added to afterwards. Then the two computed checks, which aren't scored.
import { AlertTriangle, ChevronsDownUp, ChevronsUpDown, Gauge, Info, Loader2, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { DimensionForm } from '@/components/campaigns/dimension-form';
import { api } from '@/lib/api';
import { MAX_LIBRARY_DIMENSIONS } from '@/lib/dimensions';
import { CATEGORIES, COMPUTED_CHECKS, DIMENSIONS, type CategoryId } from '@/lib/rubric';
import type { Tone } from '@/lib/stage';
import type { LibraryDimension } from '@/lib/types';
import { AnchorCards, AnchorsToggle } from './anchor-cards';
import { FadeIn, HoverLift, StaggerItem, StaggerList } from './motion';
import { PageHeader, Panel } from './page-header';
import { StatusBadge } from './status';
import { useLibrary } from './use-data';

const totalWeight = DIMENSIONS.reduce((sum, d) => sum + d.weight, 0);
const categoryIds = Object.keys(CATEGORIES) as CategoryId[];

const VALUE_TONE: Record<string, Tone> = { green: 'green', amber: 'amber', red: 'red', respected: 'green', violated: 'red' };

export function RubricView() {
  const [open, setOpen] = useState<string[]>([]);
  const allOpen = open.length === DIMENSIONS.length;
  const libraryState = useLibrary();
  const { library, setLibrary, loading } = libraryState;
  const [editingBuiltin, setEditingBuiltin] = useState<string | null>(null); // the built-in id whose form is open
  const [resetting, setResetting] = useState<LibraryDimension | null>(null);
  // The account's text for each built-in (edited or default); the rubric's own text until the library has loaded.
  const builtinText = (id: string) => library.find((row) => row.builtin && row.key === id);
  const editingRow = editingBuiltin ? builtinText(editingBuiltin) : undefined;

  function savedBuiltin(d: LibraryDimension) {
    setLibrary((prev) => prev.map((row) => (row.builtin && row.key === d.key ? d : row)));
    setEditingBuiltin(null);
  }

  return (
    <FadeIn className="space-y-6">
      <PageHeader
        title="Scoring rubric"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            The dimensions your campaigns pick from: the built-in ones and your own. Each campaign sets its own weights.
          </span>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="#own-dimensions">Your dimensions</a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOpen(allOpen ? [] : DIMENSIONS.map((d) => d.id))}>
              {allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />}
              {allOpen ? 'Collapse all' : 'Expand all'}
            </Button>
          </>
        }
      />

      <Panel bodyClassName="space-y-4 p-4 sm:p-5">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/85">
          Reports score their campaign&apos;s dimensions from 1 to 5, based on how the candidate worked with the coding agent across the sessions they chose to share.
          The overall score is the weighted average of the dimensions scored, so a dimension with weight 1.5 counts half as much again as one with weight 1.
          The weights below are where a campaign starts; it can change them.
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

      <div className="space-y-2">
        <div className="space-y-1">
          <h2 className="text-base font-semibold tracking-tight">Built-in dimensions</h2>
          <p className="text-sm text-muted-foreground">Always in your library. Edit their text to fit how you hire; Reset to default brings back the original.</p>
        </div>
        <ChangesNote />
      </div>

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
                {dims.map((d) => {
                  const own = builtinText(d.id);
                  const text = own ?? { name: d.name, measures: d.measures, anchors: d.anchors, edited: false };
                  return (
                    <AccordionItem key={d.id} value={d.id} className="px-4">
                      <AccordionTrigger className="gap-3 py-3.5 hover:no-underline">
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 text-sm font-medium break-words">
                            {text.name}
                            {text.edited && <StatusBadge tone="blue">Edited</StatusBadge>}
                          </span>
                          <span className="block text-sm font-normal break-words whitespace-pre-line text-muted-foreground">{text.measures}</span>
                        </span>
                        <span className="shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-normal text-muted-foreground tabular-nums" title={`Weight ${d.weight} of ${totalWeight}`}>
                          Weight {d.weight}
                        </span>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="space-y-3 pb-1">
                          {text.anchors && <AnchorCards anchors={text.anchors} />}
                          <div className="flex flex-wrap items-center gap-1">
                            <Button size="xs" variant="outline" onClick={() => setEditingBuiltin(d.id)} disabled={!own || loading} aria-label={`Edit ${text.name}`}>
                              <Pencil aria-hidden />
                              Edit
                            </Button>
                            {own?.edited && (
                              <Button size="xs" variant="ghost" onClick={() => setResetting(own)} aria-label={`Reset ${text.name} to default`}>
                                <RotateCcw aria-hidden />
                                Reset to default
                              </Button>
                            )}
                          </div>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </div>
            </section>
          );
        })}
      </Accordion>

      <FormDialog title={`Edit “${editingRow?.name ?? ''}”`} open={!!editingRow} onClose={() => setEditingBuiltin(null)}>
        {editingRow && <DimensionForm key={editingRow.key} editing={editingRow} onSaved={savedBuiltin} onCancel={() => setEditingBuiltin(null)} />}
      </FormDialog>

      <ResetDialog
        dimension={resetting}
        onClose={() => setResetting(null)}
        onReset={(key) => {
          const d = DIMENSIONS.find((row) => row.id === key)!;
          setLibrary((prev) =>
            prev.map((row) => (row.builtin && row.key === key ? { ...row, name: d.name, measures: d.measures, anchors: { ...d.anchors }, edited: false } : row)),
          );
          setResetting(null);
        }}
      />

      <OwnDimensions {...libraryState} />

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

// Campaigns copy what they pick, so nothing here reaches a campaign that already has the dimension.
function ChangesNote() {
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      Changes here apply to campaigns created or added to afterwards, not to existing ones: a campaign keeps its own copy of each dimension, and reports keep the rubric they were scored with.
    </p>
  );
}

// The account's own dimensions: one form open at a time (adding, or editing one), and a confirmation before deleting.
function OwnDimensions({ library, setLibrary, loading, error, reload }: ReturnType<typeof useLibrary>) {
  const [form, setForm] = useState<'add' | string | null>(null); // 'add', the id of the one being edited, or none
  const [deleting, setDeleting] = useState<(LibraryDimension & { id: string }) | null>(null);
  const own = library.filter((d): d is LibraryDimension & { id: string } => !d.builtin && typeof d.id === 'string');
  const atMax = own.length >= MAX_LIBRARY_DIMENSIONS;
  const editing = form && form !== 'add' ? own.find((d) => d.id === form) : undefined;

  function saved(d: LibraryDimension) {
    setLibrary((prev) => (prev.some((row) => row.id === d.id) ? prev.map((row) => (row.id === d.id ? d : row)) : [...prev, d]));
    setForm(null);
  }

  return (
    <section aria-labelledby="own-dimensions" className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="own-dimensions" className="scroll-mt-20 text-base font-semibold tracking-tight">
            Your dimensions
          </h2>
          <p className="text-sm text-muted-foreground">
            Score what the built-in ones don&apos;t cover. Campaigns start each at weight 1.
            {!loading && !error && <span className="tabular-nums"> You can have up to {MAX_LIBRARY_DIMENSIONS} (you have {own.length}).</span>}
          </p>
        </div>
        <Button size="sm" onClick={() => setForm('add')} disabled={loading || (error && library.length === 0) || form === 'add' || atMax} className="w-fit">
          <Plus aria-hidden />
          Add dimension
        </Button>
      </div>
      <ChangesNote />
      {atMax && <p className="text-xs text-muted-foreground">Your library is full. Delete a dimension to add another.</p>}

      <div className="rounded-xl border bg-card">
        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 2 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : error && library.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3 p-4 text-sm text-muted-foreground">
            <AlertTriangle className="size-4" aria-hidden />
            Your dimensions couldn&apos;t be loaded.
            <Button size="xs" variant="outline" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : own.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">You haven&apos;t written any yet. Add one, and campaigns can pick it like a built-in.</p>
        ) : (
          <ul className="divide-y">
            {own.map((d) => (
              <li key={d.id} className="space-y-2 px-4 py-3.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium break-words">{d.name}</h3>
                    <p className="mt-0.5 text-sm break-words whitespace-pre-line text-muted-foreground">{d.measures}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="mr-1 rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">Weight {d.defaultWeight}</span>
                    <Button size="xs" variant="ghost" onClick={() => setForm(d.id)} aria-label={`Edit ${d.name}`}>
                      <Pencil aria-hidden />
                      Edit
                    </Button>
                    <Button size="xs" variant="ghost" onClick={() => setDeleting(d)} aria-label={`Delete ${d.name}`}>
                      <Trash2 aria-hidden />
                      Delete
                    </Button>
                  </div>
                </div>
                <AnchorsToggle anchors={d.anchors} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <FormDialog title={editing ? `Edit “${editing.name}”` : 'Add a dimension'} open={form === 'add' || !!editing} onClose={() => setForm(null)}>
        {editing ? <DimensionForm key={editing.id} editing={editing} onSaved={saved} onCancel={() => setForm(null)} /> : form === 'add' && <DimensionForm onSaved={saved} onCancel={() => setForm(null)} />}
      </FormDialog>

      <DeleteDialog
        dimension={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(id) => {
          setLibrary((prev) => prev.filter((row) => row.id !== id));
          setDeleting(null);
          if (form === id) setForm(null);
        }}
      />
    </section>
  );
}

// Confirm before deleting. A refusal (404: already gone) is shown in the dialog.
// The add and edit form, in a dialog so the list stays where it is behind it. Wide enough for the AI
// suggestion beside the form; scrolls inside when the form is taller than the screen.
function FormDialog({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="break-words">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ dimension, onClose, onDeleted }: { dimension: (LibraryDimension & { id: string }) | null; onClose: () => void; onDeleted: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function remove() {
    if (!dimension) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.deleteLibraryDimension(dimension.id);
      toast.success('Dimension deleted', { description: `New campaigns can’t pick “${dimension.name}”. Campaigns that use it keep their copy.` });
      onDeleted(dimension.id);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'It wasn’t deleted. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={dimension !== null}
      onOpenChange={(open) => {
        if (!open && !busy) {
          setProblem(null);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-words">Delete “{dimension?.name}”?</DialogTitle>
          <DialogDescription>
            It leaves your library, so new campaigns can&apos;t pick it. Campaigns that already use it keep their copy, and their reports keep their scores.
          </DialogDescription>
        </DialogHeader>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button variant="destructive" onClick={remove} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Confirm before putting a built-in back to its default text. A refusal is shown in the dialog.
function ResetDialog({ dimension, onClose, onReset }: { dimension: LibraryDimension | null; onClose: () => void; onReset: (key: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function reset() {
    if (!dimension) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.resetBuiltinDimension(dimension.key);
      toast.success('Back to the default text', { description: 'Campaigns that pick it from now on get the original text. Existing campaigns keep theirs.' });
      onReset(dimension.key);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'It wasn’t reset. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={dimension !== null}
      onOpenChange={(open) => {
        if (!open && !busy) {
          setProblem(null);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-words">Reset “{dimension?.name}” to default?</DialogTitle>
          <DialogDescription>
            Your text for this built-in dimension is replaced by the original. Campaigns that already use it keep their copy, and their reports keep their scores.
          </DialogDescription>
        </DialogHeader>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button onClick={reset} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            Reset to default
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function share(c: CategoryId) {
  const w = DIMENSIONS.filter((d) => d.category === c).reduce((sum, d) => sum + d.weight, 0);
  return Math.round((w / totalWeight) * 100);
}
