// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PortalListing } from "@/services/platform-product.service";
import { PortalListingEditor } from "./portal-listing-editor";
import { emptyPortalListing } from "./platform-product.model";
beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: vi.fn(() => null) });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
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

it("edits and reorders tags, profile metadata and access window minutes", () => {
  const client = new QueryClient();
  const onChange = vi.fn<(value: PortalListing) => void>();
  const value: PortalListing = {
    ...emptyPortalListing(),
    tags: ["Paket 1 bulan"],
    product_metadata: [{ title: "PIN", metadata: "pin" }],
  };
  const ui = (next: PortalListing) => (
    <QueryClientProvider client={client}>
      <PortalListingEditor value={next} onChange={onChange} />
    </QueryClientProvider>
  );
  const { rerender } = render(ui(value));
  fireEvent.click(screen.getByRole("button", { name: "Tambah tag" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...value,
    tags: ["Paket 1 bulan", ""],
  });
  fireEvent.click(screen.getByRole("button", { name: "Tambah metadata" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...value,
    product_metadata: [
      { title: "PIN", metadata: "pin" },
      { title: "", metadata: "" },
    ],
  });
  const two: PortalListing = {
    ...value,
    tags: ["Paket 1 bulan", "Lisensi tahunan"],
    product_metadata: [
      { title: "PIN", metadata: "pin" },
      { title: "Profil", metadata: "profile" },
    ],
  };
  rerender(ui(two));
  fireEvent.click(screen.getByRole("button", { name: "Naikkan tag 2" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...two,
    tags: ["Lisensi tahunan", "Paket 1 bulan"],
  });
  fireEvent.click(screen.getByRole("button", { name: "Naikkan metadata 2" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...two,
    product_metadata: [
      { title: "Profil", metadata: "profile" },
      { title: "PIN", metadata: "pin" },
    ],
  });
  fireEvent.change(screen.getByLabelText("Durasi lihat akun (menit)"), {
    target: { value: "30" },
  });
  expect(onChange).toHaveBeenLastCalledWith({
    ...two,
    access_window_minutes: 30,
  });
  client.clear();
});
