import { expect, it } from "vitest";
import { profileSlots } from "./profile-slots";
import type { AccountProfile } from "@/services/account.service";
const profile = {
  id: "1",
  name: "One",
  max_user: 3,
  allow_generate: true,
  user: [
    {
      id: "u",
      name: "Actual user",
      created_at: new Date(),
      updated_at: new Date(),
    },
  ],
  active_user_count: 1,
  reserved_count: 1,
  physical_free_count: 1,
  normal_add_allowed: true,
  reservations: [{ id: "r", support_reference: "AT-synthetic", state: "held" }],
} satisfies AccountProfile;
it("renders actual users then real held reservations then free slots", () => {
  expect(profileSlots(profile).map((slot) => slot.kind)).toEqual([
    "user",
    "reserved",
    "free",
  ]);
});
it("does not turn cooldown-ineligible physical slots into fake reservations", () => {
  const slots = profileSlots({
    ...profile,
    max_user: 4,
    physical_free_count: 2,
    normal_add_allowed: false,
    block_reason: "cooldown_reserved",
  });
  expect(slots.filter((s) => s.kind === "reserved")).toHaveLength(1);
  expect(slots.filter((s) => s.kind === "free")).toHaveLength(2);
});
it("never hides actual overcapacity users or invents a fallback add permission", () => {
  expect(
    profileSlots({ ...profile, max_user: 0 }).filter((s) => s.kind === "user"),
  ).toHaveLength(1);
  expect(
    profileSlots({
      ...profile,
      user: undefined,
      reserved_count: 0,
      reservations: [],
    }).every((s) => s.kind === "free"),
  ).toBe(true);
});
