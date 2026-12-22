import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Plus,
  Power,
  RefreshCw,
  Save,
  Settings,
  Terminal,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useGlobalAlertDialog } from "@/context-providers/alert-dialog.provider";
import { useWebSocket } from "@/hooks/use-websocket";
import { getStoredTenant } from "@/lib/api-client";
import {
  buildSecretSafeConfig,
  decodeConfigResult,
  isSecretField,
} from "@/lib/config-transport";
import { formatDateIdStandard } from "@/lib/time-converter";
import {
  type BotLog,
  getActiveBots,
  getBotLogs,
  sendBotRestart,
  sendBotResume,
  sendBotStandby,
} from "@/services/bot.service";
import type {
  AppConfig,
  ConfigMetadata,
  FieldSchema,
  ModuleConfig,
} from "@/types/config.type";
import { AttentionTab } from "../-components/attention-tab";

type BotTab = "console" | "konfigurasi" | "tindakan";

export const Route = createFileRoute("/_dashboard/bot/$botName/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: BotTab; request?: string } => {
    const tab =
      search.tab === "console" ||
      search.tab === "konfigurasi" ||
      search.tab === "tindakan"
        ? search.tab
        : undefined;
    return {
      tab,
      request:
        typeof search.request === "string" && search.request.length > 0
          ? search.request
          : undefined,
    };
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { botName } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const activeTab: BotTab = search.tab ?? "console";
  const setActiveTab = (tab: BotTab) => {
    navigate({
      search: (prev) => ({ ...prev, tab }),
      replace: true,
    });
  };
  const tenant = getStoredTenant();
  const tenantId = tenant?.id || "";

  const { isConnected: isWsConnected, subscribe, send } = useWebSocket();
  const { showAlertDialog, hideAlertDialog } = useGlobalAlertDialog();

  // Logs state
  const [logs, setLogs] = useState<BotLog[]>([]);
  const [logsPage, setLogsPage] = useState(1);
  const [hasMoreLogs, setHasMoreLogs] = useState(true);
  const [isLoadingMoreLogs, setIsLoadingMoreLogs] = useState(false);
  const terminalViewportRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  // Config state
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [botStatus, setBotStatus] = useState<"ACTIVE" | "STANDBY" | "OFFLINE">(
    "OFFLINE",
  );
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isLoadingConfig, setIsLoadingConfig] = useState(false);
  const configRequestIdRef = useRef<string | null>(null);
  const configUpdateRequestIdRef = useRef<string | null>(null);
  const configRequestTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const configUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>(
    {},
  );

  // Form states for modules CRUD
  const [moduleEdits, setModuleEdits] = useState<ModuleConfig[]>([]);
  const [configMetadata, setConfigMetadata] = useState<ConfigMetadata>({
    modules: [],
    configuredSecrets: [],
  });
  const [newModuleName, setNewModuleName] = useState("");
  const [newModuleType, setNewModuleType] = useState("shopee-order");

  // Reset bot-specific state and load non-sensitive detail data.
  useEffect(() => {
    let cancelled = false;
    setLogs([]);
    setLogsPage(1);
    setHasMoreLogs(true);
    setConfig(null);
    setModuleEdits([]);
    setConfigMetadata({ modules: [], configuredSecrets: [] });
    setIsLoadingConfig(false);
    setIsSavingConfig(false);
    configRequestIdRef.current = null;
    configUpdateRequestIdRef.current = null;
    if (configRequestTimeoutRef.current) {
      clearTimeout(configRequestTimeoutRef.current);
      configRequestTimeoutRef.current = null;
    }
    if (configUpdateTimeoutRef.current) {
      clearTimeout(configUpdateTimeoutRef.current);
      configUpdateTimeoutRef.current = null;
    }

    async function loadInitialLogs() {
      try {
        const res = await getBotLogs({ botName, page: 1, limit: 50 });
        if (cancelled) return;
        setLogs([...res.items].reverse());
        setHasMoreLogs(
          res.paginationData.currentPage < res.paginationData.totalPage,
        );
      } catch (err) {
        console.error("Failed to load historical logs", err);
      }
    }
    loadInitialLogs();

    getActiveBots()
      .then((bots) => {
        if (cancelled) return;
        const currentBot = bots.find((bot) => bot.name === botName);
        setBotStatus(currentBot?.status ?? "OFFLINE");
      })
      .catch((err) => {
        console.error("Failed to load bot status", err);
      });

    return () => {
      cancelled = true;
      if (configRequestTimeoutRef.current) {
        clearTimeout(configRequestTimeoutRef.current);
        configRequestTimeoutRef.current = null;
      }
      if (configUpdateTimeoutRef.current) {
        clearTimeout(configUpdateTimeoutRef.current);
        configUpdateTimeoutRef.current = null;
      }
      configRequestIdRef.current = null;
      configUpdateRequestIdRef.current = null;
    };
  }, [botName]);

  // Subscribe to broadcast channels and direct config operation results.
  useEffect(() => {
    // 1. Logs channel
    const logChannel = `bot:logs:${tenantId}:${botName}`;
    const unsubLogs = subscribe(
      logChannel,
      (data: { level: string; message: string; timestamp: string }) => {
        const newLog: BotLog = {
          id: String(Date.now()) + Math.random().toString(),
          bot_name: botName,
          level: data.level,
          message: data.message,
          created_at: data.timestamp,
        };
        setLogs((prev) => [...prev, newLog]);
        setBotStatus("ACTIVE"); // If we get logs, the bot is online/active
      },
    );

    // 2. Bot list update to track standby status
    const unsubList = subscribe(
      `bot:list-update:${tenantId}`,
      (
        data: Array<{
          name: string;
          status: "ACTIVE" | "STANDBY" | "OFFLINE";
        }>,
      ) => {
        const self = data.find((b) => b.name === botName);
        if (self) {
          setBotStatus(self.status);
        } else {
          setBotStatus("OFFLINE");
        }
      },
    );

    const unsubConfigRequestResult = subscribe(
      "bot:config-request-result",
      (data: unknown) => {
        const requestId = configRequestIdRef.current;
        if (!requestId) return;

        try {
          const result = decodeConfigResult(data, { botName, requestId });
          if (!result) return;
          configRequestIdRef.current = null;
          if (configRequestTimeoutRef.current) {
            clearTimeout(configRequestTimeoutRef.current);
            configRequestTimeoutRef.current = null;
          }
          setIsLoadingConfig(false);

          if (result.status === "error") {
            toast.error(result.message);
            return;
          }
          setConfig(result.config);
          setModuleEdits(result.config.modules);
          setConfigMetadata(result.metadata);
        } catch (error) {
          configRequestIdRef.current = null;
          if (configRequestTimeoutRef.current) {
            clearTimeout(configRequestTimeoutRef.current);
            configRequestTimeoutRef.current = null;
          }
          setIsLoadingConfig(false);
          console.error("Malformed config request result", error);
          toast.error("Respons konfigurasi bot tidak valid");
        }
      },
      { serverSubscription: false },
    );

    const unsubConfigUpdateResult = subscribe(
      "bot:config-update-result",
      (data: unknown) => {
        const requestId = configUpdateRequestIdRef.current;
        if (!requestId) return;

        try {
          const result = decodeConfigResult(data, { botName, requestId });
          if (!result) return;
          configUpdateRequestIdRef.current = null;
          if (configUpdateTimeoutRef.current) {
            clearTimeout(configUpdateTimeoutRef.current);
            configUpdateTimeoutRef.current = null;
          }
          setIsSavingConfig(false);

          if (result.status === "error") {
            toast.error(result.message);
            return;
          }
          setConfig(result.config);
          setModuleEdits(result.config.modules);
          setConfigMetadata(result.metadata);
          toast.success("Konfigurasi berhasil diterapkan oleh bot");
        } catch (error) {
          configUpdateRequestIdRef.current = null;
          if (configUpdateTimeoutRef.current) {
            clearTimeout(configUpdateTimeoutRef.current);
            configUpdateTimeoutRef.current = null;
          }
          setIsSavingConfig(false);
          console.error("Malformed config update result", error);
          toast.error("Respons hasil penyimpanan konfigurasi tidak valid");
        }
      },
      { serverSubscription: false },
    );

    return () => {
      unsubLogs();
      unsubList();
      unsubConfigRequestResult();
      unsubConfigUpdateResult();
    };
  }, [subscribe, botName, tenantId]);

  const lastLogId = logs.at(-1)?.id;

  // Follow new output inside the terminal without moving the page body.
  useEffect(() => {
    const viewport = terminalViewportRef.current;
    if (autoScroll && viewport && lastLogId) {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: "auto" });
    }
  }, [autoScroll, lastLogId]);

  // Load older historical logs
  const handleLoadOlderLogs = async () => {
    if (isLoadingMoreLogs) return;
    setIsLoadingMoreLogs(true);
    const nextPage = logsPage + 1;
    try {
      const res = await getBotLogs({ botName, page: nextPage, limit: 50 });
      const items = res.items || [];
      if (items.length > 0) {
        setLogs((prev) => [...items.reverse(), ...prev]);
        setLogsPage(nextPage);
        setHasMoreLogs(
          res.paginationData.currentPage < res.paginationData.totalPage,
        );
      } else {
        setHasMoreLogs(false);
      }
    } catch (_err) {
      toast.error("Gagal memuat log lama");
    } finally {
      setIsLoadingMoreLogs(false);
    }
  };

  // Standby and Restart buttons
  const handleStandbyToggle = async () => {
    const key = "standby";
    setActionLoading((prev) => ({ ...prev, [key]: true }));
    try {
      if (botStatus === "ACTIVE") {
        await sendBotStandby(botName);
        setBotStatus("STANDBY");
        toast.info(`Bot "${botName}" berhasil di standby.`);
      } else {
        await sendBotResume(botName);
        setBotStatus("ACTIVE");
        toast.success(`Bot "${botName}" berhasil diaktifkan kembali.`);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah mode bot",
      );
    } finally {
      setActionLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleRestart = () => {
    showAlertDialog({
      title: "Restart Bot",
      description: (
        <>
          Apakah Anda yakin ingin me-restart bot{" "}
          <span className="font-bold text-foreground">"{botName}"</span>?
        </>
      ),
      confirmText: "Restart",
      onConfirm: async () => {
        const key = "restart";
        setActionLoading((prev) => ({ ...prev, [key]: true }));
        try {
          await sendBotRestart(botName);
          toast.success("Sinyal restart telah dikirim ke bot.");
        } catch (err) {
          toast.error(
            err instanceof Error ? err.message : "Gagal me-restart bot",
          );
        } finally {
          setActionLoading((prev) => ({ ...prev, [key]: false }));
          hideAlertDialog();
        }
      },
    });
  };

  // Add a module
  const handleAddModule = () => {
    if (!newModuleName.trim()) {
      toast.warning("Nama modul harus diisi");
      return;
    }
    if (moduleEdits.some((m) => m.name === newModuleName)) {
      toast.warning("Modul dengan nama ini sudah terdaftar");
      return;
    }

    const schema = configMetadata.modules.find(
      (item) => item.module === newModuleType,
    );
    const initialConfig: Record<string, unknown> = {};
    if (schema) {
      for (const field of schema.fields) {
        if (!isSecretField(field) && field.defaultValue !== undefined) {
          initialConfig[field.key] = field.defaultValue;
        }
      }
    }

    const newModule: ModuleConfig = {
      name: newModuleName,
      module: newModuleType,
      enabled: true,
      ...initialConfig,
    };
    setModuleEdits((prev) => [...prev, newModule]);
    setNewModuleName("");
  };

  // Remove a module
  const handleRemoveModule = (name: string) => {
    setModuleEdits((prev) => prev.filter((m) => m.name !== name));
  };

  const handleUpdateModuleInterval = (
    name: string,
    loopName: string,
    val: number,
  ) => {
    setModuleEdits((prev) =>
      prev.map((m) =>
        m.name === name
          ? {
              ...m,
              loop_intervals: {
                ...(m.loop_intervals ?? {}),
                [loopName]: val,
              },
            }
          : m,
      ),
    );
  };

  // Update a module enabled status
  const handleUpdateModuleEnabled = (name: string, val: boolean) => {
    setModuleEdits((prev) =>
      prev.map((m) => (m.name === name ? { ...m, enabled: val } : m)),
    );
  };

  // Update custom config parameters for a module
  const handleUpdateModuleConfig = (
    moduleName: string,
    key: string,
    val: unknown,
  ) => {
    setModuleEdits((prev) =>
      prev.map((m) => {
        if (m.name === moduleName) {
          return {
            ...m,
            [key]: val,
          };
        }
        return m;
      }),
    );
  };

  // Delete a custom config parameter from a module
  const handleDeleteModuleConfig = (moduleName: string, key: string) => {
    setModuleEdits((prev) =>
      prev.map((m) => {
        if (m.name === moduleName) {
          const newMod = { ...m };
          delete newMod[key];
          return newMod;
        }
        return m;
      }),
    );
  };

  const getSecretKeys = (mod: ModuleConfig) => {
    const schemaFields =
      configMetadata.modules
        .find(({ module }) => module === mod.module)
        ?.fields.filter(isSecretField)
        .map(({ key }) => key) ?? [];
    const configuredFields =
      configMetadata.configuredSecrets.find(
        (entry) => entry.module === mod.module && entry.name === mod.name,
      )?.fields ?? [];
    return new Set([...schemaFields, ...configuredFields]);
  };

  const getCustomKeys = (mod: ModuleConfig) => {
    const defaultKeys = ["name", "module", "loop_intervals", "enabled"];
    const secretKeys = getSecretKeys(mod);
    return Object.keys(mod).filter(
      (key) => !defaultKeys.includes(key) && !secretKeys.has(key),
    );
  };

  const isConfiguredSecret = (mod: ModuleConfig, key: string) =>
    configMetadata.configuredSecrets.some(
      (entry) =>
        entry.module === mod.module &&
        entry.name === mod.name &&
        entry.fields.includes(key),
    );

  const renderSchemaField = (mod: ModuleConfig, field: FieldSchema) => {
    const key = field.key;
    const value = mod[key];
    const configured = isConfiguredSecret(mod, key);
    const secret = isSecretField(field) || configured;

    if (secret) {
      return (
        <div key={key} className="space-y-1">
          <div className="flex items-center gap-2">
            <Label className="text-[10px] text-muted-foreground">
              {field.label}
            </Label>
            {configured && (
              <Badge variant="secondary" className="text-[9px]">
                Terkonfigurasi
              </Badge>
            )}
          </div>
          <Input
            type="password"
            value={value !== undefined ? String(value) : ""}
            onChange={(event) =>
              handleUpdateModuleConfig(mod.name, key, event.target.value)
            }
            autoComplete="new-password"
            placeholder={
              configured
                ? "Kosongkan untuk mempertahankan secret tersimpan"
                : field.required
                  ? "Wajib diisi"
                  : undefined
            }
            className="h-8 text-xs font-mono"
          />
        </div>
      );
    }

    switch (field.type) {
      case "text":
      case "password":
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">
              {field.label}
            </Label>
            <Input
              type="text"
              value={value !== undefined ? String(value) : ""}
              onChange={(e) =>
                handleUpdateModuleConfig(mod.name, key, e.target.value)
              }
              className="h-8 text-xs font-mono"
            />
          </div>
        );

      case "textarea":
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">
              {field.label}
            </Label>
            <textarea
              value={value !== undefined ? String(value) : ""}
              onChange={(e) =>
                handleUpdateModuleConfig(mod.name, key, e.target.value)
              }
              className="w-full min-h-[60px] bg-background border border-border/40 rounded-md p-2 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        );

      case "number":
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">
              {field.label}
            </Label>
            <Input
              type="number"
              value={value !== undefined ? String(value) : ""}
              onChange={(e) =>
                handleUpdateModuleConfig(
                  mod.name,
                  key,
                  e.target.value !== "" ? Number(e.target.value) : undefined,
                )
              }
              className="h-8 text-xs font-mono"
            />
          </div>
        );

      case "boolean":
        return (
          <div key={key} className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              id={`${mod.name}-${key}`}
              checked={value === true}
              onChange={(e) =>
                handleUpdateModuleConfig(mod.name, key, e.target.checked)
              }
              className="size-3.5 rounded border-border"
            />
            <Label
              htmlFor={`${mod.name}-${key}`}
              className="text-xs text-foreground cursor-pointer select-none"
            >
              {field.label}
            </Label>
          </div>
        );

      case "select":
        return (
          <div key={key} className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">
              {field.label}
            </Label>
            <Select
              value={value !== undefined ? String(value) : ""}
              onValueChange={(val) =>
                handleUpdateModuleConfig(mod.name, key, val)
              }
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Pilih..." />
              </SelectTrigger>
              <SelectContent>
                {(field.options || []).map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    className="text-xs"
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );

      case "array":
        return (
          <div key={key} className="space-y-2">
            <div className="flex justify-between items-center">
              <Label className="text-[10px] text-muted-foreground font-bold">
                {field.label}
              </Label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const currentArray = (value as string[]) || [];
                  handleUpdateModuleConfig(mod.name, key, [
                    ...currentArray,
                    "",
                  ]);
                }}
                className="h-5 px-2 text-[9px] cursor-pointer"
              >
                <Plus className="size-3 mr-1" /> Tambah
              </Button>
            </div>
            <div className="space-y-1.5 pl-2 border-l border-border/30">
              {((value as string[]) || []).map((item, index) => (
                <div key={index} className="flex gap-2 items-start">
                  <textarea
                    value={item || ""}
                    onChange={(e) => {
                      const currentArray = [...((value as string[]) || [])];
                      currentArray[index] = e.target.value;
                      handleUpdateModuleConfig(mod.name, key, currentArray);
                    }}
                    placeholder={`Item #${index + 1}...`}
                    className="flex-1 min-h-[40px] bg-background border border-border/40 rounded-md p-2 text-xs font-mono text-foreground focus:outline-none"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const currentArray = ((value as string[]) || []).filter(
                        (_, idx) => idx !== index,
                      );
                      handleUpdateModuleConfig(mod.name, key, currentArray);
                    }}
                    className="size-7 text-destructive/60 hover:text-destructive hover:bg-destructive/10 cursor-pointer shrink-0 mt-1"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
              {(!value || (value as string[]).length === 0) && (
                <span className="text-[9px] text-muted-foreground italic block">
                  Belum ada item yang ditambahkan.
                </span>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const renderFallbackEditor = (mod: ModuleConfig) => {
    return (
      <div className="space-y-2 pt-2 border-t border-border/20 mt-1">
        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide block">
          Custom Config (Fallback)
        </span>
        {getCustomKeys(mod).map((key) => {
          const val = mod[key];
          return (
            <div key={key} className="flex items-center gap-2">
              <Label
                className="text-[9px] text-foreground font-mono shrink-0 w-24 truncate"
                title={key}
              >
                {key}:
              </Label>
              <Input
                type={typeof val === "number" ? "number" : "text"}
                value={String(val ?? "")}
                onChange={(e) => {
                  const rawVal = e.target.value;
                  let parsedVal: unknown = rawVal;
                  if (typeof val === "number") {
                    parsedVal = Number(rawVal);
                  } else if (
                    val === true ||
                    val === false ||
                    rawVal === "true" ||
                    rawVal === "false"
                  ) {
                    if (rawVal === "true") parsedVal = true;
                    else if (rawVal === "false") parsedVal = false;
                  }
                  handleUpdateModuleConfig(mod.name, key, parsedVal);
                }}
                className="h-7 text-xs font-mono px-2 flex-1"
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDeleteModuleConfig(mod.name, key)}
                className="size-7 text-destructive/60 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
              >
                <Trash2 className="size-3" />
              </Button>
            </div>
          );
        })}

        <div className="flex gap-1.5 items-center pt-1.5 mt-1.5 border-t border-dashed border-border/20">
          <Input
            placeholder="Key..."
            id={`new-key-${mod.name}`}
            className="h-6 text-[10px] px-1.5 flex-1"
          />
          <Input
            placeholder="Value..."
            id={`new-val-${mod.name}`}
            className="h-6 text-[10px] px-1.5 flex-1"
          />
          <Button
            size="sm"
            onClick={() => {
              const keyEl = document.getElementById(
                `new-key-${mod.name}`,
              ) as HTMLInputElement;
              const valEl = document.getElementById(
                `new-val-${mod.name}`,
              ) as HTMLInputElement;
              if (keyEl && valEl) {
                const key = keyEl.value.trim();
                const val = valEl.value.trim();
                if (key && val) {
                  if (getSecretKeys(mod).has(key)) {
                    toast.warning(
                      "Field secret hanya dapat diubah melalui input password",
                    );
                    return;
                  }
                  let parsedVal: unknown = val;
                  if (!Number.isNaN(Number(val))) {
                    parsedVal = Number(val);
                  } else if (val.toLowerCase() === "true") {
                    parsedVal = true;
                  } else if (val.toLowerCase() === "false") {
                    parsedVal = false;
                  }
                  handleUpdateModuleConfig(mod.name, key, parsedVal);
                  keyEl.value = "";
                  valEl.value = "";
                } else {
                  toast.warning("Nama key dan nilai harus diisi");
                }
              }
            }}
            className="h-6 px-2 text-[9px] cursor-pointer"
          >
            Tambah
          </Button>
        </div>
      </div>
    );
  };

  const handleLoadConfig = () => {
    if (isLoadingConfig) return;
    if (!isWsConnected) {
      toast.error("WebSocket belum terhubung");
      return;
    }

    const requestId = crypto.randomUUID();
    setIsLoadingConfig(true);
    configRequestIdRef.current = requestId;
    if (configRequestTimeoutRef.current) {
      clearTimeout(configRequestTimeoutRef.current);
      configRequestTimeoutRef.current = null;
    }
    if (!send("bot:config-request", { botName, requestId })) {
      configRequestIdRef.current = null;
      setIsLoadingConfig(false);
      toast.error("Gagal mengirim permintaan konfigurasi");
      return;
    }
    configRequestTimeoutRef.current = setTimeout(() => {
      if (configRequestIdRef.current !== requestId) return;
      setIsLoadingConfig(false);
      configRequestIdRef.current = null;
      configRequestTimeoutRef.current = null;
      toast.error("Bot tidak merespons permintaan konfigurasi");
    }, 10_000);
  };

  // Save Config and Push via WS
  const handleSaveConfig = () => {
    if (!config || isSavingConfig) return;
    if (moduleEdits.length === 0) {
      toast.warning("Harus ada minimal satu modul yang terkonfigurasi!");
      return;
    }

    if (!isWsConnected) {
      toast.error("WebSocket belum terhubung");
      return;
    }

    let updatedConfig: AppConfig;
    try {
      updatedConfig = buildSecretSafeConfig(
        config,
        moduleEdits,
        configMetadata,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Konfigurasi secret tidak valid",
      );
      return;
    }

    const requestId = crypto.randomUUID();
    setIsSavingConfig(true);
    configUpdateRequestIdRef.current = requestId;
    if (
      !send("bot:config-update", {
        botName,
        requestId,
        config: updatedConfig,
      })
    ) {
      configUpdateRequestIdRef.current = null;
      setIsSavingConfig(false);
      toast.error("Gagal mengirim pembaruan konfigurasi");
      return;
    }

    const lifecycleTimeout =
      Math.max(config.app.task_timeout_ms, updatedConfig.app.task_timeout_ms) +
      60_000;
    configUpdateTimeoutRef.current = setTimeout(() => {
      if (configUpdateRequestIdRef.current !== requestId) return;
      configUpdateRequestIdRef.current = null;
      configUpdateTimeoutRef.current = null;
      setIsSavingConfig(false);
      toast.error(
        "Waktu tunggu habis. Hasil penerapan konfigurasi belum diketahui.",
      );
    }, lifecycleTimeout);
  };

  const getLogLevelColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case "error":
        return "text-red-400 font-bold";
      case "warn":
        return "text-amber-400 font-semibold";
      case "info":
        return "text-green-400";
      default:
        return "text-slate-300";
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center border-b border-border/30 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="cursor-pointer"
          >
            <Link to="/bot">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Bot className="size-5.5 text-primary" />
              Detail Bot: {botName}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge
                className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                  botStatus === "ACTIVE"
                    ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                    : botStatus === "STANDBY"
                      ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                      : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                }`}
              >
                {botStatus}
              </Badge>
              <span className="text-[10px] text-muted-foreground font-mono">
                WS Status: {isWsConnected ? "CONNECTED" : "OFFLINE"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant={botStatus === "ACTIVE" ? "secondary" : "default"}
            size="sm"
            onClick={handleStandbyToggle}
            disabled={actionLoading.standby || botStatus === "OFFLINE"}
            className="flex-1 sm:flex-none text-xs cursor-pointer h-9 px-4"
          >
            <Power className="size-3.5 mr-1.5" />
            {botStatus === "ACTIVE" ? "Set Standby" : "Resume Bot"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRestart}
            disabled={actionLoading.restart || botStatus === "OFFLINE"}
            className="flex-1 sm:flex-none text-xs cursor-pointer h-9 px-4 border-destructive/20 text-destructive hover:bg-destructive/5 hover:border-destructive/40"
          >
            <RefreshCw className="size-3.5 mr-1.5" />
            Restart
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 border-b border-border/30 pb-2">
        {(
          [
            ["console", "Console"],
            ["konfigurasi", "Konfigurasi"],
            ["tindakan", "Tindakan"],
          ] as Array<[BotTab, string]>
        ).map(([tab, label]) => (
          <Button
            key={tab}
            variant={activeTab === tab ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab(tab)}
            className="text-xs h-8 px-4 cursor-pointer"
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Main Panels (Ordered Vertically) */}
      <div className="flex flex-col gap-6">
        {activeTab === "console" && (
          <>
            {/* Live Terminal Console (Top Card) */}
            <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-md flex flex-col">
              <CardHeader className="pb-3 border-b border-border/30 flex flex-row justify-between items-center space-y-0">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                    <Terminal className="size-4 text-primary" />
                    Live Terminal Console
                  </CardTitle>
                  <CardDescription className="text-[10px]">
                    Log real-time bot automasi.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setLogs([])}
                    className="text-[10px] h-7 px-2 cursor-pointer text-muted-foreground"
                  >
                    Clear Console
                  </Button>
                  <Button
                    variant={autoScroll ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setAutoScroll(!autoScroll)}
                    className="text-[10px] h-7 px-2 cursor-pointer text-muted-foreground"
                  >
                    Auto Scroll: {autoScroll ? "ON" : "OFF"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 bg-slate-950 text-slate-200 font-mono text-[11px] flex flex-col h-[400px]">
                <div className="flex justify-center mb-2">
                  {hasMoreLogs && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleLoadOlderLogs}
                      disabled={isLoadingMoreLogs}
                      className="h-6 px-3 text-[9px] border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-slate-200 cursor-pointer"
                    >
                      {isLoadingMoreLogs
                        ? "Memuat..."
                        : "↑ Muat Log Sebelumnya"}
                    </Button>
                  )}
                </div>

                <ScrollArea
                  className="h-[330px] pr-2"
                  viewportRef={terminalViewportRef}
                >
                  <div className="space-y-1.5">
                    {logs.length > 0 ? (
                      logs.map((log) => (
                        <div key={log.id} className="leading-relaxed break-all">
                          <span className="text-slate-500 mr-2">
                            [
                            {formatDateIdStandard(log.created_at) ||
                              "waktu tidak tersedia"}
                            ]
                          </span>
                          <span
                            className={`${getLogLevelColor(log.level)} mr-2 uppercase`}
                          >
                            [{log.level}]
                          </span>
                          <span className="text-slate-100">{log.message}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-slate-500 italic py-10">
                        Tidak ada aktivitas log terekam
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === "konfigurasi" && (
          <>
            {/* GUI Config Editor (Bottom Card) */}
            <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur-md flex flex-col">
              <CardHeader className="pb-3 border-b border-border/30">
                <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                  <Settings className="size-4 text-primary" />
                  Panel Konfigurasi
                </CardTitle>
                <CardDescription className="text-[10px]">
                  Editor GUI modul automasi. Nilai secret tersimpan tidak pernah
                  ditampilkan.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-4 space-y-5 flex-1">
                {config ? (
                  <>
                    {/* Read only info block */}
                    <div className="bg-amber-500/5 border border-amber-500/10 rounded-lg p-3 text-[10px] text-amber-500 flex items-start gap-2">
                      <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
                      <p>
                        Nama bot, alamat endpoint API, dan kredensial
                        autentikasi dikunci (Read-Only) secara sistem demi
                        keselamatan sambungan.
                      </p>
                    </div>

                    {/* Read Only App Settings */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                        General (Read-Only)
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[10px] text-muted-foreground">
                            Nama Bot
                          </Label>
                          <Input
                            value={config.app?.name || botName}
                            disabled
                            className="h-8 text-xs font-mono bg-muted/30"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] text-muted-foreground">
                            Mode Headless
                          </Label>
                          <Input
                            value={String(config.app?.headless ?? true)}
                            disabled
                            className="h-8 text-xs font-mono bg-muted/30"
                          />
                        </div>
                      </div>
                    </div>

                    <Separator className="border-border/30" />

                    {/* Modules Editor */}
                    <div className="space-y-4">
                      <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider flex justify-between items-center">
                        Daftar Modul
                        <Badge variant="outline" className="text-[9px]">
                          {moduleEdits.length} Modul
                        </Badge>
                      </h3>

                      {/* Modules List */}
                      <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                        {moduleEdits.map((mod) => {
                          const schema = configMetadata.modules.find(
                            (s) => s.module === mod.module,
                          );

                          return (
                            <div
                              key={mod.name}
                              className="border border-border/40 bg-muted/10 rounded-lg p-4 space-y-4 flex flex-col justify-between"
                            >
                              <div className="flex justify-between items-start">
                                <div>
                                  <span className="text-xs font-bold text-foreground">
                                    {mod.name}
                                  </span>
                                  <span className="text-[9px] text-muted-foreground block font-mono">
                                    Type: {mod.module}
                                  </span>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleRemoveModule(mod.name)}
                                  className="size-7 text-destructive hover:bg-destructive/10 cursor-pointer"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>

                              {/* Module enabled & named loop interval controls */}
                              <div className="flex flex-wrap items-center gap-4 py-1.5 px-3 bg-background/40 border border-border/20 rounded-md">
                                {schema?.loops?.map((loop) => (
                                  <div
                                    key={loop.name}
                                    className="flex items-center gap-2"
                                  >
                                    <Label className="text-[10px] text-muted-foreground whitespace-nowrap">
                                      {loop.label} (ms):
                                    </Label>
                                    <Input
                                      type="number"
                                      min={100}
                                      max={86_400_000}
                                      value={
                                        mod.loop_intervals?.[loop.name] ??
                                        loop.defaultIntervalMs
                                      }
                                      onChange={(e) =>
                                        handleUpdateModuleInterval(
                                          mod.name,
                                          loop.name,
                                          Number(e.target.value),
                                        )
                                      }
                                      className="h-7 text-xs font-mono px-2 w-24"
                                    />
                                  </div>
                                ))}
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="checkbox"
                                    id={`enabled-${mod.name}`}
                                    checked={mod.enabled !== false}
                                    onChange={(e) =>
                                      handleUpdateModuleEnabled(
                                        mod.name,
                                        e.target.checked,
                                      )
                                    }
                                    className="size-3.5 rounded border-border cursor-pointer"
                                  />
                                  <Label
                                    htmlFor={`enabled-${mod.name}`}
                                    className="text-[10px] text-muted-foreground cursor-pointer select-none"
                                  >
                                    Enabled (Aktifkan Modul)
                                  </Label>
                                </div>
                              </div>

                              {/* Dynamic Schema-based or Fallback Editor Fields */}
                              <div className="space-y-4 pt-2 border-t border-border/20 mt-1">
                                {schema
                                  ? schema.fields.map((field) =>
                                      renderSchemaField(mod, field),
                                    )
                                  : renderFallbackEditor(mod)}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Add New Module Form */}
                      <div className="border border-dashed border-border/60 bg-muted/5 rounded-lg p-3 space-y-3">
                        <span className="text-[11px] font-semibold text-foreground/80 block">
                          Tambah Modul Baru
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">
                              Nama Modul
                            </Label>
                            <Input
                              placeholder="e.g. Shopee 1"
                              value={newModuleName}
                              onChange={(e) => setNewModuleName(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">
                              Tipe Modul
                            </Label>
                            <Select
                              value={newModuleType}
                              onValueChange={setNewModuleType}
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="Pilih tipe..." />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem
                                  value="shopee-order"
                                  className="text-xs"
                                >
                                  Shopee Order
                                </SelectItem>
                                <SelectItem value="netflix" className="text-xs">
                                  Netflix
                                </SelectItem>
                                <SelectItem
                                  value="shopee-subaccount"
                                  className="text-xs"
                                >
                                  Shopee Subaccount
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="flex justify-end items-center gap-2">
                          <Button
                            size="sm"
                            onClick={handleAddModule}
                            className="h-7.5 text-[10px] cursor-pointer"
                          >
                            <Plus className="size-3 mr-1" /> Add
                          </Button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-20 text-xs text-muted-foreground italic flex flex-col items-center gap-2">
                    <Settings className="size-8 text-muted-foreground/40" />
                    Konfigurasi belum dimuat. Klik tombol Muat Config saat
                    diperlukan.
                  </div>
                )}
              </CardContent>

              <CardFooter className="border-t border-border/30 p-4 bg-muted/5 flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLoadConfig}
                  disabled={!isWsConnected || isLoadingConfig || isSavingConfig}
                  className="text-xs cursor-pointer h-9 px-4"
                >
                  {isLoadingConfig
                    ? "Memuat..."
                    : config
                      ? "Muat Ulang Config"
                      : "Muat Config"}
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleSaveConfig}
                  disabled={!config || isSavingConfig || isLoadingConfig}
                  className="text-xs cursor-pointer h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/95"
                >
                  {isSavingConfig ? (
                    <>
                      <RefreshCw className="size-3.5 mr-1.5 animate-spin" />
                      Menerapkan...
                    </>
                  ) : (
                    <>
                      <Save className="size-3.5 mr-1.5" />
                      Simpan & Terapkan
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </>
        )}

        {activeTab === "tindakan" && (
          <AttentionTab
            botName={botName}
            botStatus={botStatus}
            requestId={search.request}
          />
        )}
      </div>
    </div>
  );
}
