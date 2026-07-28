export interface AppConfig {
  app: {
    name: string;
    max_concurrent_tasks: number;
    task_timeout_ms: number;
    headless?: boolean;
    default_loop_interval?: number;
    api_url: string;
    browser_recycle_interval_minutes?: number;
    circuit_breaker_threshold?: number;
    circuit_breaker_reset_ms?: number;
  };
  api: {
    api_key: string;
  };
  connector: {
    enabled: boolean;
  };
  logger: {
    level: string;
  };
  modules: ModuleConfig[];
}

export interface ModuleConfig {
  module: string;
  name: string;
  loop_interval?: number;
  enabled?: boolean;
  [key: string]: unknown;
}

export type FieldType =
  | "text"
  | "password"
  | "textarea"
  | "boolean"
  | "number"
  | "array"
  | "select";

export interface FieldSchema {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  secret?: boolean;
  options?: Array<{ value: string; label: string }>;
  defaultValue?: unknown;
}

export interface ModuleSchema {
  module: string;
  fields: FieldSchema[];
}

export interface ConfiguredSecrets {
  module: string;
  name: string;
  fields: string[];
}

export interface ConfigMetadata {
  modules: ModuleSchema[];
  configuredSecrets: ConfiguredSecrets[];
}
