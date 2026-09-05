import { afterEach, describe, expect, it, vi } from "vitest";
import type { OtpItem } from "@/services/otp.service";
import { buildOtpUpdatePayload, serializeOtpIds } from "./otp-helpers";

afterEach(() => vi.restoreAllMocks());

const otp: OtpItem = {
  id: "91",
  label: "Atlas",
  issuer: "Atlas",
  otp_type: "totp",
  algorithm: "sha1",
  digits: 6,
  period: 30,
  current_code: "123456",
  account: {
    id: "12",
    label: "Primary",
    email: "atlas@example.com",
    product_name: "Netflix",
    variant_name: "Premium",
  },
  created_at: "2026-09-05T00:00:00Z",
  updated_at: "2026-09-05T00:00:00Z",
};

describe("OTP helpers", () => {
  it("serializes batch IDs as backend-compatible integers", () => {
    expect(serializeOtpIds(["91", "92"])).toEqual([91, 92]);
    expect(() => serializeOtpIds(["nope"])).toThrow("ID OTP tidak valid");
  });

  it("omits unchanged account and blank edit secret", () => {
    expect(
      buildOtpUpdatePayload(otp, {
        issuer: "Atlas",
        label: "Atlas",
        algorithm: "sha1",
        digits: 6,
        period: 30,
        secret: "  ",
        account: { id: "12", label: "Primary" },
      }),
    ).not.toHaveProperty("account_id");
  });

  it("serializes an explicit account unlink as null", () => {
    expect(
      buildOtpUpdatePayload(otp, {
        issuer: "Atlas",
        label: "Atlas",
        algorithm: "sha1",
        digits: 6,
        period: 30,
        secret: "",
        account: null,
      }),
    ).toMatchObject({ account_id: null });
  });

  it("serializes a replacement account as a string ID", () => {
    expect(
      buildOtpUpdatePayload(otp, {
        issuer: "Atlas",
        label: "Atlas",
        algorithm: "sha1",
        digits: 6,
        period: 30,
        secret: "",
        account: { id: "9007199254740993" },
      }),
    ).toMatchObject({ account_id: "9007199254740993" });
  });
});
