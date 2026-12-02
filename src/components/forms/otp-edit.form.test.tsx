// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Account } from "@/services/account.service";
import type { OtpItem } from "@/services/otp.service";
import { OtpEditForm } from "./otp-edit.form";

it("shows the selected account mailbox when editing an OTP", () => {
  const account = {
    id: "1",
    email: { id: "1", email: "synthetic@example.invalid" },
    product_variant: {
      id: "1",
      name: "One hour",
      product: { id: "1", name: "Synthetic product" },
    },
  } as Account;
  const otp = {
    id: "1",
    label: "Synthetic OTP",
    otp_type: "totp",
    algorithm: "sha1",
    digits: 6,
    period: 30,
    counter: null,
  } as OtpItem;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OtpEditForm
        otp={otp}
        account={account}
        onSubmit={() => {}}
        pending={false}
      />
    </QueryClientProvider>,
  );
  expect(screen.getByText("synthetic@example.invalid")).toBeTruthy();
  expect(screen.getByText("Synthetic product - One hour")).toBeTruthy();
});
