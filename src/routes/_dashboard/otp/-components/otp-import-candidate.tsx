import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import type { OtpImportCandidate } from "@/services/otp.service";
export function OtpImportCandidateRow({
  candidate,
  selected,
  onChange,
}: {
  candidate: OtpImportCandidate;
  selected: boolean;
  onChange: (selected: boolean) => void;
}) {
  const disabled = candidate.status === "invalid" || candidate.duplicate;
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <Checkbox
        checked={selected}
        disabled={disabled}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <strong className="truncate text-sm">{candidate.label}</strong>
          <Badge variant={disabled ? "destructive" : "secondary"}>
            {candidate.otp_type}
          </Badge>
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {candidate.issuer || "Tanpa issuer"}
        </span>
        {candidate.duplicate && (
          <span className="text-xs text-destructive">Sudah ada</span>
        )}
        {candidate.error && (
          <span className="text-xs text-destructive">{candidate.error}</span>
        )}
      </span>
    </div>
  );
}
