import { useNavigate } from "@tanstack/react-router";
import { Bell, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWebSocket } from "@/hooks/use-websocket";
import { getStoredTenant } from "@/lib/api-client";
import {
  type AttentionBotGroup,
  type AttentionRequest,
  dismissAttention,
  groupPendingAttentionByBot,
  isAttentionDismissed,
  normalizeAttentionRequest,
} from "@/lib/attention";
import { getAttentionRequests } from "@/services/attention.service";

interface ToastCardProps {
  group: AttentionBotGroup;
  onOpen: () => void;
  onClose: () => void;
}

function AttentionToastCard({ group, onOpen, onClose }: ToastCardProps) {
  const preview = group.requests
    .slice(0, 3)
    .map((request) => request.title || request.kind)
    .join(", ");
  return (
    <div className="flex w-full items-start gap-3 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg min-w-[280px] max-w-sm">
      <div className="mt-0.5 rounded-full bg-primary/10 p-1.5 text-primary">
        <Bell className="size-4" />
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="text-xs font-semibold">
          Bot {group.botName} memerlukan {group.count} tindakan
        </p>
        <p className="text-[10px] text-muted-foreground truncate">{preview}</p>
        <Button
          size="sm"
          onClick={onOpen}
          className="h-7 mt-1 text-[10px] cursor-pointer"
        >
          Buka Tindakan
        </Button>
      </div>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={onClose}
        className="text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

export function AttentionToaster() {
  const tenantId = getStoredTenant()?.id ?? "";
  const { subscribe } = useWebSocket();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<Map<string, AttentionRequest>>(
    () => new Map(),
  );
  const visibleToastsRef = useRef<Map<string, string>>(new Map());

  const replaceFromList = useCallback((items: AttentionRequest[]) => {
    setRequests(() => {
      const next = new Map<string, AttentionRequest>();
      for (const item of items) {
        if (item.status === "pending" || item.status === "processing") {
          next.set(item.id, item);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAttentionRequests({ status: "pending,processing", limit: 100 })
      .then((res) => {
        if (cancelled) return;
        replaceFromList(res.items);
      })
      .catch((error) => {
        console.error("Failed to load pending attention toasts", error);
      });
    return () => {
      cancelled = true;
    };
  }, [replaceFromList]);

  useEffect(() => {
    if (!tenantId) return;
    const unsubscribe = subscribe(
      `bot:attention:${tenantId}`,
      (data: { action?: string; request?: unknown }) => {
        if (!data?.request) return;
        const request = normalizeAttentionRequest(data.request);
        if (!request.id) return;
        setRequests((current) => {
          const next = new Map(current);
          if (request.status === "pending" || request.status === "processing") {
            next.set(request.id, request);
          } else {
            next.delete(request.id);
          }
          return next;
        });
      },
    );
    return () => unsubscribe();
  }, [subscribe, tenantId]);

  const groups = useMemo(
    () => groupPendingAttentionByBot(Array.from(requests.values())),
    [requests],
  );

  useEffect(() => {
    const activeBots = new Set(groups.map((group) => group.botName));
    for (const [botName, toastId] of Array.from(visibleToastsRef.current)) {
      if (!activeBots.has(botName)) {
        toast.dismiss(toastId);
        visibleToastsRef.current.delete(botName);
      }
    }
    for (const group of groups) {
      const toastId = `attention-${group.botName}`;
      if (isAttentionDismissed(group.botName, group.latestRequestId)) {
        if (visibleToastsRef.current.has(group.botName)) {
          toast.dismiss(toastId);
          visibleToastsRef.current.delete(group.botName);
        }
        continue;
      }
      visibleToastsRef.current.set(group.botName, group.latestRequestId);
      toast.custom(
        () => (
          <AttentionToastCard
            group={group}
            onOpen={() => {
              navigate({
                to: "/bot/$botName",
                params: { botName: group.botName },
                search: {
                  tab: "tindakan",
                  request: group.latestRequestId,
                },
              });
            }}
            onClose={() => {
              dismissAttention(group.botName, group.latestRequestId);
              toast.dismiss(toastId);
              visibleToastsRef.current.delete(group.botName);
            }}
          />
        ),
        {
          id: toastId,
          duration: Number.POSITIVE_INFINITY,
          dismissible: false,
          position: "top-right",
        },
      );
    }
  }, [groups, navigate]);

  return null;
}
