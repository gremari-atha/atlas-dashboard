import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { OtpForm, type OtpFormValue } from "@/components/forms/otp.form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildOtpUpdatePayload } from "@/lib/otp-helpers";
import type { OtpItem } from "@/services/otp.service";
import { updateOtp } from "@/services/otp.service";

export function OtpEditDialog({
  otp,
  open,
  onOpenChange,
}: {
  otp: OtpItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const openRef = useRef(open);
  openRef.current = open;
  const [value, setValue] = useState<OtpFormValue>({
    issuer: otp.issuer || "",
    label: otp.label,
    otp_type: otp.otp_type,
    algorithm: otp.algorithm,
    digits: otp.digits,
    period: otp.period,
    counter: otp.counter,
    secret: "",
    account: otp.account
      ? {
          id: otp.account.id,
          label: otp.account.label,
          email: otp.account.email,
          productName: otp.account.product_name,
          variantName: otp.account.variant_name,
        }
      : null,
  });
  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof updateOtp>[1]) =>
      updateOtp(otp.id, payload),
    onSuccess: () => {
      if (!openRef.current) return;
      void queryClient.invalidateQueries({ queryKey: ["otp"] });
      toast.success("OTP diperbarui.");
      onOpenChange(false);
    },
    onError: (error) => {
      if (openRef.current) toast.error(error.message);
    },
  });
  const handleOpenChange = (next: boolean) => {
    if (!next) mutation.reset();
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] min-w-0 max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Ubah OTP</DialogTitle>
        </DialogHeader>
        <OtpForm
          value={value}
          onChange={setValue}
          pending={mutation.isPending}
          editMode
          onSubmit={() => mutation.mutate(buildOtpUpdatePayload(otp, value))}
        />
      </DialogContent>
    </Dialog>
  );
}
