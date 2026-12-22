export type LiveAssistViewerStatus =
  | "loading"
  | "waiting"
  | "connected"
  | "bot_disconnected"
  | "resolved"
  | "cancelled"
  | "expired"
  | "rejected"
  | "final"
  | "invalid"
  | "not_found";

export function mapLiveAssistRemoteState(
  status?: string,
): LiveAssistViewerStatus | null {
  switch (status) {
    case "pending":
      return "waiting";
    case "processing":
      return "connected";
    case "bot_disconnected":
      return "bot_disconnected";
    case "resolved":
      return "resolved";
    case "cancelled":
      return "cancelled";
    case "expired":
      return "expired";
    default:
      return null;
  }
}

export const LIVE_ASSIST_STATUS_LABEL: Record<LiveAssistViewerStatus, string> =
  {
    loading: "Memuat sesi...",
    waiting: "Menunggu operator",
    connected: "Terhubung",
    bot_disconnected: "Bot terputus / menunggu reconnect",
    resolved: "Captcha selesai",
    cancelled: "Dibatalkan",
    expired: "Kedaluwarsa",
    rejected: "Viewer lain sudah terhubung",
    final: "Request sudah final",
    invalid: "Request bukan Live Assist",
    not_found: "Request tidak ditemukan",
  };
