import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STAGES, stageMeta, type Stage } from "@/lib/workspace";
import { cn } from "@/lib/utils";

export function StageSelect({ value, onChange, className, ariaLabel = "Pipeline stage" }: {
  value?: Stage;
  onChange: (s: Stage) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const m = stageMeta(value);
  return (
    <Select value={value ?? "new"} onValueChange={(v) => onChange(v as Stage)}>
      <SelectTrigger aria-label={ariaLabel} className={cn("h-8 w-[130px] gap-1.5 rounded-full border px-2.5 text-xs font-medium shadow-none", m.tone, className)}>
        <span className="flex items-center gap-1.5">
          <i className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        {STAGES.map((s) => (
          <SelectItem key={s.id} value={s.id} className="text-sm">
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
