import { describe, expect, it } from "vitest";
import {
  LIVE_ASSIST_STATUS_LABEL,
  mapLiveAssistRemoteState,
} from "./live-assist";

describe("live assist viewer state mapping", () => {
  it("maps server state to viewer banners", () => {
    expect(mapLiveAssistRemoteState("pending")).toBe("waiting");
    expect(mapLiveAssistRemoteState("processing")).toBe("connected");
    expect(mapLiveAssistRemoteState("bot_disconnected")).toBe(
      "bot_disconnected",
    );
    expect(mapLiveAssistRemoteState("resolved")).toBe("resolved");
    expect(mapLiveAssistRemoteState("cancelled")).toBe("cancelled");
    expect(mapLiveAssistRemoteState("expired")).toBe("expired");
    expect(mapLiveAssistRemoteState("unknown")).toBeNull();
  });

  it("provides labels for all viewer statuses including viewer second rejection", () => {
    expect(LIVE_ASSIST_STATUS_LABEL.waiting).toBe("Menunggu operator");
    expect(LIVE_ASSIST_STATUS_LABEL.connected).toBe("Terhubung");
    expect(LIVE_ASSIST_STATUS_LABEL.bot_disconnected).toContain("terputus");
    expect(LIVE_ASSIST_STATUS_LABEL.rejected).toContain("Viewer lain");
    expect(LIVE_ASSIST_STATUS_LABEL.expired).toBe("Kedaluwarsa");
  });
});
