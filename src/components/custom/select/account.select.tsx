import { useQuery } from "@tanstack/react-query";
import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { Pagination } from "@/components/custom/pagination";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type Account, getAllAccount } from "@/services/account.service";

export interface AccountSelection {
  id: string;
  label?: string | null;
  email?: string | null;
  account?: Account;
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
  return (
    <div className="flex gap-2">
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
            className="flex-1 justify-between font-normal"
          >
            <span className="truncate">
              {value
                ? `${value.label || "Akun"} - ${value.email || "Tanpa email"}`
                : "Pilih akun (opsional)"}
            </span>
            <ChevronDown />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pilih Akun</DialogTitle>
          </DialogHeader>
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Cari email akun..."
          />
          <div className="grid max-h-[55vh] gap-2 overflow-y-auto sm:grid-cols-2">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Memuat akun...</p>
            ) : (
              data?.items.map((account) => (
                <Button
                  key={account.id}
                  type="button"
                  variant="outline"
                  className="h-auto justify-start p-3 text-left"
                  onClick={() => {
                    onChange({
                      id: account.id,
                      label: account.label,
                      email: account.email?.email,
                      account,
                    });
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {account.label || "Akun tanpa label"}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {account.email?.email}
                    </span>
                  </span>
                </Button>
              ))
            )}
          </div>
          {!!data && data.paginationData.totalPage > 1 && (
            <Pagination
              currentPage={data.paginationData.currentPage}
              totalPages={data.paginationData.totalPage}
              onPageChange={setPage}
            />
          )}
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
