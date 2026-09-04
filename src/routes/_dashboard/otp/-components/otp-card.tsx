import { Copy, Download, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { OtpItem } from "@/services/otp.service";

export function OtpCard({
  otp,
  now,
  selected,
  selectionDisabled,
  onSelect,
  onCopy,
  onEdit,
  onDelete,
  onExport,
}: {
  otp: OtpItem;
  now: number;
  selected: boolean;
  selectionDisabled: boolean;
  onSelect: (checked: boolean) => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const expires = otp.expires_at ? Date.parse(otp.expires_at) : 0;
  const rolled = expires > 0 && now >= expires && otp.next_code;
  const code = rolled ? otp.next_code : otp.current_code;
  const seconds = expires
    ? Math.max(0, Math.ceil((expires - now) / 1000))
    : null;
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="truncate text-base">{otp.label}</CardTitle>
          <p className="truncate text-xs text-muted-foreground">
            {otp.issuer || "Tanpa issuer"}
          </p>
        </div>
        <Checkbox
          checked={selected}
          disabled={selectionDisabled && !selected}
          onCheckedChange={(value) => onSelect(value === true)}
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className="font-mono text-3xl font-bold tracking-[0.18em]"
            onClick={onCopy}
            aria-label={`Salin kode untuk ${otp.label}`}
          >
            {code}
          </button>
          <Badge variant="secondary">{otp.otp_type}</Badge>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span aria-live="polite">
            {otp.account
              ? `${otp.account.label || "Akun"}${otp.account.email ? ` - ${otp.account.email}` : ""}`
              : "Tidak tertaut"}
          </span>
          <span>
            {otp.otp_type === "hotp"
              ? `Counter ${otp.counter ?? 0}`
              : `${seconds ?? 0} dtk`}
          </span>
        </div>
      </CardContent>
      <CardFooter className="grid grid-cols-4 gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Salin kode"
          onClick={onCopy}
        >
          <Copy />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Ubah"
          onClick={onEdit}
        >
          <Pencil />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Ekspor"
          onClick={onExport}
        >
          <Download />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Hapus"
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </CardFooter>
    </Card>
  );
}
