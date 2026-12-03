import type {
  AccountProfile,
  AccountProfileUser,
} from "@/services/account.service";
export type ProfileSlot =
  | { kind: "user"; user: AccountProfileUser }
  | { kind: "reserved"; reference?: string }
  | { kind: "free" };
export function profileSlots(profile: AccountProfile): ProfileSlot[] {
  const users = (profile.user ?? []).map((user) => ({
    kind: "user" as const,
    user,
  }));
  const held = Array.from({ length: profile.reserved_count ?? 0 }, (_, i) => ({
    kind: "reserved" as const,
    reference: profile.reservations?.[i]?.support_reference,
  }));
  const free = Array.from(
    { length: Math.max(0, profile.max_user - users.length - held.length) },
    () => ({ kind: "free" as const }),
  );
  return [...users, ...held, ...free];
}
