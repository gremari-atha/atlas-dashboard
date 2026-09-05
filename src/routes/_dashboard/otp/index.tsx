import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Plus, RefreshCw, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NoData } from "@/components/custom/no-data";
import { Pagination } from "@/components/custom/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useGlobalAlertDialog } from "@/context-providers/alert-dialog.provider";
import { useOtpRefresh } from "@/hooks/use-otp-refresh";
import { copyTextWithFallback } from "@/lib/otp-helpers";
import {
  deleteOtp,
  generateOtpCode,
  getOtps,
  type OtpItem,
  type OtpType,
} from "@/services/otp.service";
import { OtpBatchExportDialog } from "./-components/otp-batch-export-dialog";
import { OtpCard } from "./-components/otp-card";
import { OtpCreateDialog } from "./-components/otp-create-dialog";
import { OtpEditDialog } from "./-components/otp-edit-dialog";
import { OtpExportDialog } from "./-components/otp-export-dialog";
import { OtpImportDialog } from "./-components/otp-import-dialog";

const SearchSchema = z.object({
  page: z.coerce.number().int().positive().catch(1),
  search: z.string().optional(),
  otp_type: z.enum(["totp", "hotp", "steamtotp"]).optional(),
  order_by: z.string().optional(),
  order_direction: z.enum(["asc", "desc"]).optional(),
});
export const Route = createFileRoute("/_dashboard/otp/")({
  component: OtpPage,
  validateSearch: SearchSchema,
});

function OtpPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { showAlertDialog, hideAlertDialog } = useGlobalAlertDialog();
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importPayloads, setImportPayloads] = useState<string[]>([]);
  const [edit, setEdit] = useState<OtpItem | null>(null);
  const [singleExport, setSingleExport] = useState<OtpItem | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const query = useQuery({
    queryKey: ["otp", search],
    queryFn: ({ signal }) => getOtps({ ...search, signal }),
    staleTime: 0,
  });
  const refresh = () => void query.refetch();
  const { now } = useOtpRefresh(
    query.data?.data || [],
    query.data?.server_time,
    refresh,
  );
  const remove = useMutation({
    mutationFn: deleteOtp,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["otp"] });
      toast.success("OTP dihapus.");
    },
    onError: (error) => toast.error(error.message),
    onSettled: hideAlertDialog,
  });
  const copy = async (otp: OtpItem) => {
    let generated = false;
    try {
      const result = await generateOtpCode(otp.id);
      generated = true;
      await copyTextWithFallback(result.code);
      toast.success("Kode OTP disalin.");
    } catch (error) {
      toast.error(
        generated
          ? `Kode dibuat tetapi gagal disalin: ${(error as Error).message}`
          : (error as Error).message,
      );
    } finally {
      if (otp.otp_type === "hotp" && generated)
        void queryClient.invalidateQueries({ queryKey: ["otp"] });
    }
  };
  const setSearch = (patch: Record<string, unknown>) => {
    setSelected(new Set());
    return navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
    });
  };
  const pages =
    query.data?.meta.totalPages ?? query.data?.meta.total_pages ?? 1;
  const selectedItems = (query.data?.data || []).filter((item) =>
    selected.has(item.id),
  );
  useEffect(() => {
    const visibleIds = new Set((query.data?.data || []).map((item) => item.id));
    setSelected((current) => {
      const next = new Set([...current].filter((id) => visibleIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [query.data?.data]);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">2FA OTP Vault</h1>
          <p className="text-xs text-muted-foreground">
            OTP untuk akun yang perlu 2FA dengan Authentication App
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button
            variant="outline"
            onClick={() => {
              setImportPayloads([]);
              setImportOpen(true);
            }}
          >
            <Upload />
            Impor
          </Button>
          <Button
            variant="outline"
            disabled={!selected.size}
            onClick={() => setBatchOpen(true)}
          >
            <Download />
            Ekspor ({selected.size})
          </Button>
          <Button
            variant="outline"
            onClick={refresh}
            aria-label="Muat ulang daftar OTP"
          >
            <RefreshCw />
            Refresh
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus />
            Tambah OTP
          </Button>
        </div>
      </header>
      <div className="grid gap-3 rounded-xl border bg-card/40 p-4 sm:grid-cols-[1fr_auto]">
        <Input
          aria-label="Cari OTP"
          defaultValue={search.search}
          placeholder="Cari label atau issuer..."
          onKeyDown={(event) => {
            if (event.key === "Enter")
              setSearch({
                search: event.currentTarget.value || undefined,
                page: 1,
              });
          }}
        />
        <Select
          value={search.otp_type || "all"}
          onValueChange={(value) =>
            setSearch({
              otp_type: value === "all" ? undefined : (value as OtpType),
              page: 1,
            })
          }
        >
          <SelectTrigger aria-label="Filter tipe OTP">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua tipe</SelectItem>
            <SelectItem value="totp">TOTP</SelectItem>
            <SelectItem value="hotp">HOTP</SelectItem>
            <SelectItem value="steamtotp">Steam</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : query.data?.data.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {query.data.data.map((otp) => (
            <OtpCard
              key={otp.id}
              otp={otp}
              now={now}
              selected={selected.has(otp.id)}
              selectionDisabled={selected.size >= 10}
              onSelect={(checked) =>
                setSelected((current) => {
                  const next = new Set(current);
                  checked ? next.add(otp.id) : next.delete(otp.id);
                  return next;
                })
              }
              onCopy={() => void copy(otp)}
              onEdit={() => setEdit(otp)}
              onExport={() => setSingleExport(otp)}
              onDelete={() =>
                showAlertDialog({
                  title: "Hapus OTP?",
                  description: `OTP ${otp.label} akan dihapus permanen.`,
                  confirmText: "Hapus",
                  isConfirming: remove.isPending,
                  onConfirm: () => remove.mutate(otp.id),
                })
              }
            />
          ))}
        </div>
      ) : (
        <NoData>OTP tidak ditemukan</NoData>
      )}
      {pages > 1 && (
        <div className="flex justify-center">
          <Pagination
            currentPage={query.data?.meta.page || 1}
            totalPages={pages}
            onPageChange={(page) => {
              setSelected(new Set());
              setSearch({ page });
            }}
          />
        </div>
      )}
      <OtpCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onImport={(payloads) => {
          setImportPayloads(payloads);
          setImportOpen(true);
        }}
      />
      <OtpImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        initialPayloads={importPayloads}
      />
      {edit && (
        <OtpEditDialog
          key={edit.id}
          otp={edit}
          open
          onOpenChange={(open) => {
            if (!open) setEdit(null);
          }}
        />
      )}
      {singleExport && (
        <OtpExportDialog
          otp={singleExport}
          open
          onOpenChange={(open) => {
            if (!open) setSingleExport(null);
          }}
        />
      )}
      <OtpBatchExportDialog
        items={selectedItems}
        open={batchOpen}
        onOpenChange={setBatchOpen}
      />
    </div>
  );
}
