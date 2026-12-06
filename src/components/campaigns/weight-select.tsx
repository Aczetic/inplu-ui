'use client';

// A campaign dimension's weight: 0.5 to 3 in steps of 0.5 (WEIGHTS in src/lib/dimensions.ts). Used by the New campaign
// form, the campaign page's rubric panel and its "Add from library" dialog.
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { WEIGHTS } from '@/lib/dimensions';

export function WeightSelect({ value, onChange, label, disabled }: { value: number; onChange: (weight: number) => void; label: string; disabled?: boolean }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
      <SelectTrigger size="sm" className="w-[4.5rem] tabular-nums" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {WEIGHTS.map((w) => (
          <SelectItem key={w} value={String(w)}>
            {w}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
