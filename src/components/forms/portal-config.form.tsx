import { Store } from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PORTAL_COLOR_THEMES,
  type PortalColorTheme,
  type PortalConfig,
  type PortalConfigInput,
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
                <FieldDescription>
                  Mode terang atau gelap untuk seluruh halaman portal.
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="color_theme">
            {(field) => (
              <Field>
                <FieldLabel id="portal-color-theme-label">
                  Tema warna
                </FieldLabel>
                <RadioGroup
                  aria-labelledby="portal-color-theme-label"
                  value={field.state.value}
                  onValueChange={(v) => {
                    field.handleChange(v as PortalColorTheme);
                    field.handleBlur();
                  }}
                  className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {PORTAL_COLOR_THEMES.map((option) => {
                    const selected = field.state.value === option.id;
                    return (
                      <label
                        key={option.id}
                        htmlFor={`portal-color-${option.id}`}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 rounded-xl border bg-card p-2.5 transition-colors",
                          selected
                            ? "border-primary ring-2 ring-primary/20"
                            : "border-border hover:border-primary/40",
                        )}
                      >
                        <RadioGroupItem
                          id={`portal-color-${option.id}`}
                          value={option.id}
                        />
                        <span
                          aria-hidden="true"
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg shadow-inner"
                          style={{
                            background: `linear-gradient(135deg, ${option.swatch[0]}, ${option.swatch[1]})`,
                          }}
                        >
                          <span className="size-2.5 rounded-full bg-white/90 shadow-sm" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold">
                            {option.label}
                          </span>
                          <span className="block text-[11px] leading-snug text-muted-foreground">
                            {option.description}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </RadioGroup>
                <FieldDescription>
                  Hanya mengganti warna aksen, latar, dan sorotan. Layout
                  halaman portal tetap sama untuk semua tema.
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.Subscribe
            selector={(s) => [s.values.theme, s.values.color_theme] as const}
          >
            {([theme, colorTheme]) => {
              const option =
                PORTAL_COLOR_THEMES.find((item) => item.id === colorTheme) ??
                PORTAL_COLOR_THEMES[0];
              return (
                <section
                  aria-label="Pratinjau tema portal"
                  data-palette={colorTheme}
                  className={cn(
                    "portal-theme-preview overflow-hidden rounded-xl border bg-background p-4 text-foreground",
                    theme,
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">
                        Pratinjau tema{" "}
                        {theme === "dark" ? "gelap" : "terang"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Palet {option.label} hanya mengganti warna; layout tetap
                        sama.
                      </p>
                    </div>
                    <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-soft-foreground">
                      {option.label}
                    </span>
                  </div>
                  <div className="mt-4 rounded-xl border bg-card p-3 text-card-foreground shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                          <Store className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-xs font-semibold">Nama brand</p>
                          <p className="text-[10px] text-muted-foreground">
                            Toko produk digital
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full border bg-background px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
                        Bantuan
                      </span>
                    </div>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.15fr_1fr]">
                      <div className="rounded-lg bg-gradient-to-br from-hero-from via-background to-hero-to p-3">
                        <p className="text-[10px] font-semibold tracking-wider text-primary uppercase">
                          Produk digital
                        </p>
                        <p className="mt-1 text-sm leading-snug font-semibold">
                          Produk pilihan, akses langsung.
                        </p>
                        <div className="mt-3 h-1.5 w-20 rounded-full bg-primary-soft-foreground/25" />
                        <div className="mt-1.5 h-1.5 w-28 rounded-full bg-muted-foreground/25" />
                      </div>
                      <div className="rounded-lg border bg-background p-2.5">
                        <div className="mb-2 h-12 rounded-md bg-gradient-to-br from-primary-soft to-hero-to" />
                        <p className="text-[11px] font-semibold">
                          Nama produk
                        </p>
                        <p className="mt-0.5 text-[11px] font-bold">
                          Rp 99.000
                        </p>
                        <span className="mt-2 inline-flex h-6 w-full items-center justify-center rounded-md bg-primary text-[10px] font-semibold text-primary-foreground">
                          Pilih produk
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              );
            }}
          </form.Subscribe>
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
