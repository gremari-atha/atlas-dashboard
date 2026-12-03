import { useAppForm } from "@/hooks/form.hook";
import { cn } from "@/lib/utils";
import { MediaPicker } from "@/components/custom/media-gallery";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  PortalConfig,
  PortalConfigInput,
} from "@/services/portal.service";
import {
  PortalFormSchema,
  portalFormValues,
  portalPayload,
} from "./portal-config.model";

export function PortalConfigForm({
  saved,
  onSubmit,
  isPending,
}: {
  saved: PortalConfig;
  onSubmit: (value: PortalConfigInput) => void | Promise<void>;
  isPending: boolean;
}) {
  const form = useAppForm({
    defaultValues: portalFormValues(saved),
    validators: { onSubmit: PortalFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(portalPayload(value, saved));
    },
  });
  return (
    <form.AppForm>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <FieldGroup>
          <form.AppField name="slug">
            {(field) => (
              <Field data-invalid={field.state.meta.errors.length > 0}>
                <FieldLabel htmlFor="portal-slug">Slug portal</FieldLabel>
                <Input
                  id="portal-slug"
                  value={field.state.value}
                  disabled={saved.configured || isPending}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={field.state.meta.errors.length > 0}
                />
                <FieldDescription>
                  Slug tidak dapat diubah setelah disimpan. Tautan: /
                  {saved.configured ? saved.slug : field.state.value}
                </FieldDescription>
                {field.state.meta.errors.map((error, i) => (
                  <p key={i} role="alert">
                    {error?.message}
                  </p>
                ))}
              </Field>
            )}
          </form.AppField>
          <form.AppField name="brand_name">
            {(field) => (
              <Field>
                <field.TextField label="Nama brand" />
              </Field>
            )}
          </form.AppField>
          <form.AppField name="logo_media_id">
            {(field) => (
              <MediaPicker
                label="Logo portal"
                value={field.state.value}
                onChange={field.handleChange}
              />
            )}
          </form.AppField>
          <form.AppField name="whatsapp">
            {(field) => (
              <Field>
                <field.TextField
                  label="WhatsApp bantuan"
                  placeholder="+628123456789"
                />
              </Field>
            )}
          </form.AppField>
          <form.AppField name="theme">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="portal-theme">Tema portal</FieldLabel>
                <Select
                  value={field.state.value}
                  onValueChange={(v) =>
                    field.handleChange(v as "light" | "dark")
                  }
                >
                  <SelectTrigger id="portal-theme" onBlur={field.handleBlur}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="light">Terang</SelectItem>
                      <SelectItem value="dark">Gelap</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <section
                  aria-label="Pratinjau tema portal"
                  className={cn(
                    "portal-theme-preview rounded-lg border bg-background p-4 text-foreground",
                    field.state.value,
                  )}
                >
                  <p>
                    Pratinjau tema{" "}
                    {field.state.value === "dark" ? "gelap" : "terang"}
                  </p>
                  <p className="text-muted-foreground">
                    Warna portal mengikuti tema tetap tenant.
                  </p>
                </section>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="merchant_code">
            {(field) => (
              <Field>
                <field.TextField label="Kode merchant Notipay" />
                <FieldDescription>
                  Mengganti akun merchant memerlukan konfirmasi integrasi baru
                  dan kedua secret.
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="api_key">
            {(field) => (
              <Field>
                <field.TextField label="API key Notipay" type="password" />
                <FieldDescription>
                  {saved.api_key_configured
                    ? "Sudah tersimpan. Kosongkan untuk mempertahankan key."
                    : "Belum tersimpan."}
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="webhook_secret">
            {(field) => (
              <Field>
                <field.TextField
                  label="Webhook secret Notipay"
                  type="password"
                />
                <FieldDescription>
                  {saved.webhook_secret_configured
                    ? "Sudah tersimpan. Kosongkan untuk mempertahankan secret."
                    : "Belum tersimpan."}
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="new_integration">
            {(field) => (
              <Field>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="portal-new-integration"
                    checked={field.state.value}
                    onCheckedChange={(v) => field.handleChange(v === true)}
                  />
                  <FieldLabel htmlFor="portal-new-integration">
                    Saya mengganti akun integrasi Notipay
                  </FieldLabel>
                </div>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="sales_enabled">
            {(field) => (
              <Field>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="portal-sales"
                    checked={field.state.value}
                    onCheckedChange={(v) => field.handleChange(v === true)}
                  />
                  <FieldLabel htmlFor="portal-sales">
                    Aktifkan penjualan
                  </FieldLabel>
                </div>
                <FieldDescription>
                  Nonaktif hanya menutup pembelian baru. Pembayaran dan akses
                  pembelian lama tetap dapat dilanjutkan.
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
            {([canSubmit, submitting]) => (
              <Button
                type="submit"
                disabled={!canSubmit || submitting || isPending}
              >
                {isPending ? "Menyimpan…" : "Simpan portal"}
              </Button>
            )}
          </form.Subscribe>
        </FieldGroup>
      </form>
    </form.AppForm>
  );
}
