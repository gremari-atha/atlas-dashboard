import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAppForm } from "@/hooks/form.hook";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getAllPlatformProduct,
  getPlatformProductById,
} from "@/services/platform-product.service";
import { getStoredTenant } from "@/lib/api-client";
import type { Promo, PromoInput } from "@/services/promo.service";
import { z } from "zod";

export const PromoSchema = z
  .object({
    code: z
      .string()
      .regex(/^[A-Z0-9]{3,12}$/, "Kode 3–12 huruf kapital atau angka"),
    active: z.boolean(),
    platform_product_id: z.string().nullable(),
    discount_type: z.enum(["percent", "nominal", "price"]),
    discount_value: z.number().int().positive("Nilai harus positif"),
    revision: z.number(),
  })
  .refine((v) => v.discount_type !== "percent" || v.discount_value < 100, {
    path: ["discount_value"],
    message: "Persen harus kurang dari 100",
  });
export const promoExamples = {
  percent: "Rp7.000 −15% → Rp5.900 (dibulatkan turun ke ratusan).",
  nominal: "Rp7.000 −Rp2.000 → Rp5.000.",
  price: "Harga produk Rp2.000 → Rp2.000, bukan diskon Rp2.000.",
};
export function PromoForm({
  saved,
  onSubmit,
  isPending,
}: {
  saved?: Promo;
  onSubmit: (value: PromoInput) => void | Promise<void>;
  isPending: boolean;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const listings = useQuery({
    queryKey: [
      "platform-product",
      getStoredTenant()?.id,
      "portal",
      "promo-targets",
      page,
      search,
    ],
    queryFn: ({ signal }) =>
      getAllPlatformProduct({
        platform: "portal",
        name: search,
        page,
        limit: 50,
        signal,
      }),
    retry: false,
  });
  const defaults: PromoInput = saved
    ? {
        code: saved.code,
        active: saved.active,
        platform_product_id: saved.platform_product_id,
        discount_type: saved.discount_type,
        discount_value: saved.discount_value,
        revision: saved.revision,
      }
    : {
        code: "",
        active: true,
        platform_product_id: null,
        discount_type: "percent",
        discount_value: 15,
        revision: 0,
      };
  const form = useAppForm({
    defaultValues: defaults,
    validators: { onSubmit: PromoSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(value);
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
          <form.AppField name="code">
            {(field) => (
              <Field>
                <field.TextField label="Kode promo" />
              </Field>
            )}
          </form.AppField>
          <form.AppField name="platform_product_id">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="promo-target-search">
                  Cari listing portal
                </FieldLabel>
                <Input
                  id="promo-target-search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
                <FieldLabel htmlFor="promo-target">Target promo</FieldLabel>
                <Select
                  value={field.state.value ?? "all"}
                  onValueChange={(v) =>
                    field.handleChange(v === "all" ? null : v)
                  }
                >
                  <SelectTrigger id="promo-target">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">Semua listing portal</SelectItem>
                      {field.state.value &&
                      !listings.data?.items.some(
                        (item) => item.id === field.state.value,
                      ) ? (
                        <SelectedPromoTarget id={field.state.value} />
                      ) : null}
                      {listings.data?.items.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1 || listings.isFetching}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Listing sebelumnya
                  </Button>
                  <span>Halaman listing {page}</span>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      listings.isFetching ||
                      !listings.data ||
                      page >= listings.data.paginationData.totalPage
                    }
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Listing berikutnya
                  </Button>
                </div>
                {listings.error ? (
                  <p role="alert">
                    Gagal memuat target listing.{" "}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => listings.refetch()}
                    >
                      Coba muat listing
                    </Button>
                  </p>
                ) : null}
              </Field>
            )}
          </form.AppField>
          <form.AppField name="discount_type">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="promo-type">Tipe diskon</FieldLabel>
                <Select
                  value={field.state.value}
                  onValueChange={(v) =>
                    field.handleChange(v as PromoInput["discount_type"])
                  }
                >
                  <SelectTrigger id="promo-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="percent">Persen</SelectItem>
                      <SelectItem value="nominal">Nominal</SelectItem>
                      <SelectItem value="price">Harga produk</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FieldDescription>
                  {promoExamples[field.state.value]}
                </FieldDescription>
              </Field>
            )}
          </form.AppField>
          <form.AppField name="discount_value">
            {(field) => (
              <Field data-invalid={field.state.meta.errors.length > 0}>
                <FieldLabel htmlFor="promo-value">Nilai diskon</FieldLabel>
                <Input
                  id="promo-value"
                  type="number"
                  min={1}
                  step={1}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.valueAsNumber)}
                  aria-invalid={field.state.meta.errors.length > 0}
                />
                {field.state.meta.errors.map((e, i) => (
                  <p key={i} role="alert">
                    {e?.message}
                  </p>
                ))}
              </Field>
            )}
          </form.AppField>
          <form.AppField name="active">
            {(field) => (
              <Field>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="promo-active"
                    checked={field.state.value}
                    onCheckedChange={(v) => field.handleChange(v === true)}
                  />
                  <FieldLabel htmlFor="promo-active">Promo aktif</FieldLabel>
                </div>
                <FieldDescription>
                  Promo hanya berlaku untuk Atlas Portal. Promo global dapat
                  ditolak bila harga listing tidak memenuhi syarat.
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
                Simpan promo
              </Button>
            )}
          </form.Subscribe>
        </FieldGroup>
      </form>
    </form.AppForm>
  );
}

function SelectedPromoTarget({ id }: { id: string }) {
  const target = useQuery({
    queryKey: ["platform-product", getStoredTenant()?.id, "detail", id],
    queryFn: ({ signal }) => getPlatformProductById(id, signal),
    retry: false,
  });
  return (
    <SelectItem value={id}>
      {target.data?.name ?? `Listing terpilih (${id})`}
    </SelectItem>
  );
}
