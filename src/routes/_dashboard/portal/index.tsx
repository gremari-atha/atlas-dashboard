import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { PortalConfigForm } from "@/components/forms/portal-config.form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getStoredTenant } from "@/lib/api-client";
import { getPortal, savePortal } from "@/services/portal.service";

export const Route = createFileRoute("/_dashboard/portal/")({
  component: PortalPage,
});
export function PortalPage() {
  const client = useQueryClient();
  const key = ["portal", getStoredTenant()?.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getPortal(signal),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const mutation = useMutation({
    mutationFn: savePortal,
    onSuccess: async (data) => {
      client.setQueryData(key, data);
      await client.invalidateQueries({ queryKey: ["platform-product"] });
      toast.success("Portal berhasil disimpan");
    },
  });
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4">
      <Card>
        <CardHeader>
          <CardTitle>Portal</CardTitle>
          <CardDescription>
            Etalase publik tenant dan penerimaan pembayaran Notipay.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {query.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : query.error ? (
            <p role="alert">
              Gagal memuat portal.{" "}
              <Button onClick={() => query.refetch()}>Coba lagi</Button>
            </p>
          ) : query.data ? (
            <>
              {mutation.error ? (
                <div role="alert" className="mb-4 flex flex-col gap-2">
                  <p>{mutation.error.message}</p>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      await query.refetch();
                      mutation.reset();
                    }}
                  >
                    Muat ulang konfigurasi
                  </Button>
                </div>
              ) : null}
              <PortalConfigForm
                key={query.data.revision}
                saved={query.data}
                isPending={mutation.isPending}
                onSubmit={async (value) => {
                  try {
                    await mutation.mutateAsync(value);
                  } catch {
                    /* Keep entered values for explicit recovery. */
                  }
                }}
              />
            </>
          ) : null}
        </CardContent>
        <CardFooter className="flex flex-col items-start gap-2">
          {query.data?.url ? (
            <a href={query.data.url} target="_blank" rel="noreferrer">
              Buka portal: {query.data.url}
            </a>
          ) : null}
          {query.data?.webhook_url ? (
            <p className="break-all text-xs">
              URL webhook Notipay: {query.data.webhook_url}. Daftarkan secara
              manual pada akun Notipay; secret tidak ditampilkan kembali.
            </p>
          ) : null}
        </CardFooter>
      </Card>
    </main>
  );
}
