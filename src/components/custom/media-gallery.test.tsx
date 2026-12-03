// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { MediaPicker } from "./media-gallery";
import { PlatformProductForm } from "@/components/forms/platform-product.form";
import { emptyPortalListing } from "@/components/forms/platform-product.model";
import type { PlatformProduct } from "@/services/platform-product.service";
vi.mock("@/services/media.service", () => ({
  getMedia: async () => ({
    data: [
      {
        id: "asset",
        original_name: "synthetic.png",
        width: 4,
        height: 4,
        url: "/_portal-media/synthetic.png",
      },
    ],
    quota: { used: 1, limit: 100 },
    meta: { totalPages: 1 },
  }),
  mediaURL: () => "/_portal-media/synthetic.png",
  deleteMedia: vi.fn(),
  uploadMedia: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("keeps image picker isolation inside the actual nested listing form", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const client = new QueryClient();
  const initialData = {
    id: "1",
    name: "Synthetic",
    platform: "portal",
    product_variant_id: "1",
    product_variant: { id: "1", name: "Synthetic" },
    portal: {
      ...emptyPortalListing(),
      login_steps: [
        {
          id: "s",
          image_media_id: null,
          title: "Step",
          description: "Description",
        },
      ],
    },
  } as PlatformProduct;
  render(
    <QueryClientProvider client={client}>
      <PlatformProductForm
        initialData={initialData}
        isPending={false}
        onSubmit={vi.fn()}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Pilih Gambar produk" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Pilih synthetic.png" }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(
    screen.getByRole("button", { name: "Ganti Gambar produk" }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Pilih Gambar langkah 1" }),
  );
  expect(
    await screen.findByRole("dialog", { name: "Pilih Gambar langkah 1" }),
  ).toBeTruthy();
  client.clear();
});
it("selects an existing gallery image, closes the picker and keeps the next picker usable", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const client = new QueryClient();
  function Controlled() {
    const [image, setImage] = useState<string | null>(null);
    return (
      <>
        <MediaPicker label="Product" value={image} onChange={setImage} />
        <MediaPicker label="Guide" value={null} onChange={vi.fn()} />
      </>
    );
  }
  render(
    <QueryClientProvider client={client}>
      <Controlled />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Pilih Product" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Pilih synthetic.png" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog", { name: "Pilih Product" })).toBeNull(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Pilih Guide" }));
  expect(
    await screen.findByRole("dialog", { name: "Pilih Guide" }),
  ).toBeTruthy();
  client.clear();
});
