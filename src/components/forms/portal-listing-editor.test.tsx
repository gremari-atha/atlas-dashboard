// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PortalListingEditor } from "./portal-listing-editor";
import { emptyPortalListing } from "./platform-product.model";
afterEach(() => cleanup());
it("hides subject selection when inbox off while retaining saved subjects", () => {
  const client = new QueryClient();
  const value = { ...emptyPortalListing(), subject_ids: ["1"] };
  const ui = (enabled: boolean) => (
    <QueryClientProvider client={client}>
      <PortalListingEditor
        value={{ ...value, enable_inbox: enabled }}
        onChange={vi.fn()}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(ui(false));
  expect(
    screen.queryByRole("button", { name: /Pilih subject inbox/ }),
  ).toBeNull();
  rerender(ui(true));
  expect(
    screen.getByRole("button", { name: "Pilih subject inbox (1)" }),
  ).toBeTruthy();
  client.clear();
});
