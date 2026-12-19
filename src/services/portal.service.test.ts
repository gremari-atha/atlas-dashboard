import { afterEach, describe, expect, it, vi } from "vitest";
import { getPortal, savePortal, type PortalConfig } from "./portal.service";
import {
  portalFormValues,
  portalPayload,
} from "@/components/forms/portal-config.model";

afterEach(() => vi.unstubAllGlobals());

const saved: PortalConfig = {
  configured: true,
  slug: "synthetic-shop",
  brand_name: "Synthetic",
  whatsapp: "+628123456789",
  theme: "light",
  color_theme: "indigo",
  sales_enabled: true,
  api_key_configured: true,
  webhook_secret_configured: true,
  merchant_code: "synthetic",
  logo_media_id: null,
  revision: 4,
};

describe("portal configuration boundary", () => {
  it("projects masked configuration only even if an unexpected secret field arrives", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          data: {
            ...saved,
            api_key: "synthetic-canary",
            webhook_secret: "synthetic-canary",
          },
        }),
      ),
    );
    expect(await getPortal()).toEqual(saved);
    expect(portalFormValues(saved)).toMatchObject({
      api_key: "",
      webhook_secret: "",
      revision: 4,
    });
  });
  it("defaults an older portal response without a color theme to Samudra", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          data: {
            ...saved,
            color_theme: undefined,
          },
        }),
      ),
    );
    expect((await getPortal()).color_theme).toBe("ocean");
  });
  it("keeps blank secrets, original saved slug and exact revision in edits", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: saved }));
    vi.stubGlobal("fetch", fetchMock);
    const values = {
      ...portalFormValues(saved),
      slug: "do-not-reset",
      brand_name: "Changed",
    };
    await savePortal(portalPayload(values, saved));
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload).toMatchObject({
      slug: "synthetic-shop",
      api_key: "",
      webhook_secret: "",
      revision: 4,
      brand_name: "Changed",
    });
    expect(payload).not.toHaveProperty("api_key_configured");
  });
  it("reports revision conflicts without retry or leaking backend response text", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(
        {
          error: {
            code: "revision_conflict",
            message: "synthetic-private-diagnostic",
          },
        },
        { status: 409 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      savePortal(portalPayload(portalFormValues(saved), saved)),
    ).rejects.toMatchObject({ status: 409, code: "revision_conflict" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
