'use client';

// A campaign's end date and candidate limit, as two choices each: "No end date" or a date, "No limit" or a
// number. Used by the New campaign form and by the campaign page's edit state, so both read the same way.
// The rules (end of the chosen day in the person's time zone, in the future; 1–100000) are in src/lib/campaign.ts.
import { CalendarDays } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { checkExpiresAt, checkMaxCandidates, endOfDay, MAX_CANDIDATES_LIMIT, startOfToday, type CampaignLimits } from '@/lib/campaign';
import type { Campaign } from '@/lib/types';
import { formatDate } from '@/lib/wording';

// What the fields hold while someone edits them. `max` is the text typed, checked on save.
export type LimitsDraft = { end: 'none' | 'date'; date: Date | undefined; cap: 'none' | 'number'; max: string };

export const NO_LIMITS: LimitsDraft = { end: 'none', date: undefined, cap: 'none', max: '' };

// The draft for a saved campaign: its end date as a day in the person's time zone, its limit as text.
export function draftFrom(c: Pick<Campaign, 'expiresAt' | 'maxCandidates'>): LimitsDraft {
  const at = c.expiresAt ? new Date(c.expiresAt) : undefined;
  return {
    end: at ? 'date' : 'none',
    date: at && new Date(at.getFullYear(), at.getMonth(), at.getDate()),
    cap: c.maxCandidates ? 'number' : 'none',
    max: c.maxCandidates ? String(c.maxCandidates) : '',
  };
}

// The draft as the API takes it, or the first problem (and which field, to focus it).
export function readDraft(d: LimitsDraft): { limits: CampaignLimits } | { problem: string; field: 'date' | 'max' } {
  let expiresAt: string | null = null;
  if (d.end === 'date') {
    if (!d.date) return { problem: 'Choose an end date, or pick “No end date”.', field: 'date' };
    expiresAt = endOfDay(d.date);
    const problem = checkExpiresAt(expiresAt);
    if (problem) return { problem, field: 'date' };
  }
  let maxCandidates: number | null = null;
  if (d.cap === 'number') {
    const text = d.max.trim();
    if (!text) return { problem: 'Enter the candidate limit, or pick “No limit”.', field: 'max' };
    maxCandidates = /^\d+$/.test(text) ? Number(text) : NaN;
    const problem = checkMaxCandidates(maxCandidates);
    if (problem) return { problem, field: 'max' };
  }
  return { limits: { expiresAt, maxCandidates } };
}

export function LimitsFields({
  value,
  onChange,
  invalid,
  disabled,
  idPrefix,
}: {
  value: LimitsDraft;
  onChange: (next: LimitsDraft) => void;
  invalid?: 'date' | 'max' | null; // the field the last problem was about
  disabled?: boolean;
  idPrefix?: string;
}) {
  const auto = useId();
  const id = idPrefix ?? auto;
  const [pickerOpen, setPickerOpen] = useState(false);
  const set = (patch: Partial<LimitsDraft>) => onChange({ ...value, ...patch });

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <fieldset className="min-w-0 space-y-2.5" disabled={disabled}>
        <legend className="mb-2.5 text-sm font-medium">End date</legend>
        <RadioGroup value={value.end} onValueChange={(v) => set({ end: v as LimitsDraft['end'] })} disabled={disabled} className="gap-2.5">
          <div className="flex items-center gap-2.5">
            <RadioGroupItem value="none" id={`${id}-end-none`} />
            <Label htmlFor={`${id}-end-none`} className="font-normal">
              No end date
            </Label>
          </div>
          <div className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <RadioGroupItem value="date" id={`${id}-end-date`} />
            <Label htmlFor={`${id}-end-date`} className="font-normal">
              Ends on
            </Label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  id={`${id}-date`}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  aria-invalid={invalid === 'date'}
                  aria-label={value.date ? `End date: ${formatDate(value.date.toISOString())}. Change it` : 'Choose an end date'}
                  onClick={() => value.end !== 'date' && set({ end: 'date' })}
                  className={cn('min-w-36 justify-start font-normal tabular-nums', !value.date && 'text-muted-foreground', value.end !== 'date' && 'opacity-70')}
                >
                  <CalendarDays aria-hidden />
                  {value.date ? formatDate(value.date.toISOString()) : 'Choose a date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={value.date}
                  defaultMonth={value.date}
                  disabled={{ before: startOfToday() }}
                  onSelect={(day) => {
                    if (!day) return;
                    set({ end: 'date', date: day });
                    setPickerOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>
        </RadioGroup>
        <p className="text-xs text-pretty text-muted-foreground">
          New candidates can apply until the end of that day, your time. Invites sent from the campaign expire by then at the latest.
        </p>
      </fieldset>

      <fieldset className="min-w-0 space-y-2.5" disabled={disabled}>
        <legend className="mb-2.5 text-sm font-medium">Candidate limit</legend>
        <RadioGroup value={value.cap} onValueChange={(v) => set({ cap: v as LimitsDraft['cap'] })} disabled={disabled} className="gap-2.5">
          <div className="flex items-center gap-2.5">
            <RadioGroupItem value="none" id={`${id}-cap-none`} />
            <Label htmlFor={`${id}-cap-none`} className="font-normal">
              No limit
            </Label>
          </div>
          <div className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <RadioGroupItem value="number" id={`${id}-cap-number`} />
            <Label htmlFor={`${id}-cap-number`} className="font-normal">
              Up to
            </Label>
            <Input
              id={`${id}-max`}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_CANDIDATES_LIMIT}
              step={1}
              placeholder="50"
              value={value.max}
              disabled={disabled}
              aria-label="Candidate limit"
              aria-invalid={invalid === 'max'}
              onFocus={() => value.cap !== 'number' && set({ cap: 'number' })}
              onChange={(e) => set({ cap: 'number', max: e.target.value })}
              className={cn('h-8 w-24 tabular-nums', value.cap !== 'number' && 'opacity-70')}
            />
            <span className="text-sm">candidates</span>
          </div>
        </RadioGroup>
        <p className="text-xs text-pretty text-muted-foreground">
          Everyone invited or applying counts, except revoked invites. Once it’s reached, the link says the opening is full.
        </p>
      </fieldset>
    </div>
  );
}
