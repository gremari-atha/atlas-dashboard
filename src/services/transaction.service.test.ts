import { afterEach, expect, it, vi } from "vitest";
import { getAllTransaction } from "./transaction.service";
afterEach(() => vi.unstubAllGlobals());
it("sends opaque AP search and accepts the API's omitted empty items", async () => {
  const ap = "APABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const fetch = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        data: [
          {
            id: ap,
            customer: "Synthetic",
            platform: "portal",
            total_price: 7037,
            created_at: "2026-12-03T00:00:00Z",
          },
        ],
        meta: { page: 1, total: 1, totalPages: 1, limit: 10 },
      }),
      { headers: { "Content-Type": "application/json" } },
    ),
  );
  vi.stubGlobal("fetch", fetch);
  const result = await getAllTransaction({ search: ap });
  expect(String(fetch.mock.calls[0][0])).toContain(`search=${ap}`);
  expect(result.items[0]).toMatchObject({
    id: ap,
    total_price: 7037,
    items: [],
  });
});
