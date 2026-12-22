// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeAttentionRequest } from "@/lib/attention";
import { AttentionCard } from "./attention-card";

afterEach(() => cleanup());

function makeRequest(overrides: Record<string, unknown> = {}) {
  return normalizeAttentionRequest({
    id: "11111111-1111-1111-1111-111111111111",
    tenant_id: "tenant",
    bot_name: "bot-a",
    module_instance_id: "shopee-1",
    kind: "otp",
    status: "pending",
    title: "OTP Shopee",
    prompt: "Masukkan kode OTP",
    payload: {},
    created_at: "2026-12-23T10:00:00.000Z",
    updated_at: "2026-12-23T10:00:00.000Z",
    ...overrides,
  });
}

describe("AttentionCard", () => {
  it("renders OTP input as plain text (not masked or numeric-only) and sends typed value", async () => {
    const onRespond = vi.fn().mockResolvedValue(undefined);
    render(
      <AttentionCard
        request={makeRequest()}
        botStatus="ACTIVE"
        now={Date.parse("2026-12-23T10:00:00.000Z")}
        onRespond={onRespond}
        onResend={vi.fn()}
      />,
    );
    const input = screen.getByPlaceholderText("Masukkan kode OTP");
    expect(input.getAttribute("type")).toBe("text");
    expect(input.getAttribute("inputmode")).toBeNull();
    fireEvent.change(input, { target: { value: "  ABC-123 " } });
    fireEvent.click(screen.getByRole("button", { name: /^Kirim$/ }));
    await waitFor(() =>
      expect(onRespond).toHaveBeenCalledWith(
        "11111111-1111-1111-1111-111111111111",
        "ABC-123",
      ),
    );
  });

  it("disables resend during cooldown and processing disables the OTP input", () => {
    render(
      <AttentionCard
        request={makeRequest({
          payload: { resendAvailableAt: "2026-12-23T10:00:40.000Z" },
        })}
        botStatus="ACTIVE"
        now={Date.parse("2026-12-23T10:00:10.000Z")}
        onRespond={vi.fn()}
        onResend={vi.fn()}
      />,
    );
    expect(
      (
        screen.getByRole("button", {
          name: /Kirim ulang OTP/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    cleanup();
    render(
      <AttentionCard
        request={makeRequest({ status: "processing" })}
        botStatus="ACTIVE"
        now={Date.parse("2026-12-23T10:00:10.000Z")}
        onRespond={vi.fn()}
        onResend={vi.fn()}
      />,
    );
    expect(
      (screen.getByPlaceholderText("Masukkan kode OTP") as HTMLInputElement)
        .disabled,
    ).toBe(true);
  });

  it("shows wrong OTP error and allows retry, and disables actions when bot offline", () => {
    render(
      <AttentionCard
        request={makeRequest({
          attempt: 1,
          last_error: "OTP salah",
        })}
        botStatus="ACTIVE"
        now={Date.parse("2026-12-23T10:00:10.000Z")}
        onRespond={vi.fn()}
        onResend={vi.fn()}
      />,
    );
    expect(screen.getByText("OTP salah")).toBeTruthy();
    expect(
      (screen.getByPlaceholderText("Masukkan kode OTP") as HTMLInputElement)
        .disabled,
    ).toBe(false);

    cleanup();
    render(
      <AttentionCard
        request={makeRequest()}
        botStatus="OFFLINE"
        now={Date.parse("2026-12-23T10:00:10.000Z")}
        onRespond={vi.fn()}
        onResend={vi.fn()}
      />,
    );
    expect(screen.getByText(/Bot offline/)).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /^Kirim$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("renders submit and live assist actions with correct destinations", () => {
    const onRespond = vi.fn().mockResolvedValue(undefined);
    render(
      <AttentionCard
        request={makeRequest({
          kind: "submit",
          title: "Login ulang",
          payload: { action: "login_again" },
        })}
        botStatus="ACTIVE"
        now={0}
        onRespond={onRespond}
        onResend={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Login ulang" }));
    expect(onRespond).toHaveBeenCalledTimes(1);

    cleanup();
    const liveRequest = makeRequest({
      id: "22222222-2222-2222-2222-222222222222",
      kind: "live_assist",
      title: "Captcha",
      payload: { pageLabel: "order-discovery", shopName: "toko" },
    });
    render(
      <AttentionCard
        request={liveRequest}
        botStatus="ACTIVE"
        now={0}
        onRespond={vi.fn()}
        onResend={vi.fn()}
      />,
    );
    expect(screen.getByText(/Halaman: order-discovery/)).toBeTruthy();
    const link = screen.getByRole("link", { name: /Buka Live Assist/i });
    expect(link.getAttribute("href")).toBe(
      "/bot/bot-a/live-assist?request=22222222-2222-2222-2222-222222222222",
    );
  });
});
