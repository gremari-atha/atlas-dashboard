// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Account } from "@/services/account.service";
import { PagesAccountIndexDialogProfile } from "./profile-dialog";
const { getAccountById } = vi.hoisted(() => ({ getAccountById: vi.fn() }));
vi.mock("@/services/account.service", async (original) => ({
  ...(await original<typeof import("@/services/account.service")>()),
  getAccountById,
}));
vi.mock("@/context-providers/alert-dialog.provider", () => ({
  useGlobalAlertDialog: () => ({
    showAlertDialog: vi.fn(),
    hideAlertDialog: vi.fn(),
  }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it.each([
  { reason: "full", max: 1, reserved: 1, allowed: false },
  { reason: "cooldown_reserved", max: 3, reserved: 1, allowed: false },
  { reason: "unknown", max: 3, reserved: 0, allowed: undefined },
  { reason: "free", max: 3, reserved: 0, allowed: true },
])("uses fresh eligibility for $reason, not physical free slots", async ({
  reason,
  max,
  reserved,
  allowed,
}) => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const account = {
    id: "1",
    email: { email: "synthetic@example.test" },
    product_variant_id: "1",
    product_variant: { id: "1", name: "Synthetic" },
    profile: [
      {
        id: "1",
        name: "One",
        max_user: max,
        allow_generate: true,
        user: [],
        reserved_count: reserved,
        normal_add_allowed: allowed,
        block_reason: reason,
      },
    ],
  } as unknown as Account;
  getAccountById.mockResolvedValue(account);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PagesAccountIndexDialogProfile
        open
        selectedAccount={account}
        onOpenChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(getAccountById).toHaveBeenCalled());
  await screen.findByText(/User aktif:/);
  const adds = screen.queryAllByRole("button", { name: /Tambah User/ });
  if (max === reserved) expect(adds).toHaveLength(0);
  else
    expect(
      adds.every(
        (button) => (button as HTMLButtonElement).disabled === !allowed,
      ),
    ).toBe(true);
  client.clear();
});
it("refreshes embedded profiles on open and renders Reserved without fake users or add permission", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const account = {
    id: "1",
    email: { email: "synthetic@example.test" },
    product_variant_id: "1",
    product_variant: { id: "1", name: "Synthetic" },
    profile: [
      { id: "1", name: "One", max_user: 3, allow_generate: true, user: [] },
    ],
  } as unknown as Account;
  getAccountById.mockResolvedValue({
    ...account,
    profile: [
      {
        ...account.profile![0],
        active_user_count: 0,
        reserved_count: 1,
        physical_free_count: 2,
        normal_add_allowed: false,
        block_reason: "cooldown_reserved",
        reservations: [
          { id: "r", state: "held", support_reference: "AT-synthetic" },
        ],
      },
    ],
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PagesAccountIndexDialogProfile
        open
        selectedAccount={account}
        onOpenChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(screen.getByText("Reserved", { exact: true })).toBeTruthy(),
  );
  expect(getAccountById).toHaveBeenCalled();
  expect(screen.getByText("AT-synthetic")).toBeTruthy();
  expect(
    screen
      .getAllByRole("button", { name: /Tambah User/ })
      .every((button) => (button as HTMLButtonElement).disabled),
  ).toBe(true);
  expect(screen.getAllByText("No User")).toHaveLength(2);
  client.clear();
});
it("fails closed instead of showing embedded add permission when refresh fails", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const account = {
    id: "1",
    email: { email: "synthetic@example.test" },
    product_variant_id: "1",
    product_variant: { id: "1", name: "Synthetic" },
    profile: [
      {
        id: "1",
        name: "Stale",
        max_user: 3,
        normal_add_allowed: true,
        user: [],
      },
    ],
  } as unknown as Account;
  getAccountById.mockRejectedValue(new Error("unavailable"));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PagesAccountIndexDialogProfile
        open
        selectedAccount={account}
        onOpenChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole("alert");
  expect(screen.queryByRole("button", { name: /Tambah User/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  client.clear();
});
