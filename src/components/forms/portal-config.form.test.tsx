// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PortalConfigForm } from "./portal-config.form";
import type { PortalConfig } from "@/services/portal.service";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const saved: PortalConfig = {
  configured: true,
  slug: "synthetic-shop",
  brand_name: "Synthetic",
  whatsapp: "+628123456789",
  theme: "light",
  color_theme: "ocean",
  sales_enabled: true,
  api_key_configured: true,
  webhook_secret_configured: true,
  merchant_code: "synthetic",
  logo_media_id: null,
  revision: 4,
};

it("keeps saved slug read-only, secrets blank and submits only explicit edits", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const submit = vi.fn();
  render(
    <PortalConfigForm saved={saved} onSubmit={submit} isPending={false} />,
  );
  expect(
    (screen.getByLabelText("Slug portal") as HTMLInputElement).disabled,
  ).toBe(true);
  expect(
    (screen.getByLabelText("API key Notipay") as HTMLInputElement).value,
  ).toBe("");
  expect(
    (screen.getByLabelText("Webhook secret Notipay") as HTMLInputElement).type,
  ).toBe("password");
  expect(screen.getByText(/tidak dapat diubah/i)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Nama brand"), {
    target: { value: "Changed" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Simpan portal" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  expect(submit.mock.calls[0][0]).toMatchObject({
    slug: "synthetic-shop",
    brand_name: "Changed",
    revision: 4,
    api_key: "",
    webhook_secret: "",
  });
});

it.each([
  "light",
  "dark",
] as const)("previews %s with scoped dashboard tokens", (theme) => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  render(
    <PortalConfigForm
      saved={{ ...saved, theme }}
      onSubmit={vi.fn()}
      isPending={false}
    />,
  );
  expect(
    screen
      .getByRole("region", { name: "Pratinjau tema portal" })
      .classList.contains(theme),
  ).toBe(true);
});

it("lets a tenant pick a color theme and submits it with the unchanged layout mode", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const submit = vi.fn();
  render(
    <PortalConfigForm saved={saved} onSubmit={submit} isPending={false} />,
  );
  const preview = screen.getByRole("region", {
    name: "Pratinjau tema portal",
  });
  expect(preview.dataset.palette).toBe("ocean");
  fireEvent.click(screen.getByRole("radio", { name: /Nila/ }));
  await waitFor(() => expect(preview.dataset.palette).toBe("indigo"));
  expect(preview.classList.contains("light")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Simpan portal" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  expect(submit.mock.calls[0][0]).toMatchObject({
    theme: "light",
    color_theme: "indigo",
  });
});
