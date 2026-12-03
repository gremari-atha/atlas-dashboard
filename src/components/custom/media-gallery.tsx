import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getStoredTenant } from "@/lib/api-client";
import {
  deleteMedia,
  getMedia,
  mediaURL,
  uploadMedia,
  type MediaAsset,
} from "@/services/media.service";

export function MediaGallery({
  onSelect,
}: {
  onSelect?: (asset: MediaAsset) => void;
}) {
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<MediaAsset>();
  const [uploadError, setUploadError] = useState("");
  const client = useQueryClient();
  const key = ["media", getStoredTenant()?.id];
  const query = useQuery({
    queryKey: [...key, page],
    queryFn: ({ signal }) => getMedia(page, signal),
    retry: false,
  });
  const uploaded = useMutation({
    mutationFn: uploadMedia,
    onSuccess: async (asset) => {
      setUploadError("");
      setPage(1);
      await client.invalidateQueries({ queryKey: key });
      toast.success("Gambar berhasil diunggah");
      onSelect?.(asset);
    },
    onError: (error) => setUploadError(error.message),
  });
  const removed = useMutation({
    mutationFn: deleteMedia,
    onSuccess: async () => {
      setDeleting(undefined);
      await client.invalidateQueries({ queryKey: key });
    },
    onError: () => {},
  });
  return (
    <section className="flex flex-col gap-4" aria-label="Galeri Media">
      <Field>
        <FieldLabel htmlFor="media-upload">Unggah gambar</FieldLabel>
        <Input
          id="media-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploaded.isPending || (query.data?.quota.used ?? 0) >= 100}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) uploaded.mutate(file);
            e.target.value = "";
          }}
        />
        <FieldDescription>
          JPEG, PNG, WebP · maksimal 5 MiB / 20 MP ·{" "}
          {query.data?.quota.used ?? "…"}/100 gambar
        </FieldDescription>
      </Field>
      {uploadError ? <p role="alert">{uploadError}</p> : null}
      {query.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : query.error ? (
        <p role="alert">
          Gagal memuat Media.{" "}
          <Button onClick={() => query.refetch()}>Coba lagi</Button>
        </p>
      ) : (
        <>
          {!query.data?.data.length ? (
            <p>Belum ada gambar. Unggah gambar pertama.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {query.data.data.map((asset) => (
                <figure key={asset.id} className="flex min-w-0 flex-col gap-2">
                  <img
                    src={mediaURL(asset)}
                    alt={asset.original_name}
                    className="aspect-square w-full object-contain"
                  />
                  <figcaption className="truncate text-xs">
                    {asset.original_name} · {asset.width}×{asset.height}
                  </figcaption>
                  <div className="flex flex-wrap gap-2">
                    {onSelect ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onSelect(asset)}
                      >
                        Pilih {asset.original_name}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        removed.reset();
                        setDeleting(asset);
                      }}
                    >
                      Hapus {asset.original_name}
                    </Button>
                  </div>
                </figure>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Sebelumnya
            </Button>
            <p>
              {page}/{query.data?.meta.totalPages ?? 1}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={page >= (query.data?.meta.totalPages ?? 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus gambar?</DialogTitle>
            <DialogDescription>
              {deleting?.original_name}. Gambar yang masih digunakan tidak dapat
              dihapus.
            </DialogDescription>
          </DialogHeader>
          {removed.error ? <p role="alert">{removed.error.message}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(undefined)}>
              Batal
            </Button>
            <Button
              disabled={removed.isPending}
              onClick={() => deleting && removed.mutate(deleting.id)}
            >
              Hapus gambar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function MediaPicker({
  value,
  onChange,
  label = "Gambar",
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          {value ? "Ganti" : "Pilih"} {label}
        </Button>
        {value ? (
          <>
            <span className="text-xs">Gambar dipilih</span>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onChange(null)}
            >
              Lepas {label}
            </Button>
          </>
        ) : null}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Pilih {label}</DialogTitle>
            <DialogDescription>
              Pilih dari Media tenant atau unggah gambar baru.
            </DialogDescription>
          </DialogHeader>
          <MediaGallery
            onSelect={(asset) => {
              onChange(asset.id);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </Field>
  );
}
