// One command in a mono box, with a copy button. `prompt` is "$" for a terminal, ">" inside Claude Code.
import { CopyButton } from '@/components/marketing/copy-button';
import { cn } from '@/lib/utils';

export function CommandBlock({ command, prompt = '$', className }: { command: string; prompt?: '$' | '>'; className?: string }) {
  return (
    <div className={cn('flex items-start gap-2 rounded-lg border bg-muted/40 py-1 pr-1 pl-3 font-mono text-[13px] leading-5', className)}>
      <span aria-hidden className="py-1.5 select-none text-muted-foreground">
        {prompt}
      </span>
      <code className="min-w-0 flex-1 py-1.5 [overflow-wrap:anywhere]">{command}</code>
      <CopyButton value={command} label="Copy command" />
    </div>
  );
}
