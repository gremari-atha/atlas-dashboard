import { z } from "zod";

export const AccountFillMethodSchema = z.enum(["fill-first", "round-robin"]);
export type AccountFillMethod = z.infer<typeof AccountFillMethodSchema>;
