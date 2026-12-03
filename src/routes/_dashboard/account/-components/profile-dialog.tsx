import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ClockFading,
  Copy,
  EllipsisVertical,
  Plus,
  SquarePen,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { AccountUserFormInitialData } from "@/components/forms/account-user.form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getStoredTenant } from "@/lib/api-client";
import { profileSlots } from "./profile-slots";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useGlobalAlertDialog } from "@/context-providers/alert-dialog.provider";
import { handleCopyTemplate } from "@/lib/copy-template";
import { formatDateIdStandard } from "@/lib/time-converter";
import type {
  Account,
  AccountProfile,
  AccountProfileUser,
} from "@/services/account.service";
import {
  deleteAccountProfile,
  getAccountById,
  updateAccountUser,
} from "@/services/account.service";
import { PagesAccountIndexDialogEditProfile } from "./edit-account-profile-dialog";
import { PagesAccountIndexDialogUserCreate } from "./user-create-dialog";
import { PagesAccountIndexDialogUserUpdate } from "./user-update-dialog";

export function PagesAccountIndexDialogProfile({
  open,
  selectedAccount,
  onOpenChange,
}: {
  open?: boolean;
  selectedAccount?: Account;
  onOpenChange: (value: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { showAlertDialog, hideAlertDialog } = useGlobalAlertDialog();

  const [selectedAccountProfile, setSelectedAccountProfile] =
    useState<AccountProfile>();
  const [selectedAccountUser, setSelectedAccountUser] = useState<
    AccountProfileUser | undefined
  >(undefined);
  const [createUserFormData, setCreateUserFormData] = useState<
    AccountUserFormInitialData | undefined
  >(undefined);

  const [dialogAccountProfileOpen, setDialogAccountProfileOpen] =
    useState<boolean>(false);
  const [dialogAccountUserUpdateOpen, setDialogAccountUserUpdateOpen] =
    useState<boolean>(false);
  const [dialogCreateUserOpen, setDialogCreateUserOpen] =
    useState<boolean>(false);

  const {
    data: fullAccount,
    isLoading: isFetchingFullAccount,
    error: fetchError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["account", getStoredTenant()?.id, "detail", selectedAccount?.id],
    queryFn: ({ signal }) => getAccountById(selectedAccount?.id ?? "", signal),
    enabled: !!open && !!selectedAccount,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchInterval: open ? 5000 : false,
    retry: false,
  });

  const account = fullAccount;

  const handleOpenAccountProfileDialog = (accountProfile?: AccountProfile) => {
    if (accountProfile) {
      setSelectedAccountProfile(accountProfile);
    } else {
      setSelectedAccountProfile(undefined);
    }
    setDialogAccountProfileOpen(true);
  };

  const handleOpenCreateUserDialog = (profileId: string) => {
    if (!selectedAccount) return;
    if (
      !account?.profile?.find((p) => p.id === profileId)?.normal_add_allowed ||
      isFetching ||
      fetchError
    )
      return;
    setCreateUserFormData({
      product_variant_id: selectedAccount.product_variant_id,
      product_variant: selectedAccount.product_variant,
      account_profile_id: profileId,
    });
    setDialogCreateUserOpen(true);
  };

  const handleOpenAccountUserUpdateDialog = (
    accountUser: AccountProfileUser,
  ) => {
    setSelectedAccountUser(accountUser);
    setDialogAccountUserUpdateOpen(true);
  };

  const expireAccountUserMutation = useMutation({
    mutationFn: (userId: string) =>
      updateAccountUser(userId, { status: "expired" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account"] });
      toast.success("User Akun berhasil dihapus.");
    },
    onError: (error) => {
      toast.error(`Gagal hapus user akun: ${error.message}`);
    },
    onSettled: () => {
      hideAlertDialog();
    },
  });

  const handleExpireAccountUser = (user: AccountProfileUser) => {
    showAlertDialog({
      title: "Yakin ingin menghapus User Akun?",
      description: (
        <>
          Aksi tidak dapat dibatalkan. Ini akan menghapus user akun
          <span className="font-bold">
            {" "}
            {user.name} pada akun {selectedAccount?.email.email} (
            {selectedAccount?.product_variant.product?.name}{" "}
            {selectedAccount?.product_variant.name}){" "}
          </span>
          .{" "}
          <span className="italic font-bold">
            Menghapus/ Expire user akun tidak akan menghapus data di transaksi.
          </span>
        </>
      ),
      confirmText: "Hapus",
      isConfirming: expireAccountUserMutation.isPending,
      onConfirm: () => expireAccountUserMutation.mutate(user.id),
    });
  };

  const accountProfileDeleteMutation = useMutation({
    mutationFn: (id: string) => deleteAccountProfile(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account"] });
      toast.success("Profil akun berhasil dihapus.");
    },
    onError: (error) => {
      toast.error(`Gagal menghapus profil akun: ${error.message}`);
      queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onSettled: () => {
      hideAlertDialog();
    },
  });

  const handleDeleteAccountProfile = (accountProfile: AccountProfile) => {
    showAlertDialog({
      title: "Yakin ingin menghapus Profil Akun?",
      description: (
        <>
          Aksi tidak dapat dibatalkan. Ini akan menghapus profil akun
          <span className="font-bold"> {accountProfile.name}</span> secara
          permanen.
        </>
      ),
      confirmText: "Hapus",
      isConfirming: accountProfileDeleteMutation.isPending,
      onConfirm: () => accountProfileDeleteMutation.mutate(accountProfile.id),
    });
  };

  const renderContent = () => {
    if (isFetchingFullAccount) {
      return (
        <div className="space-y-4 pt-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      );
    }
    if (fetchError)
      return (
        <p role="alert">
          Gagal memuat profil terbaru. Penambahan user dinonaktifkan.{" "}
          <Button onClick={() => refetch()}>Coba lagi</Button>
        </p>
      );

    if (!account?.profile) {
      return (
        <div className="flex items-center justify-center p-8">
          <p>Data profil tidak tersedia</p>
        </div>
      );
    }

    return (
      <ScrollArea
        type="auto"
        className="max-h-[calc(100vh-200px)] **:data-[slot=scroll-area-scrollbar]:-right-4!"
      >
        {account.profile.map((profile) => (
          <div
            key={`profile-${profile.id}`}
            className="pt-4 border-t border-neutral-600 space-y-4"
          >
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">{profile.name}</p>
                {profile.allow_generate ? (
                  <p className="text-xs flex items-center">
                    <Check className="size-4 text-green-500" /> Allow Generate
                  </p>
                ) : (
                  <p className="text-xs flex items-center">
                    <X className="size-4 text-red-500" /> Disallow Generate
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    handleCopyTemplate(profile, account);
                  }}
                  className="cursor-pointer"
                >
                  <Copy className="size-4" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="cursor-pointer"
                    >
                      <EllipsisVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center">
                    <DropdownMenuItem
                      onSelect={() => {
                        handleOpenAccountProfileDialog(profile);
                      }}
                    >
                      <span>
                        <SquarePen />
                      </span>{" "}
                      Update
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        handleDeleteAccountProfile(profile);
                      }}
                    >
                      <span>
                        <Trash2 />
                      </span>{" "}
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs">
              User aktif:{" "}
              {profile.active_user_count ?? profile.user?.length ?? 0} ·
              Reserved: {profile.reserved_count ?? 0} · Slot fisik bebas:{" "}
              {profile.physical_free_count ?? "…"}
            </p>
            {(profile.user?.length ?? 0) + (profile.reserved_count ?? 0) >
            profile.max_user ? (
              <p role="alert">
                Pemakaian melebihi kapasitas. Semua user tetap ditampilkan;
                tambah user tidak tersedia.
              </p>
            ) : null}
            {!profile.normal_add_allowed ? (
              <p className="text-xs text-muted-foreground">
                Tambah user tidak tersedia:{" "}
                {profile.block_reason ?? "menunggu data kelayakan terbaru"}
              </p>
            ) : null}
            {profileSlots(profile).map((slot, i) => (
              <div
                key={`user-${profile.id}-${i}`}
                className="flex justify-between items-center bg-secondary px-4 py-2"
              >
                {(() => {
                  if (slot.kind === "reserved")
                    return (
                      <>
                        <Badge variant="secondary">Reserved</Badge>
                        <p className="text-xs">
                          {slot.reference ?? "Pembelian portal sedang berjalan"}
                        </p>
                      </>
                    );
                  const user = slot.kind === "user" ? slot.user : undefined;
                  if (user?.id) {
                    return (
                      <>
                        <div>
                          <p className="font-medium">{user.name}</p>
                          <p className="text-xs">
                            Berakhir: {formatDateIdStandard(user.expired_at)}
                          </p>
                        </div>
                        <div className="flex gap-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              handleOpenAccountUserUpdateDialog(user);
                            }}
                            className="cursor-pointer text-xs"
                          >
                            <SquarePen className="size-4" /> Edit User
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              handleExpireAccountUser(user);
                            }}
                            className="cursor-pointer text-xs"
                          >
                            <ClockFading className="size-4" /> Expire User
                          </Button>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <p className="text-sm italic">No User</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={
                          !profile.normal_add_allowed ||
                          isFetching ||
                          !!fetchError
                        }
                        onClick={() => {
                          handleOpenCreateUserDialog(profile.id);
                        }}
                        className="cursor-pointer text-xs"
                      >
                        <UserPlus className="size-4" /> Tambah User
                      </Button>
                    </>
                  );
                })()}
              </div>
            ))}
          </div>
        ))}
      </ScrollArea>
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="md:min-w-4xl">
          <DialogHeader>
            <DialogTitle asChild>
              <div className="flex justify-between items-center pt-6">
                <p className="font-bold text-xl">Profil</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    handleOpenAccountProfileDialog();
                  }}
                  className="cursor-pointer"
                >
                  <Plus /> Tambah Profil
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
          {selectedAccount ? (
            renderContent()
          ) : (
            <div className="flex items-center justify-center">
              <p>Tidak ada akun terseleksi</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <PagesAccountIndexDialogEditProfile
        open={dialogAccountProfileOpen}
        onOpenChange={setDialogAccountProfileOpen}
        selectedAccountProfile={selectedAccountProfile}
        selectedAccountId={account?.id}
      />
      <PagesAccountIndexDialogUserUpdate
        open={dialogAccountUserUpdateOpen}
        onOpenChange={setDialogAccountUserUpdateOpen}
        selectedAccountUser={selectedAccountUser}
      />
      <PagesAccountIndexDialogUserCreate
        open={dialogCreateUserOpen}
        onOpenChange={setDialogCreateUserOpen}
        initialFormData={createUserFormData}
      />
    </>
  );
}
