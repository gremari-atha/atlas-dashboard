import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  EllipsisVertical,
  Plus,
  RefreshCw,
  SquarePen,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useDebouncedCallback } from "use-debounce";
import { NoData } from "@/components/custom/no-data";
import { Pagination } from "@/components/custom/pagination";
import { PasswordText } from "@/components/custom/password-text";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGlobalAlertDialog } from "@/context-providers/alert-dialog.provider";
import { useAuth } from "@/context-providers/auth.provider";
import { useWebSocket } from "@/hooks/use-websocket";
import type { HealthCheckResult } from "@/lib/email-connection";
import {
  EMAIL_CONNECTION_CONTEXT,
  getEmailConnectionEventName,
  getEmailConnectionEventStatus,
} from "@/lib/email-connection";
import type { Email, EmailFilter } from "@/services/email.service";
import {
  deleteEmail,
  disconnectEmail,
  GetEmailsParamsSchema,
  getAllEmail,
  healthCheckEmail,
} from "@/services/email.service";
import type { OrderByDirection } from "@/types/order-by.type";

function formatConnectionDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("id-ID", {
        dateStyle: "short",
        timeStyle: "short",
      });
}

function showHealthCheckResult(email: string, result: HealthCheckResult) {
  switch (result) {
    case "HEALTHY":
      toast.success(`Koneksi email ${email} sehat.`);
      break;
    case "REPAIRED":
      toast.success(`Koneksi email ${email} berhasil diperbaiki.`);
      break;
    case "DEGRADED":
      toast.warning(
        `Koneksi email ${email} masih bermasalah. Periksa detail koneksi.`,
      );
      break;
    case "REAUTH_REQUIRED":
      toast.error(
        `Koneksi email ${email} memerlukan otorisasi ulang. Hubungkan kembali akun.`,
      );
      break;
  }
}

function isHealthCheckResult(
  value: string | undefined,
): value is HealthCheckResult {
  return (
    value === "HEALTHY" ||
    value === "REPAIRED" ||
    value === "DEGRADED" ||
    value === "REAUTH_REQUIRED"
  );
}

export const Route = createFileRoute("/_dashboard/email/")({
  component: RouteComponent,
  validateSearch: GetEmailsParamsSchema,
});

function RouteComponent() {
  const searchParam = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { showAlertDialog, hideAlertDialog } = useGlobalAlertDialog();
  const { tenant } = useAuth();

  const [filter, setFilter] = useState<EmailFilter>({
    email: searchParam.email ?? "",
  });
  const [searchValue, setSearchValue] = useState(searchParam.email ?? "");
  const requestedSort =
    searchParam.order_by && searchParam.order_direction
      ? `${searchParam.order_by}:${searchParam.order_direction}`
      : "created_at:desc";
  const sort = new Set([
    "created_at:desc",
    "created_at:asc",
    "email:asc",
    "email:desc",
  ]).has(requestedSort)
    ? requestedSort
    : "created_at:desc";
  const [pendingDisconnectIds, setPendingDisconnectIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingHealthCheckIds, setPendingHealthCheckIds] = useState<
    Set<string>
  >(() => new Set());
  const healthCheckBaselines = useRef(
    new Map<string, { checkedAt?: string | null; status?: string }>(),
  );

  const { subscribe } = useWebSocket();

  useEffect(() => {
    setSearchValue(searchParam.email ?? "");
    setFilter({ email: searchParam.email ?? "" });
  }, [searchParam.email]);

  // Reset transient row actions whenever the URL-controlled list changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: URL values intentionally trigger this reset.
  useEffect(() => {
    setPendingDisconnectIds(new Set());
    setPendingHealthCheckIds(new Set());
    healthCheckBaselines.current.clear();
  }, [
    searchParam.page,
    searchParam.email,
    searchParam.order_by,
    searchParam.order_direction,
  ]);

  const {
    data: emails,
    isLoading: isFetchEmailLoading,
    refetch: refetchEmails,
  } = useQuery({
    queryKey: ["email", searchParam],
    queryFn: ({ signal }) => getAllEmail({ ...searchParam, signal }),
  });

  useEffect(() => {
    if (!tenant?.id || !emails?.items) return;

    const unsubscribes = emails.items.flatMap((email) => {
      if (!email.email_account_id) return [];

      const statusUnsubscribe = subscribe(
        getEmailConnectionEventName(
          tenant.id,
          email.email,
          EMAIL_CONNECTION_CONTEXT.statusChanged,
        ),
        (data) => {
          const status = getEmailConnectionEventStatus(data);
          void queryClient.invalidateQueries({ queryKey: ["email"] });

          if (status === "REAUTH_REQUIRED") {
            toast.error(
              `Koneksi email ${email.email} terputus! Perlu otorisasi ulang.`,
              { duration: 10000 },
            );
          } else if (status === "CONNECTION_SUSPENDED") {
            toast.error(
              `Koneksi IMAP email ${email.email} ditangguhkan karena gagal login berulang kali.`,
              { duration: 10000 },
            );
          }
        },
      );

      const disconnectedUnsubscribe = subscribe(
        getEmailConnectionEventName(
          tenant.id,
          email.email,
          EMAIL_CONNECTION_CONTEXT.disconnected,
        ),
        () => {
          setPendingDisconnectIds((current) => {
            const next = new Set(current);
            next.delete(email.email_account_id || "");
            return next;
          });
          toast.success(`Koneksi email ${email.email} berhasil diputuskan.`);
          void queryClient.invalidateQueries({ queryKey: ["email"] });
        },
      );

      const healthCheckUnsubscribe = subscribe(
        getEmailConnectionEventName(
          tenant.id,
          email.email,
          EMAIL_CONNECTION_CONTEXT.healthCheckCompleted,
        ),
        (data) => {
          const result = getEmailConnectionEventStatus(data);
          const accountId = email.email_account_id || "";
          healthCheckBaselines.current.delete(accountId);
          setPendingHealthCheckIds((current) => {
            const next = new Set(current);
            next.delete(accountId);
            return next;
          });
          if (isHealthCheckResult(result)) {
            showHealthCheckResult(email.email, result);
          } else {
            toast.info(`Pemeriksaan koneksi ${email.email} selesai.`);
          }
          void queryClient.invalidateQueries({ queryKey: ["email"] });
        },
      );

      return [
        statusUnsubscribe,
        disconnectedUnsubscribe,
        healthCheckUnsubscribe,
      ];
    });

    return () => {
      unsubscribes.forEach((unsub) => {
        unsub();
      });
    };
  }, [emails, subscribe, queryClient, tenant?.id]);

  useEffect(() => {
    if (!emails?.items) return;

    const completedDisconnects = emails.items.filter(
      (email) =>
        !!email.email_account_id &&
        pendingDisconnectIds.has(email.email_account_id) &&
        (email.status === "DISCONNECTED" || !email.provider),
    );
    completedDisconnects.forEach((email) => {
      toast.success(`Koneksi email ${email.email} berhasil diputuskan.`);
    });

    const disconnectedIds = emails.items
      .filter(
        (email) =>
          email.email_account_id &&
          (email.status === "DISCONNECTED" || !email.provider),
      )
      .map((email) => email.email_account_id || "");
    if (disconnectedIds.length > 0) {
      setPendingDisconnectIds((current) => {
        if (!disconnectedIds.some((id) => current.has(id))) return current;
        const next = new Set(current);
        disconnectedIds.forEach((id) => {
          next.delete(id);
        });
        return next;
      });
    }

    const completedHealthChecks = emails.items.filter((email) => {
      const accountId = email.email_account_id;
      if (!accountId || !pendingHealthCheckIds.has(accountId)) return false;
      const baseline = healthCheckBaselines.current.get(accountId);
      return (
        !!email.last_health_check_at &&
        email.last_health_check_at !== baseline?.checkedAt
      );
    });

    if (completedHealthChecks.length > 0) {
      for (const email of completedHealthChecks) {
        const accountId = email.email_account_id || "";
        const baseline = healthCheckBaselines.current.get(accountId);
        const result: HealthCheckResult =
          email.status === "REAUTH_REQUIRED"
            ? "REAUTH_REQUIRED"
            : email.status === "ERROR"
              ? "DEGRADED"
              : baseline?.status === "ERROR" && email.status === "ACTIVE"
                ? "REPAIRED"
                : "HEALTHY";
        healthCheckBaselines.current.delete(accountId);
        showHealthCheckResult(email.email, result);
      }
      setPendingHealthCheckIds((current) => {
        const next = new Set(current);
        completedHealthChecks.forEach((email) => {
          next.delete(email.email_account_id || "");
        });
        return next;
      });
    }
  }, [emails, pendingDisconnectIds, pendingHealthCheckIds]);

  useEffect(() => {
    const shouldPoll =
      pendingDisconnectIds.size > 0 ||
      pendingHealthCheckIds.size > 0 ||
      emails?.items.some((email) => email.status === "DISCONNECTING");
    if (!shouldPoll) return;

    const interval = window.setInterval(() => {
      void refetchEmails();
    }, 3000);
    return () => window.clearInterval(interval);
  }, [emails, pendingDisconnectIds, pendingHealthCheckIds, refetchEmails]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEmail(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email"] });
      toast.success("Email berhasil dihapus.");
    },
    onError: (error) => {
      toast.error(`Gagal menghapus email: ${error.message}`);
    },
    onSettled: () => {
      hideAlertDialog();
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: (email: Email) => disconnectEmail(email.email_account_id || ""),
    onMutate: (email) => {
      if (!email.email_account_id) return;
      setPendingDisconnectIds((current) =>
        new Set(current).add(email.email_account_id || ""),
      );
    },
    onSuccess: (result, email) => {
      void queryClient.invalidateQueries({ queryKey: ["email"] });
      if (result.pending) {
        toast.info(`Pemutusan koneksi ${email.email} sedang diproses.`);
      } else {
        setPendingDisconnectIds((current) => {
          const next = new Set(current);
          next.delete(email.email_account_id || "");
          return next;
        });
        toast.success("Koneksi email berhasil diputuskan.");
      }
    },
    onError: (error, email) => {
      setPendingDisconnectIds((current) => {
        const next = new Set(current);
        next.delete(email.email_account_id || "");
        return next;
      });
      toast.error(`Gagal memutuskan koneksi: ${error.message}`);
    },
    onSettled: () => {
      hideAlertDialog();
    },
  });

  const healthCheckMutation = useMutation({
    mutationFn: (email: Email) =>
      healthCheckEmail(email.email_account_id || ""),
    onMutate: (email) => {
      if (!email.email_account_id) return;
      healthCheckBaselines.current.set(email.email_account_id, {
        checkedAt: email.last_health_check_at,
        status: email.status,
      });
      setPendingHealthCheckIds((current) =>
        new Set(current).add(email.email_account_id || ""),
      );
    },
    onSuccess: (result, email) => {
      void queryClient.invalidateQueries({ queryKey: ["email"] });
      if (result.pending) {
        toast.info(`Pemeriksaan koneksi ${email.email} sedang diproses.`);
        return;
      }

      healthCheckBaselines.current.delete(email.email_account_id || "");
      setPendingHealthCheckIds((current) => {
        const next = new Set(current);
        next.delete(email.email_account_id || "");
        return next;
      });
      if (isHealthCheckResult(result.status)) {
        showHealthCheckResult(email.email, result.status);
      } else {
        toast.success(`Pemeriksaan koneksi ${email.email} selesai.`);
      }
    },
    onError: (error, email) => {
      healthCheckBaselines.current.delete(email.email_account_id || "");
      setPendingHealthCheckIds((current) => {
        const next = new Set(current);
        next.delete(email.email_account_id || "");
        return next;
      });
      toast.error(`Gagal memeriksa koneksi: ${error.message}`);
    },
  });

  const handleDeleteEmail = (email: Email) => {
    showAlertDialog({
      title: "Yakin ingin menghapus Email?",
      description: (
        <span>
          Aksi ini tidak dapat dibatalkan. Ini akan menghapus email{" "}
          <span className="font-bold text-foreground">{email.email}</span>{" "}
          secara permanen.
        </span>
      ),
      confirmText: "Hapus",
      isConfirming: deleteMutation.isPending,
      onConfirm: () => deleteMutation.mutate(email.id),
    });
  };

  const handleDisconnectEmail = (email: Email) => {
    if (
      email.status === "REAUTH_REQUIRED" ||
      email.status === "CONNECTION_SUSPENDED"
    ) {
      // Step 1: Informational Dialog about already revoked/invalid token
      showAlertDialog({
        title: "Putuskan Koneksi Terputus?",
        description: (
          <div className="space-y-2 text-xs">
            <p>
              Koneksi dengan provider email{" "}
              <span className="font-bold text-foreground">{email.email}</span>{" "}
              saat ini terputus (perlu otorisasi ulang).
            </p>
            <p>
              Agar koneksi dapat diputus dengan bersih secara otomatis dari
              provider, kami menyarankan Anda untuk menghubungkan ulang
              ("Hubungkan Lagi") terlebih dahulu, kemudian memutuskan koneksi.
            </p>
            <p className="text-muted-foreground italic">
              Namun, jika Anda sudah mencabut izin aplikasi secara manual di
              setelan akun Google/Microsoft Anda, Anda dapat memilih "Sudah
              Cabut Manual" di bawah ini.
            </p>
          </div>
        ),
        confirmText: "Sudah Cabut Manual",
        cancelText: "Batal",
        onConfirm: () => {
          // Hide Step 1 dialog first
          hideAlertDialog();
          // Step 2: Show confirmation dialog with a delay so React transitions it cleanly
          setTimeout(() => {
            showAlertDialog({
              title: "Yakin Putuskan Paksa?",
              description: (
                <div className="space-y-2 text-xs">
                  <p>
                    Pastikan Anda benar-benar telah mencabut izin akses aplikasi
                    atlas di setelan akun Google (Security &gt; Third-party
                    apps) atau Microsoft (App permissions).
                  </p>
                  <p className="font-semibold text-rose-500">
                    Menghapus koneksi ini akan membuang kredensial yang
                    tersimpan di sistem atlas secara permanen.
                  </p>
                </div>
              ),
              confirmText: "Yakin, Hapus Koneksi",
              cancelText: "Batal",
              isConfirming: disconnectMutation.isPending,
              onConfirm: () => disconnectMutation.mutate(email),
            });
          }, 150);
        },
      });
    } else {
      // Normal Disconnect Dialog for ACTIVE/other connections
      showAlertDialog({
        title: "Putuskan Koneksi Email?",
        description: (
          <span>
            Apakah Anda yakin ingin memutuskan koneksi email{" "}
            <span className="font-bold text-foreground">{email.email}</span>{" "}
            dari aggregator?
          </span>
        ),
        confirmText: "Putuskan",
        isConfirming: disconnectMutation.isPending,
        onConfirm: () => disconnectMutation.mutate(email),
      });
    }
  };

  const handleHealthCheck = (email: Email) => {
    if (!email.email_account_id) return;
    healthCheckMutation.mutate(email);
  };

  const handleSearchEmail = useDebouncedCallback((value: string) => {
    setFilter({ ...filter, email: value });
    const email = value || undefined;
    navigate({
      search: (prev) => ({ ...prev, email, page: 1 }),
      replace: true,
    });
  }, 500);

  const handleSortChange = (value: string) => {
    const [orderBy, orderDirection] = value.split(":");
    navigate({
      search: (prev) => ({
        ...prev,
        order_by: orderBy,
        order_direction: orderDirection as OrderByDirection | undefined,
        page: 1,
      }),
      replace: true,
    });
  };

  const handlePaginationChange = (page: number) => {
    navigate({
      search: (prev) => ({
        ...prev,
        page,
      }),
      replace: true,
    });
  };

  const getRowNumber = (index: number) => {
    const page = searchParam.page || 1;
    const limit = 10;
    return (page - 1) * limit + index + 1;
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Email
          </h1>
          <p className="text-xs text-muted-foreground">
            Kelola daftar email dan password yang digunakan di sistem.
          </p>
        </div>
        <Button asChild size="sm" className="w-full sm:w-auto shadow-sm">
          <Link to="/email/create">
            <Plus className="size-4 mr-1.5" />
            Buat Email
          </Link>
        </Button>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row gap-4 items-center bg-card/40 border border-border/40 p-4 rounded-xl backdrop-blur-md">
        <Input
          type="text"
          value={searchValue}
          placeholder="Cari Email..."
          onChange={(e) => {
            setSearchValue(e.target.value);
            handleSearchEmail(e.target.value);
          }}
          className="flex-1 h-9 text-xs"
        />
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            Urutkan:
          </span>
          <Select value={sort} onValueChange={handleSortChange}>
            <SelectTrigger className="w-full sm:w-[150px] h-9 text-xs font-medium">
              <SelectValue placeholder="Urutan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="created_at:desc" className="text-xs">
                Terbaru
              </SelectItem>
              <SelectItem value="created_at:asc" className="text-xs">
                Terlama
              </SelectItem>
              <SelectItem value="email:asc" className="text-xs">
                Email A-Z
              </SelectItem>
              <SelectItem value="email:desc" className="text-xs">
                Email Z-A
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table Container */}
      <Card className="border-border/40 shadow-sm overflow-hidden bg-card/60 backdrop-blur-md">
        <CardHeader className="pb-3 border-b border-border/30">
          <CardTitle className="text-sm font-semibold">Daftar Email</CardTitle>
          <CardDescription className="text-xs">
            Menampilkan total {emails?.paginationData.totalItems ?? 0} email
            terdaftar.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isFetchEmailLoading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : emails?.items?.length ? (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="w-[60px] text-center font-bold text-xs">
                    No
                  </TableHead>
                  <TableHead className="font-bold text-xs">
                    Alamat Email
                  </TableHead>
                  <TableHead className="w-[240px] font-bold text-xs">
                    Koneksi
                  </TableHead>
                  <TableHead className="w-[200px] font-bold text-xs">
                    Password
                  </TableHead>
                  <TableHead className="w-[330px] text-center font-bold text-xs">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {emails.items.map((email, idx) => {
                  const accountId = email.email_account_id || "";
                  const disconnectRequestPending =
                    pendingDisconnectIds.has(accountId);
                  const isDisconnecting =
                    email.status === "DISCONNECTING" ||
                    disconnectRequestPending;
                  const isCheckingHealth = pendingHealthCheckIds.has(accountId);
                  const canCheckHealth =
                    (email.provider === "gmail" ||
                      email.provider === "outlook") &&
                    (email.status === "ACTIVE" || email.status === "ERROR");
                  const canReconnect =
                    !!email.provider &&
                    (email.status === "ERROR" ||
                      email.status === "REAUTH_REQUIRED" ||
                      email.status === "CONNECTION_SUSPENDED");
                  const canDisconnect =
                    canCheckHealth ||
                    email.status === "REAUTH_REQUIRED" ||
                    email.status === "CONNECTION_SUSPENDED";
                  const needsConnection =
                    !email.provider ||
                    !email.status ||
                    email.status === "DISCONNECTED";
                  const showsConnection =
                    isDisconnecting ||
                    (!!email.provider &&
                      !!email.status &&
                      email.status !== "DISCONNECTED");
                  const statusLabel = isDisconnecting
                    ? "Memutuskan..."
                    : email.status === "ERROR"
                      ? "Bermasalah"
                      : email.status === "REAUTH_REQUIRED"
                        ? "Otorisasi Ulang"
                        : email.status === "CONNECTION_SUSPENDED"
                          ? "Ditangguhkan"
                          : email.status;

                  return (
                    <TableRow
                      key={email.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <TableCell className="text-center font-medium text-xs py-3">
                        {getRowNumber(idx)}
                      </TableCell>
                      <TableCell className="font-semibold text-xs py-3 text-foreground/80">
                        {email.email}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="space-y-1.5">
                          {showsConnection ? (
                            <div className="flex items-center gap-1.5 font-medium text-xs">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  email.status === "ACTIVE"
                                    ? "bg-emerald-500 animate-pulse"
                                    : isDisconnecting
                                      ? "bg-blue-500 animate-pulse"
                                      : email.status === "REAUTH_REQUIRED" ||
                                          email.status ===
                                            "CONNECTION_SUSPENDED"
                                        ? "bg-amber-500 animate-pulse"
                                        : "bg-rose-500"
                                }`}
                              />
                              <span className="capitalize">
                                {email.provider || "Email"}
                              </span>
                              {(isDisconnecting ||
                                email.status !== "ACTIVE") && (
                                <span className="text-[10px] font-semibold text-rose-500">
                                  ({statusLabel})
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground/60 italic">
                              Tidak Terkoneksi
                            </span>
                          )}
                          {(email.last_health_check_at ||
                            email.last_webhook_at ||
                            email.last_sync_at) && (
                            <div className="space-y-0.5 text-[9px] leading-tight text-muted-foreground">
                              {email.last_health_check_at && (
                                <p>
                                  Periksa:{" "}
                                  {formatConnectionDate(
                                    email.last_health_check_at,
                                  )}
                                </p>
                              )}
                              {email.last_webhook_at && (
                                <p>
                                  Webhook:{" "}
                                  {formatConnectionDate(email.last_webhook_at)}
                                </p>
                              )}
                              {email.last_sync_at && (
                                <p>
                                  Sinkron:{" "}
                                  {formatConnectionDate(email.last_sync_at)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {email.password ? (
                          <PasswordText className="text-muted-foreground hover:text-foreground">
                            {email.password}
                          </PasswordText>
                        ) : (
                          <span className="text-xs text-muted-foreground/60 italic">
                            Tidak ada password
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center py-3">
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {email.status === "DISCONNECTING" &&
                          !disconnectRequestPending ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!accountId}
                              onClick={() => disconnectMutation.mutate(email)}
                              className="h-7 text-[10px] font-semibold px-2.5 cursor-pointer"
                            >
                              Coba Putuskan Lagi
                            </Button>
                          ) : isDisconnecting ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled
                              className="h-7 text-[10px] font-semibold px-2.5"
                            >
                              <RefreshCw className="mr-1 size-3 animate-spin" />
                              Memutuskan...
                            </Button>
                          ) : (
                            <>
                              {canCheckHealth && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isCheckingHealth || !accountId}
                                  onClick={() => handleHealthCheck(email)}
                                  className="h-7 text-[10px] font-semibold px-2.5 cursor-pointer"
                                >
                                  {isCheckingHealth && (
                                    <RefreshCw className="mr-1 size-3 animate-spin" />
                                  )}
                                  {email.status === "ERROR"
                                    ? "Periksa dan Perbaiki"
                                    : "Periksa Koneksi"}
                                </Button>
                              )}
                              {canReconnect && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  asChild
                                  className="h-7 text-[10px] font-semibold px-2.5 cursor-pointer"
                                >
                                  <Link
                                    to="/email/connect/$id"
                                    params={{ id: email.id }}
                                  >
                                    Hubungkan Lagi
                                  </Link>
                                </Button>
                              )}
                              {canDisconnect && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={!accountId}
                                  onClick={() => handleDisconnectEmail(email)}
                                  className="h-7 text-[10px] font-semibold border-rose-500/20 hover:border-rose-500 hover:bg-rose-500/5 text-rose-500 transition-colors px-2.5 cursor-pointer"
                                >
                                  {email.status === "REAUTH_REQUIRED" ||
                                  email.status === "CONNECTION_SUSPENDED"
                                    ? "Putuskan Paksa"
                                    : "Putuskan"}
                                </Button>
                              )}
                              {needsConnection && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  asChild
                                  className="h-7 text-[10px] font-semibold px-2.5 cursor-pointer"
                                >
                                  <Link
                                    to="/email/connect/$id"
                                    params={{ id: email.id }}
                                  >
                                    Hubungkan
                                  </Link>
                                </Button>
                              )}
                            </>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={isDisconnecting}
                                className="cursor-pointer"
                              >
                                <EllipsisVertical className="size-4 text-muted-foreground hover:text-foreground" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="text-xs"
                            >
                              <DropdownMenuItem
                                onSelect={() =>
                                  navigate({
                                    to: "/email/$id",
                                    params: { id: email.id },
                                  })
                                }
                                className="gap-2 text-xs"
                              >
                                <SquarePen className="size-3.5" />
                                Ubah
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => handleDeleteEmail(email)}
                                className="gap-2 text-destructive focus:bg-destructive/5 focus:text-destructive text-xs"
                              >
                                <Trash2 className="size-3.5" />
                                Hapus
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="p-6">
              <NoData>Email tidak ditemukan</NoData>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {!!emails && emails.paginationData.totalPage > 1 && (
        <div className="flex items-center justify-center py-2">
          <Pagination
            currentPage={emails.paginationData.currentPage}
            totalPages={emails.paginationData.totalPage}
            onPageChange={handlePaginationChange}
          />
        </div>
      )}
    </div>
  );
}
