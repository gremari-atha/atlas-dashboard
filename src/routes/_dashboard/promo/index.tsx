import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Pagination } from "@/components/custom/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { PromoForm } from "@/components/forms/promo.form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { getStoredTenant } from "@/lib/api-client";
import {
  getPromos,
  getPromo,
  savePromo,
  deletePromo,
  type Promo,
  type PromoInput,
} from "@/services/promo.service";

export const Route = createFileRoute("/_dashboard/promo/")({
  component: PromoPage,
});
function PromoPage() {
  const client = useQueryClient();
  const key = ["promo", getStoredTenant()?.id];
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Promo | null | undefined>();
  const [deleting, setDeleting] = useState<Promo>();
  const query = useQuery({
    queryKey: [...key, page],
    queryFn: ({ signal }) => getPromos(page, signal),
    retry: false,
  });
  const save = useMutation({
    mutationFn: ({ input, id }: { input: PromoInput; id?: string }) =>
      savePromo(input, id),
    onSuccess: async () => {
      setEditing(undefined);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: deletePromo,
    onSuccess: async () => {
      setDeleting(undefined);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <main className="flex flex-col gap-6 animate-in fade-in duration-300">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Promo</h1>
          <p className="text-sm text-muted-foreground">
            Diskon satu listing atau seluruh katalog Atlas Portal.
          </p>
        </div>
          <Button
            onClick={() => {
              save.reset();
              setEditing(null);
            }}
          >
            <Plus data-icon="inline-start" />
            Tambah promo
          </Button>
      </div>
      <div className="overflow-hidden rounded-xl border border-border/40 bg-card/60 shadow-sm backdrop-blur-md">
          {query.isPending ? (
            <div className="flex flex-col gap-4 p-8" role="status"><span className="sr-only">Memuat promo…</span><Skeleton className="h-10 w-full" /><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>
          ) : query.error ? (
            <p role="alert" className="p-6">
              Gagal memuat promo.{" "}
              <Button onClick={() => query.refetch()}>Coba lagi</Button>
            </p>
          ) : (
            <>
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Tipe / Nilai</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data?.data.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.code}</TableCell>
                      <TableCell>
                        <Badge variant={p.active ? "default" : "secondary"}>
                          {p.active ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {p.platform_product_id
                          ? `Listing #${p.platform_product_id}`
                          : "Semua listing portal"}
                      </TableCell>
                      <TableCell>
                        {p.discount_type} / {p.discount_value}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            onClick={() => {
                              save.reset();
                              setEditing(p);
                            }}
                          >
                            Edit {p.code}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              remove.reset();
                              setDeleting(p);
                            }}
                          >
                            Hapus {p.code}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {!query.data?.data.length ? <p className="p-6 text-sm text-muted-foreground">Belum ada promo.</p> : null}
              <div className="flex justify-end border-t p-4">
                <Pagination currentPage={page} totalPages={query.data?.meta.totalPages ?? 1} onPageChange={setPage} />
              </div>
            </>
          )}
          <Dialog
            open={editing !== undefined}
            onOpenChange={(v) => {
              if (!v) setEditing(undefined);
            }}
          >
            <DialogContent className="max-h-[85vh] overflow-auto">
              <DialogHeader>
                <DialogTitle>{editing ? "Edit" : "Tambah"} promo</DialogTitle>
                <DialogDescription>
                  Simpan kode, cakupan dan nilai promo. Harga akhir divalidasi
                  server.
                </DialogDescription>
              </DialogHeader>
              {save.error ? (
                <div role="alert">
                  <p>{save.error.message}</p>
                  {editing ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={async () => {
                        try {
                          setEditing(await getPromo(editing.id));
                          save.reset();
                        } catch {
                          /* Keep conflict visible if refresh failed. */
                        }
                      }}
                    >
                      Muat ulang promo
                    </Button>
                  ) : null}
                </div>
              ) : null}
              <PromoForm
                key={`${editing?.id ?? "new"}-${editing?.revision ?? 0}`}
                saved={editing ?? undefined}
                isPending={save.isPending}
                onSubmit={async (input) => {
                  try {
                    await save.mutateAsync({ input, id: editing?.id });
                  } catch {
                    /* Keep form. */
                  }
                }}
              />
            </DialogContent>
          </Dialog>
          <Dialog
            open={!!deleting}
            onOpenChange={(v) => {
              if (!v) setDeleting(undefined);
            }}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Hapus promo?</DialogTitle>
                <DialogDescription>
                  {deleting?.code}. Promo yang sudah digunakan sebaiknya
                  dinonaktifkan.
                </DialogDescription>
              </DialogHeader>
              {remove.error ? <p role="alert">{remove.error.message}</p> : null}
              <Button
                disabled={remove.isPending}
                onClick={() => deleting && remove.mutate(deleting.id)}
              >
                Konfirmasi hapus promo
              </Button>
            </DialogContent>
          </Dialog>
      </div>
    </main>
  );
}
