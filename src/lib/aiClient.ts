import { AiProvider, AiSettings, DEFAULT_AI_SETTINGS, ServerAiStatus } from "../types/ai";
import { runBrowserDirectEndpoint } from "./browserAi";

const SETTINGS_KEY = "citycure_studio_ai_settings_v2";

let runtimeMode: "server" | "browser" = "browser";

export function getRuntimeMode(): "server" | "browser" {
  return runtimeMode;
}

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      textProvider: parsed.textProvider === "openai" ? "openai" : "google",
      imageProvider: parsed.imageProvider === "openai" ? "openai" : "google",
      google: {
        ...DEFAULT_AI_SETTINGS.google,
        ...(parsed.google || {}),
      },
      openai: {
        ...DEFAULT_AI_SETTINGS.openai,
        ...(parsed.openai || {}),
      },
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAiSettings(settings: AiSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function fetchServerAiStatus(): Promise<{ status: ServerAiStatus | null; mode: "server" | "browser" }> {
  try {
    const resp = await fetch("/api/ai/status", { headers: { Accept: "application/json" } });
    const ct = resp.headers.get("content-type") || "";
    if (!resp.ok || !ct.includes("application/json")) {
      runtimeMode = "browser";
      return { status: null, mode: "browser" };
    }
    const status = (await resp.json()) as ServerAiStatus;
    runtimeMode = "server";
    return { status, mode: "server" };
  } catch {
    runtimeMode = "browser";
    return { status: null, mode: "browser" };
  }
}

export async function postAi<T = any>(endpoint: string, payload: Record<string, any>, settings: AiSettings): Promise<T> {
  if (runtimeMode === "browser") {
    return runBrowserDirectEndpoint(endpoint, payload, settings) as Promise<T>;
  }

  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, aiConfig: settings }),
    });
    const ct = resp.headers.get("content-type") || "";
    if (resp.status === 404 || !ct.includes("application/json")) {
      runtimeMode = "browser";
      return runBrowserDirectEndpoint(endpoint, payload, settings) as Promise<T>;
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data?.error || `Request failed (${resp.status})`);
    }
    return data as T;
  } catch (err: any) {
    if (err instanceof TypeError) {
      runtimeMode = "browser";
      return runBrowserDirectEndpoint(endpoint, payload, settings) as Promise<T>;
    }
    throw err;
  }
}

export async function testAiProvider(
  provider: AiProvider,
  settings: AiSettings,
  lang: "zh" | "en" = "zh"
): Promise<{ ok: boolean; provider: AiProvider; model: string; latencyMs: number; message: string }> {
  if (runtimeMode === "browser") {
    return runBrowserDirectEndpoint("/api/ai/test", { provider, lang }, settings);
  }
  try {
    const resp = await fetch("/api/ai/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, lang, aiConfig: settings }),
    });
    const ct = resp.headers.get("content-type") || "";
    if (!ct.includes("application/json")) {
      runtimeMode = "browser";
      return runBrowserDirectEndpoint("/api/ai/test", { provider, lang }, settings);
    }
    return resp.json();
  } catch {
    runtimeMode = "browser";
    return runBrowserDirectEndpoint("/api/ai/test", { provider, lang }, settings);
  }
}
