import React, { useState } from "react";
import {
  X,
  Key,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Server,
  Globe,
  Sparkles,
  Image as ImageIcon,
  MessageSquareText,
} from "lucide-react";
import {
  AiProvider,
  AiSettings,
  GOOGLE_IMAGE_MODELS,
  GOOGLE_TEXT_MODELS,
  OPENAI_IMAGE_MODELS,
  OPENAI_TEXT_MODELS,
  ServerAiStatus,
} from "../types/ai";
import { testAiProvider } from "../lib/aiClient";
import { Lang, UI_TEXT } from "../i18n";

interface Props {
  open: boolean;
  lang: Lang;
  runtimeMode: "server" | "browser";
  settings: AiSettings;
  serverStatus: ServerAiStatus | null;
  onSave: (next: AiSettings) => void;
  onClose: () => void;
}

export function ApiSettingsModal({ open, lang, runtimeMode, settings, serverStatus, onSave, onClose }: Props) {
  const t = UI_TEXT[lang];
  const [draft, setDraft] = useState<AiSettings>(settings);
  const [showGoogleKey, setShowGoogleKey] = useState(false);
  const [showOpenAiKey, setShowOpenAiKey] = useState(false);
  const [testing, setTesting] = useState<AiProvider | null>(null);
  const [testResults, setTestResults] = useState<
    Partial<Record<AiProvider, { ok: boolean; message: string; latencyMs: number; model: string }>>
  >({});

  React.useEffect(() => {
    if (open) {
      setDraft(settings);
      setTestResults({});
    }
  }, [open, settings]);

  if (!open) return null;

  const handleTest = async (provider: AiProvider) => {
    setTesting(provider);
    try {
      const res = await testAiProvider(provider, draft, lang);
      setTestResults((prev) => ({ ...prev, [provider]: res }));
    } catch (err: any) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          message: err?.message || "Connection test failed",
          latencyMs: 0,
          model: provider === "google" ? draft.google.textModel : draft.openai.textModel,
        },
      }));
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-600 text-white">
              <Key size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">{t.apiModalTitle}</h2>
              <p className="text-xs text-stone-500">{t.apiModalSub}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
          {/* Runtime Mode indicator */}
          <div className="px-3.5 py-2 rounded-xl bg-stone-100 border border-stone-200 text-xs text-stone-700 flex items-center gap-2">
            {runtimeMode === "server" ? (
              <Server size={14} className="text-teal-600 shrink-0" />
            ) : (
              <Globe size={14} className="text-blue-600 shrink-0" />
            )}
            <span>{runtimeMode === "server" ? t.runtimeModeServer : t.runtimeModeBrowser}</span>
          </div>

          {/* Task Routing */}
          <div className="bg-teal-50/60 border border-teal-200/80 rounded-xl p-4">
            <div className="text-xs font-bold text-teal-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Sparkles size={14} /> {t.routingTitle}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 mb-1.5">
                  <MessageSquareText size={14} className="text-teal-600" />
                  {t.textEngineLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["google", "openai"] as AiProvider[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDraft({ ...draft, textProvider: p })}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                        draft.textProvider === p
                          ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                          : "bg-white text-stone-600 border-stone-200 hover:border-stone-300"
                      }`}
                    >
                      {p === "google" ? t.googleProvider : t.openaiProvider}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 mb-1.5">
                  <ImageIcon size={14} className="text-teal-600" />
                  {t.imageEngineLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["google", "openai"] as AiProvider[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDraft({ ...draft, imageProvider: p })}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                        draft.imageProvider === p
                          ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                          : "bg-white text-stone-600 border-stone-200 hover:border-stone-300"
                      }`}
                    >
                      {p === "google" ? t.googleProvider : t.openaiProvider}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Google Gemini Card */}
          <div className="border border-stone-200 rounded-xl p-5 space-y-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <h3 className="text-sm font-bold text-stone-900">Google Gemini API</h3>
                {serverStatus?.envConfigured.google && !draft.google.apiKey && (
                  <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <Server size={11} /> {t.loadedFromEnv}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleTest("google")}
                disabled={testing !== null}
                className="text-xs px-3 py-1.5 rounded-lg border border-stone-200 hover:border-blue-400 hover:text-blue-700 bg-stone-50 font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {testing === "google" ? <Loader2 size={13} className="animate-spin" /> : null}
                {t.testGoogle}
              </button>
            </div>

            {testResults.google && (
              <div
                className={`text-xs p-2.5 rounded-lg flex items-center gap-2 ${
                  testResults.google.ok
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {testResults.google.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                <span>
                  {testResults.google.message}
                  {testResults.google.latencyMs > 0 ? ` (${testResults.google.latencyMs}ms)` : ""}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Gemini API Key <span className="text-stone-400">{t.apiKeyHintEnv}</span>
                </label>
                <div className="relative">
                  <input
                    type={showGoogleKey ? "text" : "password"}
                    value={draft.google.apiKey}
                    onChange={(e) =>
                      setDraft({ ...draft, google: { ...draft.google, apiKey: e.target.value } })
                    }
                    placeholder={serverStatus?.envConfigured.google ? t.apiKeyPlaceholderEnv : "AIzaSy..."}
                    className="w-full pr-9 pl-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGoogleKey(!showGoogleKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    {showGoogleKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  {t.customBaseUrl} <span className="text-stone-400">{t.optionalProxy}</span>
                </label>
                <input
                  type="text"
                  value={draft.google.baseUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, google: { ...draft.google, baseUrl: e.target.value } })
                  }
                  placeholder={t.defaultOfficialPlaceholder}
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">{t.textModelLabel}</label>
                <input
                  list="google-text-models"
                  value={draft.google.textModel}
                  onChange={(e) =>
                    setDraft({ ...draft, google: { ...draft.google, textModel: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                />
                <datalist id="google-text-models">
                  {GOOGLE_TEXT_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {GOOGLE_TEXT_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, google: { ...draft.google, textModel: m.id } })
                      }
                      className={`text-[10px] px-2 py-0.5 rounded border ${
                        draft.google.textModel === m.id
                          ? "bg-blue-50 border-blue-300 text-blue-700 font-semibold"
                          : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">{t.imageModelLabel}</label>
                <input
                  list="google-image-models"
                  value={draft.google.imageModel}
                  onChange={(e) =>
                    setDraft({ ...draft, google: { ...draft.google, imageModel: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                />
                <datalist id="google-image-models">
                  {GOOGLE_IMAGE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {GOOGLE_IMAGE_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, google: { ...draft.google, imageModel: m.id } })
                      }
                      className={`text-[10px] px-2 py-0.5 rounded border ${
                        draft.google.imageModel === m.id
                          ? "bg-blue-50 border-blue-300 text-blue-700 font-semibold"
                          : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* OpenAI Card */}
          <div className="border border-stone-200 rounded-xl p-5 space-y-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h3 className="text-sm font-bold text-stone-900">OpenAI API</h3>
                {serverStatus?.envConfigured.openai && !draft.openai.apiKey && (
                  <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <Server size={11} /> {t.loadedFromEnv}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleTest("openai")}
                disabled={testing !== null}
                className="text-xs px-3 py-1.5 rounded-lg border border-stone-200 hover:border-emerald-400 hover:text-emerald-700 bg-stone-50 font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {testing === "openai" ? <Loader2 size={13} className="animate-spin" /> : null}
                {t.testOpenAi}
              </button>
            </div>

            {testResults.openai && (
              <div
                className={`text-xs p-2.5 rounded-lg flex items-center gap-2 ${
                  testResults.openai.ok
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {testResults.openai.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                <span>
                  {testResults.openai.message}
                  {testResults.openai.latencyMs > 0 ? ` (${testResults.openai.latencyMs}ms)` : ""}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  OpenAI API Key <span className="text-stone-400">{t.apiKeyHintEnv}</span>
                </label>
                <div className="relative">
                  <input
                    type={showOpenAiKey ? "text" : "password"}
                    value={draft.openai.apiKey}
                    onChange={(e) =>
                      setDraft({ ...draft, openai: { ...draft.openai, apiKey: e.target.value } })
                    }
                    placeholder={serverStatus?.envConfigured.openai ? t.apiKeyPlaceholderEnv : "sk-..."}
                    className="w-full pr-9 pl-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpenAiKey(!showOpenAiKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    {showOpenAiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Base URL <span className="text-stone-400">{t.relaySupportHint}</span>
                </label>
                <input
                  type="text"
                  value={draft.openai.baseUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, openai: { ...draft.openai, baseUrl: e.target.value } })
                  }
                  placeholder="https://api.openai.com/v1"
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">{t.textModelLabel}</label>
                <input
                  list="openai-text-models"
                  value={draft.openai.textModel}
                  onChange={(e) =>
                    setDraft({ ...draft, openai: { ...draft.openai, textModel: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                />
                <datalist id="openai-text-models">
                  {OPENAI_TEXT_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {OPENAI_TEXT_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, openai: { ...draft.openai, textModel: m.id } })
                      }
                      className={`text-[10px] px-2 py-0.5 rounded border ${
                        draft.openai.textModel === m.id
                          ? "bg-emerald-50 border-emerald-300 text-emerald-700 font-semibold"
                          : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">{t.imageModelLabel}</label>
                <input
                  list="openai-image-models"
                  value={draft.openai.imageModel}
                  onChange={(e) =>
                    setDraft({ ...draft, openai: { ...draft.openai, imageModel: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                />
                <datalist id="openai-image-models">
                  {OPENAI_IMAGE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {OPENAI_IMAGE_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, openai: { ...draft.openai, imageModel: m.id } })
                      }
                      className={`text-[10px] px-2 py-0.5 rounded border ${
                        draft.openai.imageModel === m.id
                          ? "bg-emerald-50 border-emerald-300 text-emerald-700 font-semibold"
                          : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-stone-500 leading-relaxed">{t.privacyNote}</p>
        </div>

        <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-200/60 rounded-lg transition-colors"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-5 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow-sm transition-colors"
          >
            {t.saveConfig}
          </button>
        </div>
      </div>
    </div>
  );
}
