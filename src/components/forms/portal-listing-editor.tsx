import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MediaPicker } from "@/components/custom/media-gallery";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { getAllEmailSubject } from "@/services/email-subject.service";
import type { PortalListing } from "@/services/platform-product.service";
import { getStoredTenant } from "@/lib/api-client";

function SubjectPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(1);
  const subjects = useQuery({
    queryKey: ["email-subject", getStoredTenant()?.id, "portal-select", page],
    queryFn: ({ signal }) =>
      getAllEmailSubject({
        page,
        limit: 50,
        order_by: "subject",
        order_direction: "asc",
        signal,
      }),
    enabled: open,
  });
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Pilih subject inbox ({value.length})
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Subject inbox</DialogTitle>
            <DialogDescription>
              Hanya subject terpilih yang dapat dibaca pelanggan. Tidak
              menampilkan isi email.
            </DialogDescription>
          </DialogHeader>
          {subjects.isPending ? (
            <p>Memuat…</p>
          ) : subjects.error ? (
            <p role="alert">Gagal memuat subject</p>
          ) : (
            <FieldGroup>
              {subjects.data?.items.map((subject) => (
                <Field key={subject.id}>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={`subject-${subject.id}`}
                      checked={value.includes(subject.id)}
                      onCheckedChange={(checked) =>
                        onChange(
                          checked === true
                            ? [...value, subject.id]
                            : value.filter((id) => id !== subject.id),
                        )
                      }
                    />
                    <FieldLabel htmlFor={`subject-${subject.id}`}>
                      {subject.subject}
                    </FieldLabel>
                  </div>
                </Field>
              ))}
            </FieldGroup>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page >= (subjects.data?.paginationData.totalPage ?? 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </Button>
            <Button type="button" onClick={() => setOpen(false)}>
              Selesai memilih subject
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function PortalListingEditor({
  value,
  onChange,
}: {
  value: PortalListing;
  onChange: (value: PortalListing) => void;
}) {
  const change = (patch: Partial<PortalListing>) =>
    onChange({ ...value, ...patch });
  return (
    <FieldGroup>
      <MediaPicker
        label="Gambar produk"
        value={value.image_media_id}
        onChange={(image_media_id) => change({ image_media_id })}
      />
      {(
        [
          ["active", "Listing aktif"],
          ["enable_otp", "Aktifkan OTP"],
          ["enable_inbox", "Aktifkan inbox"],
        ] as const
      ).map(([key, label]) => (
        <Field key={key}>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`listing-${key}`}
              checked={value[key]}
              onCheckedChange={(v) => change({ [key]: v === true })}
            />
            <FieldLabel htmlFor={`listing-${key}`}>{label}</FieldLabel>
          </div>
        </Field>
      ))}
      {value.enable_inbox ? (
        <SubjectPicker
          value={value.subject_ids}
          onChange={(subject_ids) => change({ subject_ids })}
        />
      ) : null}
      <Field>
        <FieldLabel htmlFor="portal-access-window">
          Durasi lihat akun (menit)
        </FieldLabel>
        <div className="relative max-w-56">
          <Input
            id="portal-access-window"
            type="number"
            min={1}
            max={1440}
            step={1}
            inputMode="numeric"
            value={
              Number.isFinite(value.access_window_minutes)
                ? value.access_window_minutes
                : ""
            }
            onChange={(e) =>
              change({
                access_window_minutes:
                  e.target.value === "" ? Number.NaN : Number(e.target.value),
              })
            }
            className="pr-14"
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-medium text-muted-foreground">
            menit
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Default 10 menit. Timer mulai saat pembeli menekan "Lihat akun",
          tidak direset, dan perubahan tidak mengubah akses yang sudah terbuka.
          Minimal 1, maksimal 1440 menit.
        </p>
      </Field>
      <fieldset className="flex flex-col gap-3">
        <legend>Tag produk</legend>
        <p className="text-xs text-muted-foreground">
          Maksimal 3 tag, masing-masing maksimal 24 karakter. Tampil di katalog
          dan halaman detail produk, sejajar dengan durasi. Contoh: Paket 1
          bulan.
        </p>
        {value.tags.map((tag, index) => (
          <Field key={index}>
            <FieldLabel htmlFor={`tag-${index}`}>Tag {index + 1}</FieldLabel>
            <Input
              id={`tag-${index}`}
              value={tag}
              maxLength={24}
              onChange={(e) =>
                change({
                  tags: value.tags.map((item, i) =>
                    i === index ? e.target.value : item,
                  ),
                })
              }
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={index === 0}
                onClick={() => {
                  const tags = [...value.tags];
                  [tags[index - 1], tags[index]] = [
                    tags[index],
                    tags[index - 1],
                  ];
                  change({ tags });
                }}
              >
                Naikkan tag {index + 1}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  change({ tags: value.tags.filter((_, i) => i !== index) })
                }
              >
                Hapus tag {index + 1}
              </Button>
            </div>
          </Field>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={value.tags.length >= 3}
          onClick={() => change({ tags: [...value.tags, ""] })}
        >
          Tambah tag
        </Button>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend>Metadata profil akun</legend>
        <p className="text-xs text-muted-foreground">
          Maksimal 15 item. Isi judul tampilan dan key metadata dari profil akun
          yang didapat; contoh Judul: PIN, Key: pin. Key yang tidak ditemukan
          ditampilkan sebagai "-". Jangan menaruh password/OTP di sini.
        </p>
        {value.product_metadata.map((item, index) => (
          <Field key={index}>
            <FieldLabel htmlFor={`metadata-title-${index}`}>
              Judul metadata {index + 1}
            </FieldLabel>
            <Input
              id={`metadata-title-${index}`}
              value={item.title}
              maxLength={500}
              onChange={(e) =>
                change({
                  product_metadata: value.product_metadata.map((entry, i) =>
                    i === index
                      ? { ...entry, title: e.target.value }
                      : entry,
                  ),
                })
              }
            />
            <FieldLabel htmlFor={`metadata-key-${index}`}>
              Key metadata {index + 1}
            </FieldLabel>
            <Input
              id={`metadata-key-${index}`}
              value={item.metadata}
              maxLength={500}
              onChange={(e) =>
                change({
                  product_metadata: value.product_metadata.map((entry, i) =>
                    i === index
                      ? { ...entry, metadata: e.target.value }
                      : entry,
                  ),
                })
              }
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={index === 0}
                onClick={() => {
                  const metadata = [...value.product_metadata];
                  [metadata[index - 1], metadata[index]] = [
                    metadata[index],
                    metadata[index - 1],
                  ];
                  change({ product_metadata: metadata });
                }}
              >
                Naikkan metadata {index + 1}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  change({
                    product_metadata: value.product_metadata.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
              >
                Hapus metadata {index + 1}
              </Button>
            </div>
          </Field>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={value.product_metadata.length >= 15}
          onClick={() =>
            change({
              product_metadata: [
                ...value.product_metadata,
                { title: "", metadata: "" },
              ],
            })
          }
        >
          Tambah metadata
        </Button>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend>Aturan pembelian</legend>
        {value.rules.map((rule, index) => (
          <Field key={index}>
            <FieldLabel htmlFor={`rule-${index}`}>
              Aturan {index + 1}
            </FieldLabel>
            <Input
              id={`rule-${index}`}
              value={rule}
              onChange={(e) =>
                change({
                  rules: value.rules.map((r, i) =>
                    i === index ? e.target.value : r,
                  ),
                })
              }
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={index === 0}
                onClick={() => {
                  const rules = [...value.rules];
                  [rules[index - 1], rules[index]] = [
                    rules[index],
                    rules[index - 1],
                  ];
                  change({ rules });
                }}
              >
                Naikkan aturan {index + 1}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  change({ rules: value.rules.filter((_, i) => i !== index) })
                }
              >
                Hapus aturan {index + 1}
              </Button>
            </div>
          </Field>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={value.rules.length >= 100}
          onClick={() => change({ rules: [...value.rules, ""] })}
        >
          Tambah aturan
        </Button>
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend>Panduan login</legend>
        {value.login_steps.map((step, index) => (
          // Chromium can collapse a reordered size-contained flex row inside a
          // fieldset after the Media portal closes. This row has no container queries.
          <FieldGroup
            key={step.id ?? index}
            style={{ containerType: "normal" }}
          >
            <Field>
              <FieldLabel htmlFor={`step-title-${index}`}>
                Judul langkah {index + 1}
              </FieldLabel>
              <Input
                id={`step-title-${index}`}
                value={step.title}
                onChange={(e) =>
                  change({
                    login_steps: value.login_steps.map((s, i) =>
                      i === index ? { ...s, title: e.target.value } : s,
                    ),
                  })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`step-desc-${index}`}>
                Deskripsi langkah {index + 1}
              </FieldLabel>
              <Textarea
                id={`step-desc-${index}`}
                value={step.description}
                onChange={(e) =>
                  change({
                    login_steps: value.login_steps.map((s, i) =>
                      i === index ? { ...s, description: e.target.value } : s,
                    ),
                  })
                }
              />
            </Field>
            <MediaPicker
              label={`Gambar langkah ${index + 1}`}
              value={step.image_media_id}
              onChange={(image_media_id) =>
                change({
                  login_steps: value.login_steps.map((s, i) =>
                    i === index ? { ...s, image_media_id } : s,
                  ),
                })
              }
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={index === 0}
                onClick={() => {
                  const login_steps = [...value.login_steps];
                  [login_steps[index - 1], login_steps[index]] = [
                    login_steps[index],
                    login_steps[index - 1],
                  ];
                  change({ login_steps });
                }}
              >
                Naikkan langkah {index + 1}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  change({
                    login_steps: value.login_steps.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
              >
                Hapus langkah {index + 1}
              </Button>
            </div>
          </FieldGroup>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={value.login_steps.length >= 100}
          onClick={() =>
            change({
              login_steps: [
                ...value.login_steps,
                {
                  id: crypto.randomUUID(),
                  title: "",
                  description: "",
                  image_media_id: null,
                },
              ],
            })
          }
        >
          Tambah langkah
        </Button>
      </fieldset>
    </FieldGroup>
  );
}
