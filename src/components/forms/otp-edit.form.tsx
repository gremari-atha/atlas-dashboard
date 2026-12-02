import { useState } from "react";
import type { Account } from "@/services/account.service";
import type { OtpItem, OtpUpdatePayload } from "@/services/otp.service";
import { OtpForm, type OtpFormValue } from "./otp.form";

export function OtpEditForm({
  otp,
  account,
  onSubmit,
  pending,
}: {
  otp: OtpItem;
  account: Account | null;
  onSubmit: (payload: OtpUpdatePayload) => void;
  pending: boolean;
}) {
  const [value, setValue] = useState<OtpFormValue>({
    issuer: otp.issuer || "",
    label: otp.label,
    otp_type: otp.otp_type,
    algorithm: otp.algorithm,
    digits: otp.digits,
    period: otp.period,
    counter: otp.counter,
    secret: "",
    account: account
      ? {
          id: account.id,
          label: account.label,
          email: account.email?.email,
          productName: account.product_variant?.product?.name,
          variantName: account.product_variant?.name,
          account,
        }
      : null,
  });
  return (
    <OtpForm
      value={value}
      onChange={setValue}
      pending={pending}
      onSubmit={(payload) => {
        const { uri: _uri, otp_type: _type, ...update } = payload;
        onSubmit(update);
      }}
    />
  );
}
