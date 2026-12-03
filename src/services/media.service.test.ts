import { afterEach, expect, it, vi } from "vitest";
import { uploadMedia, validateMedia, deleteMedia } from "./media.service";
afterEach(() => vi.unstubAllGlobals());
it("validates source size/type before starting an upload", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  await expect(
    uploadMedia(new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" })),
  ).rejects.toThrow("JPEG");
  expect(
    validateMedia(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
        type: "image/png",
      }),
    ),
  ).toContain("5 MiB");
  expect(request).not.toHaveBeenCalled();
});
it("lets FormData set its boundary and preserves in-use errors", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: { id: "synthetic" } }))
    .mockResolvedValueOnce(
      Response.json({ error: { code: "media_in_use" } }, { status: 409 }),
    );
  vi.stubGlobal("fetch", request);
  await uploadMedia(new File(["synthetic"], "test.png", { type: "image/png" }));
  const init = request.mock.calls[0][1];
  expect(init.headers["Content-Type"]).toBeUndefined();
  expect(init.body).toBeInstanceOf(FormData);
  await expect(deleteMedia("synthetic")).rejects.toMatchObject({
    code: "media_in_use",
    status: 409,
  });
});
