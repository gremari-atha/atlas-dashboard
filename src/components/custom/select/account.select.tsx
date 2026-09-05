import { useQuery } from "@tanstack/react-query";
import { ChevronDown, X } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { useState } from "react";
import { NoData } from "@/components/custom/no-data";
import { Pagination } from "@/components/custom/pagination";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { type Account, getAllAccount } from "@/services/account.service";

export interface AccountSelection {
  id: string;
  label?: string | null;
  email?: string | null;
  productName?: string | null;
  variantName?: string | null;
  account?: Account;
}

function accountProduct(account: AccountSelection): string {
  return [
    account.productName ?? account.account?.product_variant?.product?.name,
    account.variantName ?? account.account?.product_variant?.name,
  ]
    .filter(Boolean)
    .join(" - ");
}

export function AccountSelect({
  value,
  onChange,
}: {
  value?: AccountSelection | null;
  onChange: (account: AccountSelection | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["account", "otp-select", page, search],
    queryFn: ({ signal }) => getAllAccount({ page, email: search, signal }),
    enabled: open,
  });
  const selectedProduct = value ? accountProduct(value) : "";
  return (
    <div className="flex min-w-0 gap-2">
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setPage(1);
            setSearch("");
          }
        }}
      >
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="h-auto min-w-0 flex-1 justify-between py-2 font-normal"
          >
            {value ? (
              <span className="flex min-w-0 flex-col items-start text-left">
                <span className="w-full truncate font-medium">
                  {value.email || "Tanpa email"}
                </span>
                <span className="w-full truncate text-xs text-muted-foreground">
                  {selectedProduct || "Produk tidak tersedia"}
                </span>
              </span>
            ) : (
              <span className="truncate text-muted-foreground">
                Pilih akun (opsional)
              </span>
            )}
            <ChevronDown className="ml-2 size-4 shrink-0 text-muted-foreground opacity-50" />
          </Button>
        </DialogTrigger>
        <DialogContent className="flex h-screen w-screen max-w-none flex-col rounded-none p-4 sm:max-w-none md:p-14">
          <DialogHeader className="gap-4">
            <DialogTitle className="text-xl font-semibold">
              Pilih Akun
            </DialogTitle>
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari email akun..."
            />
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto py-4">
            {isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-20 rounded-lg" />
                <Skeleton className="h-20 rounded-lg" />
                <Skeleton className="h-20 rounded-lg" />
              </div>
            ) : data?.items.length ? (
              <RadioGroupPrimitive.Root
                value={value?.id ?? ""}
                onValueChange={(id) => {
                  const account = data.items.find((item) => item.id === id);
                  if (!account) return;
                  onChange({
                    id: account.id,
                    label: account.label,
                    email: account.email?.email,
                    productName: account.product_variant?.product?.name,
                    variantName: account.product_variant?.name,
                    account,
                  });
                  setOpen(false);
                }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
              >
                {data.items.map((account) => (
                  <RadioGroupPrimitive.Item
                    key={account.id}
                    value={account.id}
                    className="flex min-w-0 cursor-pointer flex-col items-start rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-accent hover:bg-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-primary data-[state=checked]:bg-primary/5"
                  >
                    <span className="w-full truncate text-sm font-medium text-foreground">
                      {account.email?.email || "Tanpa email"}
                    </span>
                    <span className="w-full truncate text-xs text-muted-foreground">
                      {[
                        account.product_variant?.product?.name,
                        account.product_variant?.name,
                      ]
                        .filter(Boolean)
                        .join(" - ") || "Produk tidak tersedia"}
                    </span>
                  </RadioGroupPrimitive.Item>
                ))}
              </RadioGroupPrimitive.Root>
            ) : (
              <NoData>Akun tidak ditemukan</NoData>
            )}
          </div>
          {!!data && data.paginationData.totalPage > 1 && (
            <div className="flex items-center justify-center border-t border-border py-4">
              <Pagination
                currentPage={data.paginationData.currentPage}
                totalPages={data.paginationData.totalPage}
                onPageChange={setPage}
              />
            </div>
          )}
          <DialogFooter className="border-t border-border pt-4">
            <DialogClose asChild>
              <Button variant="outline" className="w-full">
                Batal
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {value && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Lepas akun"
          onClick={() => onChange(null)}
        >
          <X />
        </Button>
      )}
    </div>
  );
}
