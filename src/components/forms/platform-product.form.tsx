import { useAppForm } from "@/hooks/form.hook";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PlatformProduct } from "@/services/platform-product.service";
import { PortalListingEditor } from "./portal-listing-editor";
import {
  emptyPortalListing,
  PlatformProductFormSchema,
  type PlatformProductFormSubmitData,
} from "./platform-product.model";
export {
  PlatformProductFormSchema,
  type PlatformProductFormSubmitData,
} from "./platform-product.model";

export function PlatformProductForm({
  onSubmit,
  isPending,
  initialData,
  submitButtonText,
}: {
  onSubmit: (values: PlatformProductFormSubmitData) => void;
  isPending: boolean;
  initialData?: PlatformProduct;
  submitButtonText?: string;
}) {
  const form = useAppForm({
    validators: { onSubmit: PlatformProductFormSchema },
    defaultValues: {
      name: initialData?.name ?? "",
      platform: initialData?.platform ?? "",
      variant: initialData?.variant ?? "",
      platform_product_id: initialData?.platform_product_id ?? "",
      product_variant_id: initialData?.product_variant_id ?? "",
      portal: initialData?.portal ?? emptyPortalListing(),
    },
    onSubmit: ({ value }) => onSubmit(value),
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
          <form.AppField name="platform">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="listing-platform">Platform</FieldLabel>
                <Select
                  disabled={!!initialData}
                  value={field.state.value}
                  onValueChange={field.handleChange}
                >
                  <SelectTrigger id="listing-platform">
                    <SelectValue placeholder="Pilih platform…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="Shopee">Shopee</SelectItem>
                      <SelectItem value="portal">Atlas Portal</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {initialData ? (
                  <p className="text-xs text-muted-foreground">
                    Platform tidak dapat diubah setelah disimpan.
                  </p>
                ) : null}
              </Field>
            )}
          </form.AppField>
          <form.AppField name="name">
            {(field) => (
              <Field>
                <field.TextField
                  label="Nama Produk Platform"
                  placeholder="Nama produk di platform…"
                />
              </Field>
            )}
          </form.AppField>
          <form.AppField name="product_variant_id">
            {(field) => (
              <Field>
                <field.ProductVariantSelectField
                  label="Varian Produk"
                  initialData={initialData?.product_variant}
                />
              </Field>
            )}
          </form.AppField>
          <form.Subscribe selector={(state) => state.values.platform}>
            {(platform) =>
              platform === "portal" ? (
                <form.AppField name="portal">
                  {(field) => (
                    <FieldGroup>
                      <PortalListingEditor
                        value={field.state.value}
                        onChange={field.handleChange}
                      />
                      {field.state.meta.errors.length ? (
                        <p role="alert">
                          Periksa panduan, aturan, metadata, tag, durasi lihat
                          akun dan subject inbox. Semua judul/deskripsi wajib
                          diisi; metadata maksimal 15 item, tag maksimal 3,
                          durasi 1–1440 menit.
                        </p>
                      ) : null}
                    </FieldGroup>
                  )}
                </form.AppField>
              ) : (
                <>
                  <form.AppField name="variant">
                    {(field) => (
                      <Field>
                        <field.TextField label="Variant (Opsional)" />
                      </Field>
                    )}
                  </form.AppField>
                  <form.AppField name="platform_product_id">
                    {(field) => (
                      <Field>
                        <field.TextField label="ID Produk Platform (Opsional)" />
                      </Field>
                    )}
                  </form.AppField>
                </>
              )
            }
          </form.Subscribe>
          <form.Subscribe
            selector={(state) => [state.isValid, state.submissionAttempts]}
          >
            {([valid, attempts]) =>
              !valid && attempts ? (
                <p role="alert">
                  Periksa isian listing. Platform, nama dan varian wajib diisi;
                  aturan/panduan/metadata/tag tidak boleh kosong, durasi lihat
                  akun 1–1440 menit dan inbox memerlukan subject.
                </p>
              ) : null
            }
          </form.Subscribe>
          <form.SubscribeButton
            isPending={isPending}
            label={submitButtonText}
          />
        </FieldGroup>
      </form>
    </form.AppForm>
  );
}
