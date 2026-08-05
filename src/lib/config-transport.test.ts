import { describe, expect, it } from "vitest";
import type {
  AppConfig,
  ConfigMetadata,
  ModuleConfig,
} from "@/types/config.type";
import { buildSecretSafeConfig, decodeConfigResult } from "./config-transport";

const metadata: ConfigMetadata = {
  modules: [
    {
      module: "example",
      loops: [
        {
          name: "discovery",
          label: "Discovery",
          defaultIntervalMs: 10_000,
        },
      ],
      fields: [
        { key: "username", label: "Username", type: "text" },
        {
          key: "password",
          label: "Password",
          type: "password",
          required: true,
          secret: true,
        },
      ],
    },
  ],
  configuredSecrets: [
    { module: "example", name: "existing", fields: ["password"] },
  ],
};

function makeConfig(modules: ModuleConfig[] = []): AppConfig {
  return {
    app: {
      name: "bot-a",
      max_concurrent_tasks: 1,
      task_timeout_ms: 1_000,
      api_url: "https://example.test",
    },
    api: { api_key: "must-not-leak" },
    connector: { enabled: true },
    logger: { level: "info" },
    modules,
  };
}

describe("decodeConfigResult", () => {
  it("decodes a JSON-encoded response and strips returned secrets", () => {
    const result = decodeConfigResult(
      {
        botName: "bot-a",
        requestId: "request-a",
        status: "success",
        response: JSON.stringify({
          requestId: "request-a",
          status: "success",
          config: makeConfig([
            {
              module: "example",
              name: "existing",
              username: "user",
              password: "secret",
            },
          ]),
          metadata,
        }),
      },
      { botName: "bot-a", requestId: "request-a" },
    );

    expect(result?.status).toBe("success");
    if (!result || result.status !== "success") return;
    expect(result.config.api.api_key).toBe("");
    expect(result.config.modules[0]).not.toHaveProperty("password");
    expect(result.metadata.modules[0].loops).toEqual(metadata.modules[0].loops);
  });

  it("ignores results for another request", () => {
    expect(
      decodeConfigResult(
        {
          botName: "bot-a",
          requestId: "other-request",
          status: "error",
        },
        { botName: "bot-a", requestId: "request-a" },
      ),
    ).toBeNull();
  });

  it("returns API and bot errors and rejects malformed matching responses", () => {
    expect(
      decodeConfigResult(
        {
          botName: "bot-a",
          requestId: "request-a",
          status: "error",
          message: "bot is offline",
        },
        { botName: "bot-a", requestId: "request-a" },
      ),
    ).toEqual({ status: "error", message: "bot is offline" });

    expect(
      decodeConfigResult(
        {
          botName: "bot-a",
          requestId: "request-a",
          status: "success",
          response: {
            requestId: "request-a",
            status: "error",
            message: "invalid config",
          },
        },
        { botName: "bot-a", requestId: "request-a" },
      ),
    ).toEqual({ status: "error", message: "invalid config" });

    expect(() =>
      decodeConfigResult(
        {
          botName: "bot-a",
          requestId: "request-a",
          status: "success",
          response: "not-json",
        },
        { botName: "bot-a", requestId: "request-a" },
      ),
    ).toThrow(/valid JSON/);
  });
});

describe("buildSecretSafeConfig", () => {
  it("omits untouched and cleared existing secrets", () => {
    const config = makeConfig([
      { module: "example", name: "existing", username: "user" },
    ]);

    expect(
      buildSecretSafeConfig(config, config.modules, metadata),
    ).toMatchObject({ api: { api_key: "" } });
    expect(
      buildSecretSafeConfig(config, config.modules, metadata).modules[0],
    ).not.toHaveProperty("password");
    expect(
      buildSecretSafeConfig(
        config,
        [{ ...config.modules[0], password: "" }],
        metadata,
      ).modules[0],
    ).not.toHaveProperty("password");
  });

  it("includes a replacement secret and requires one for a new module", () => {
    const config = makeConfig([
      { module: "example", name: "existing", username: "user" },
    ]);
    expect(
      buildSecretSafeConfig(
        config,
        [{ ...config.modules[0], password: "replacement" }],
        metadata,
      ).modules[0],
    ).toHaveProperty("password", "replacement");

    expect(() =>
      buildSecretSafeConfig(
        config,
        [
          ...config.modules,
          { module: "example", name: "new", username: "new-user" },
        ],
        metadata,
      ),
    ).toThrow(/new\.password/);
  });
});
