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
      <CardHeader className="flex items-center justify-start gap-3">
        <Checkbox
          checked={selected}
          disabled={selectionDisabled && !selected}
          onCheckedChange={(value) => onSelect(value === true)}
        />
        <div className="min-w-0">
          <CardTitle className="truncate text-base">{otp.label}</CardTitle>
          <p className="truncate text-xs text-muted-foreground">
            {otp.issuer || "Tanpa issuer"}
          </p>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <button type="button" onClick={onCopy} className="flex flex-col items-center justify-center gap-1" aria-label={`Salin kode untuk ${otp.label}`}>
          <span className="text-primary text-3xl font-bold tracking-[0.18em]">
            {code}
          </span>
          <span>
            {otp.otp_type === "hotp"
              ? `Counter ${otp.counter ?? 0}`
              : `${seconds ?? 0} dtk`}
          </span>
        </button>
        <div className="flex justify-between text-xs text-muted-foreground">
          <div>
            {otp.account ? (
              <>
                <p>{otp.account.email ? `${otp.account.email}` : 'Email tidak terdeteksi'}</p>
                <p>{otp.account.product_name ? `${otp.account.product_name}` : '[produk tidak terdeteksi]'} {otp.account.variant_name ? `${otp.account.variant_name}` : '[varian tidak terdeteksi]'}</p>
              </>
            ):(
              <p>Tidak tertaut pada akun</p>
            )}

          </div>
          <Badge variant="secondary">{otp.otp_type.toUpperCase()}</Badge>
        </div>
      </CardContent>
      <CardFooter className="flex justify-around items-center gap-2">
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
