// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Account } from "@/services/account.service";
import { AccountSelect } from "./account.select";

const { getAllAccount } = vi.hoisted(() => ({ getAllAccount: vi.fn() }));

vi.mock("@/services/account.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/account.service")>()),
  getAllAccount,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccountSelect", () => {
  it("shows email and product variant without the account label", async () => {
    getAllAccount.mockResolvedValue({
      items: [
        {
          id: "12",
          label: "Internal account label",
          email: { email: "atlas@example.com" },
          product_variant: {
            name: "Premium",
            product: { name: "Netflix" },
          },
        } as Account,
      ],
      paginationData: { currentPage: 1, totalPage: 1 },
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <AccountSelect value={null} onChange={vi.fn()} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /pilih akun/i }));

    await waitFor(() =>
      expect(screen.getByText("atlas@example.com")).toBeTruthy(),
    );
    expect(screen.getByText("Netflix - Premium")).toBeTruthy();
    expect(screen.queryByText("Internal account label")).toBeNull();
  });

  it("uses the same two-line identity in the selected trigger", () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <AccountSelect
          value={{
            id: "12",
            label: "Internal account label",
            email: "atlas@example.com",
            productName: "Netflix",
            variantName: "Premium",
          }}
          onChange={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText("atlas@example.com")).toBeTruthy();
    expect(screen.getByText("Netflix - Premium")).toBeTruthy();
    expect(screen.queryByText("Internal account label")).toBeNull();
  });
});
