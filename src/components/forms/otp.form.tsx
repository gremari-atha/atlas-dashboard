import {
  AccountSelect,
  type AccountSelection,
} from "@/components/custom/select/account.select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  OtpAlgorithm,
  OtpCreatePayload,
  OtpMetadata,
  OtpType,
} from "@/services/otp.service";

export interface OtpFormValue extends OtpMetadata {
  secret: string;
  account: AccountSelection | null;
}
export const defaultOtpForm: OtpFormValue = {
  issuer: "",
  label: "",
  otp_type: "totp",
  algorithm: "sha1",
  digits: 6,
  period: 30,
  counter: null,
  secret: "",
  account: null,
};

export function OtpForm({
  value,
  onChange,
  onSubmit,
  pending,
  uri,
  editMode = false,
}: {
  value: OtpFormValue;
  onChange: (value: OtpFormValue) => void;
  onSubmit: (payload: OtpCreatePayload) => void;
  pending: boolean;
  uri?: string;
  editMode?: boolean;
}) {
  const set = <K extends keyof OtpFormValue>(key: K, next: OtpFormValue[K]) =>
    onChange({ ...value, [key]: next });
  return (
    <form
      className="flex min-w-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const common = {
          issuer: value.issuer || undefined,
          label: value.label,
          algorithm: value.algorithm,
          digits: value.digits,
          account_id: value.account?.id,
        };
        onSubmit(
          uri
            ? {
                uri,
                ...common,
                ...(value.otp_type === "hotp"
                  ? { counter: value.counter ?? 0 }
                  : { period: value.period ?? 30 }),
              }
            : {
                ...common,
                secret: value.secret,
                otp_type: value.otp_type,
                ...(value.otp_type === "hotp"
                  ? { counter: value.counter ?? 0 }
                  : { period: value.period ?? 30 }),
              },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label">
          <Input
            required
            value={value.label}
            onChange={(e) => set("label", e.target.value)}
          />
        </Field>
        <Field label="Issuer">
          <Input
            value={value.issuer || ""}
            onChange={(e) => set("issuer", e.target.value)}
          />
        </Field>
      </div>
      {!uri && (
        <Field
          label={editMode ? "Secret Base32 baru (opsional)" : "Secret Base32"}
        >
          <Input
            required={!editMode}
            autoComplete="off"
            value={value.secret}
            onChange={(e) => set("secret", e.target.value)}
          />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Tipe">
          <Select
            value={value.otp_type}
            onValueChange={(v) => set("otp_type", v as OtpType)}
            disabled={!!uri || editMode}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="totp">TOTP</SelectItem>
              <SelectItem value="hotp">HOTP</SelectItem>
              <SelectItem value="steamtotp">Steam</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Algoritma">
          <Select
            value={value.algorithm}
            onValueChange={(v) => set("algorithm", v as OtpAlgorithm)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["sha1", "sha256", "sha512", "md5"].map((item) => (
                <SelectItem key={item} value={item}>
                  {item.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Digit">
          <Input
            type="number"
            min={5}
            max={10}
            value={value.digits}
            onChange={(e) => set("digits", Number(e.target.value))}
          />
        </Field>
      </div>
      <Field label={value.otp_type === "hotp" ? "Counter" : "Periode (detik)"}>
        <Input
          type="number"
          min={0}
          value={
            value.otp_type === "hotp"
              ? (value.counter ?? 0)
              : (value.period ?? 30)
          }
          onChange={(e) =>
            value.otp_type === "hotp"
              ? set("counter", Number(e.target.value))
              : set("period", Number(e.target.value))
          }
        />
      </Field>
      <Field label="Tautkan Akun">
        <AccountSelect
          value={value.account}
          onChange={(account) => set("account", account)}
        />
      </Field>
      <Button disabled={pending} aria-busy={pending}>
        {pending ? "Menyimpan..." : "Simpan OTP"}
      </Button>
    </form>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
