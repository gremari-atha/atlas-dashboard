import type {
  AppConfig,
  ConfigMetadata,
  ConfiguredSecrets,
  FieldSchema,
  ModuleConfig,
  ModuleSchema,
} from "@/types/config.type";

export interface ConfigResultIdentity {
  botName: string;
  requestId: string;
}

export type DecodedConfigResult =
  | {
      status: "success";
      config: AppConfig;
      metadata: ConfigMetadata;
    }
  | { status: "error"; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function decodeJsonRepresentation(value: unknown): unknown {
  let decoded = value;
  for (let attempt = 0; attempt < 3 && typeof decoded === "string"; attempt++) {
    try {
      decoded = JSON.parse(decoded);
    } catch {
      throw new Error("Config result response is not valid JSON");
    }
  }
  return decoded;
}

function parseStatus(value: unknown): "success" | "error" | null {
  if (typeof value !== "string") return null;
  const status = value.toLowerCase();
  return status === "success" || status === "error" ? status : null;
}

function parseFieldSchema(value: unknown): FieldSchema | null {
  if (!isRecord(value)) return null;
  const allowedTypes = new Set([
    "text",
    "password",
    "textarea",
    "boolean",
    "number",
    "array",
    "select",
  ]);
  if (
    typeof value.key !== "string" ||
    typeof value.label !== "string" ||
    typeof value.type !== "string" ||
    !allowedTypes.has(value.type)
  ) {
    return null;
  }
  if (
    (value.required !== undefined && typeof value.required !== "boolean") ||
    (value.secret !== undefined && typeof value.secret !== "boolean") ||
    (value.options !== undefined &&
      (!Array.isArray(value.options) ||
        value.options.some(
          (option) =>
            !isRecord(option) ||
            typeof option.value !== "string" ||
            typeof option.label !== "string",
        )))
  ) {
    return null;
  }

  const field: FieldSchema = {
    key: value.key,
    label: value.label,
    type: value.type as FieldSchema["type"],
  };
  if (typeof value.required === "boolean") field.required = value.required;
  if (typeof value.secret === "boolean") field.secret = value.secret;
  if (Array.isArray(value.options)) {
    field.options = value.options.map((option) => ({
      value: (option as Record<string, unknown>).value as string,
      label: (option as Record<string, unknown>).label as string,
    }));
  }
  if (value.defaultValue !== undefined && !isSecretField(field)) {
    field.defaultValue = structuredClone(value.defaultValue);
  }
  return field;
}

function parseMetadata(value: unknown): ConfigMetadata | null {
  if (
    !isRecord(value) ||
    !Array.isArray(value.modules) ||
    !Array.isArray(value.configuredSecrets)
  ) {
    return null;
  }

  const modules: ModuleSchema[] = [];
  for (const candidate of value.modules) {
    if (
      !isRecord(candidate) ||
      typeof candidate.module !== "string" ||
      !Array.isArray(candidate.fields)
    ) {
      return null;
    }
    const fields = candidate.fields.map(parseFieldSchema);
    if (fields.some((field) => field === null)) return null;
    let loops: ModuleSchema["loops"];
    if (candidate.loops !== undefined) {
      if (!Array.isArray(candidate.loops)) return null;
      loops = [];
      for (const loop of candidate.loops) {
        if (
          !isRecord(loop) ||
          typeof loop.name !== "string" ||
          typeof loop.label !== "string" ||
          typeof loop.defaultIntervalMs !== "number"
        ) {
          return null;
        }
        loops.push({
          name: loop.name,
          label: loop.label,
          defaultIntervalMs: loop.defaultIntervalMs,
        });
      }
    }
    modules.push({
      module: candidate.module,
      fields: fields as FieldSchema[],
      loops,
    });
  }

  const configuredSecrets: ConfiguredSecrets[] = [];
  for (const candidate of value.configuredSecrets) {
    if (
      !isRecord(candidate) ||
      typeof candidate.module !== "string" ||
      typeof candidate.name !== "string" ||
      !Array.isArray(candidate.fields) ||
      candidate.fields.some((field) => typeof field !== "string")
    ) {
      return null;
    }
    configuredSecrets.push({
      module: candidate.module,
      name: candidate.name,
      fields: candidate.fields as string[],
    });
  }

  return { modules, configuredSecrets };
}

function parseConfig(value: unknown): AppConfig | null {
  if (
    !isRecord(value) ||
    !isRecord(value.app) ||
    !isRecord(value.api) ||
    !isRecord(value.connector) ||
    !isRecord(value.logger) ||
    !Array.isArray(value.modules) ||
    value.modules.some(
      (module) =>
        !isRecord(module) ||
        typeof module.module !== "string" ||
        typeof module.name !== "string",
    )
  ) {
    return null;
  }
  return structuredClone(value) as unknown as AppConfig;
}

function configuredSecretFields(
  metadata: ConfigMetadata,
  module: Pick<ModuleConfig, "module" | "name">,
): string[] {
  return (
    metadata.configuredSecrets.find(
      (entry) => entry.module === module.module && entry.name === module.name,
    )?.fields ?? []
  );
}

export function isSecretField(field: FieldSchema): boolean {
  return field.secret === true || field.type === "password";
}

export function sanitizeTransportConfig(
  config: AppConfig,
  metadata: ConfigMetadata,
): AppConfig {
  const sanitized = structuredClone(config);
  sanitized.api.api_key = "";

  for (const moduleConfig of sanitized.modules) {
    const schemaSecrets =
      metadata.modules
        .find(({ module }) => module === moduleConfig.module)
        ?.fields.filter(isSecretField)
        .map(({ key }) => key) ?? [];
    for (const key of new Set([
      ...schemaSecrets,
      ...configuredSecretFields(metadata, moduleConfig),
    ])) {
      delete moduleConfig[key];
    }
  }
  return sanitized;
}

export function decodeConfigResult(
  value: unknown,
  expected: ConfigResultIdentity,
): DecodedConfigResult | null {
  if (!isRecord(value)) return null;
  if (
    value.botName !== expected.botName ||
    value.requestId !== expected.requestId
  ) {
    return null;
  }

  const outerStatus = parseStatus(value.status);
  if (!outerStatus) throw new Error("Config result has an invalid API status");
  if (outerStatus === "error") {
    return {
      status: "error",
      message:
        typeof value.message === "string"
          ? value.message
          : "Config request was rejected by the API",
    };
  }

  const response = decodeJsonRepresentation(value.response);
  if (!isRecord(response)) {
    throw new Error("Config result response must be an object");
  }
  if (response.requestId !== expected.requestId) {
    throw new Error("Config result contains a mismatched bot request ID");
  }

  const botStatus =
    response.status === undefined ? "success" : parseStatus(response.status);
  if (!botStatus) throw new Error("Config result has an invalid bot status");
  if (botStatus === "error") {
    return {
      status: "error",
      message:
        typeof response.message === "string"
          ? response.message
          : "Bot failed to process the config request",
    };
  }

  const config = parseConfig(response.config);
  const metadata = parseMetadata(response.metadata);
  if (!config || !metadata) {
    throw new Error("Config result payload is malformed");
  }
  return {
    status: "success",
    config: sanitizeTransportConfig(config, metadata),
    metadata,
  };
}

function hasSecretValue(value: unknown): boolean {
  return typeof value === "string" ? value.length > 0 : value != null;
}

export function buildSecretSafeConfig(
  config: AppConfig,
  moduleEdits: ModuleConfig[],
  metadata: ConfigMetadata,
): AppConfig {
  const modules = structuredClone(moduleEdits);

  for (const moduleConfig of modules) {
    const schema = metadata.modules.find(
      ({ module }) => module === moduleConfig.module,
    );
    const configured = new Set(configuredSecretFields(metadata, moduleConfig));
    const secretFields =
      schema?.fields.filter(
        (field) => isSecretField(field) || configured.has(field.key),
      ) ?? [];

    for (const field of secretFields) {
      const value = moduleConfig[field.key];
      if (!hasSecretValue(value)) {
        delete moduleConfig[field.key];
        if (field.required && !configured.has(field.key)) {
          throw new Error(
            `Secret wajib ${moduleConfig.name}.${field.key} harus diisi`,
          );
        }
      }
    }

    for (const key of configured) {
      if (
        !secretFields.some((field) => field.key === key) ||
        !hasSecretValue(moduleConfig[key])
      ) {
        delete moduleConfig[key];
      }
    }
  }

  const safeConfig = structuredClone(config);
  safeConfig.api.api_key = "";
  safeConfig.modules = modules;
  return safeConfig;
}
