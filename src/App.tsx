import React, { useState, useEffect } from "react";
import {
  ClipboardList,
  Layers,
  Paintbrush,
  Key,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Languages,
  Share2,
} from "lucide-react";
import { AiSettings, ServerAiStatus } from "./types/ai";
import { fetchServerAiStatus, loadAiSettings, saveAiSettings } from "./lib/aiClient";
import { dbPut } from "./lib/localDb";
import { Lang, UI_TEXT, loadLang, saveLang } from "./i18n";
import { ApiSettingsModal } from "./components/ApiSettingsModal";
import { ShareModal } from "./components/ShareModal";
import { SurveyModule } from "./modules/survey/SurveyModule";
import { MaterialsRendererModule } from "./modules/materials/MaterialsRendererModule";
import { CanvasStudioModule } from "./modules/canvas/CanvasStudioModule";

type ActiveTab = "survey" | "materials" | "canvas";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("survey");
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [aiSettings, setAiSettings] = useState<AiSettings>(() => loadAiSettings());
  const [serverStatus, setServerStatus] = useState<ServerAiStatus | null>(null);
  const [runtimeMode, setRuntimeMode] = useState<"server" | "browser">("browser");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const t = UI_TEXT[lang];

  // Cross-module handoff signals
  const [surveyIncoming, setSurveyIncoming] = useState<{ url: string; title?: string; nonce: number } | null>(null);
  const [rendererIncoming, setRendererIncoming] = useState<{
    imageUrl?: string;
    materials?: string[];
    nonce: number;
  } | null>(null);
  const [canvasIncoming, setCanvasIncoming] = useState<{
    imageUrl: string;
    title?: string;
    nonce: number;
  } | null>(null);
  const [assetsNonce, setAssetsNonce] = useState(0);

  useEffect(() => {
    fetchServerAiStatus()
      .then(({ status, mode }) => {
        setServerStatus(status);
        setRuntimeMode(mode);
        if (status && !localStorage.getItem("citycure_studio_ai_settings_v2")) {
          const defaultProvider =
            status.envConfigured.google ? "google" : status.envConfigured.openai ? "openai" : "google";
          setAiSettings((prev) => ({
            ...prev,
            textProvider: defaultProvider,
            imageProvider: defaultProvider,
            google: {
              ...prev.google,
              baseUrl: status.defaults.googleBaseUrl || prev.google.baseUrl,
              textModel: status.defaults.googleTextModel || prev.google.textModel,
              imageModel: status.defaults.googleImageModel || prev.google.imageModel,
            },
            openai: {
              ...prev.openai,
              baseUrl: status.defaults.openaiBaseUrl || prev.openai.baseUrl,
              textModel: status.defaults.openaiTextModel || prev.openai.textModel,
              imageModel: status.defaults.openaiImageModel || prev.openai.imageModel,
            },
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleLang = () => {
    const next: Lang = lang === "zh" ? "en" : "zh";
    setLang(next);
    saveLang(next);
  };

  const handleSaveSettings = (next: AiSettings) => {
    setAiSettings(next);
    saveAiSettings(next);
  };

  const hasGoogleReady = Boolean(aiSettings.google.apiKey.trim() || serverStatus?.envConfigured.google);
  const hasOpenAiReady = Boolean(aiSettings.openai.apiKey.trim() || serverStatus?.envConfigured.openai);
  const textReady = aiSettings.textProvider === "google" ? hasGoogleReady : hasOpenAiReady;
  const imageReady = aiSettings.imageProvider === "google" ? hasGoogleReady : hasOpenAiReady;
  const allReady = textReady && imageReady;

  const handleSendToCanvas = (imageUrl: string, title?: string) => {
    setCanvasIncoming({ imageUrl, title, nonce: Date.now() });
    setActiveTab("canvas");
  };

  const handleSendToSurvey = (imageUrl: string, title?: string) => {
    setSurveyIncoming({ url: imageUrl, title, nonce: Date.now() });
    setActiveTab("survey");
  };

  const handleSendToRenderer = (imageUrl: string, materials?: string[]) => {
    setRendererIncoming({ imageUrl, materials, nonce: Date.now() });
    setActiveTab("materials");
  };

  const handleAddCanvasAsset = async (asset: { id: string; name: string; type: "image"; src: string }) => {
    await dbPut("assets", { ...asset, createdAt: Date.now() });
    setAssetsNonce((n) => n + 1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200 px-3 sm:px-6 h-[57px] flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles size={17} />
          </div>
          <div className="leading-tight">
            <div className="font-bold text-sm text-stone-900 tracking-tight">CityCure Studio</div>
            <div className="text-[10px] text-stone-400 font-medium hidden lg:block">{t.brandSub}</div>
          </div>
        </div>

        {/* 3 Integrated Modules Switcher */}
        <nav className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
          {[
            { id: "survey" as ActiveTab, label: t.tabSurvey, icon: <ClipboardList size={14} /> },
            { id: "materials" as ActiveTab, label: t.tabMaterials, icon: <Layers size={14} /> },
            { id: "canvas" as ActiveTab, label: t.tabCanvas, icon: <Paintbrush size={14} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === tab.id
                  ? "bg-white text-teal-700 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* Right Controls: Language Toggle + Share + API Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleLang}
            title={t.langToggleTitle}
            className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold flex items-center gap-1 transition-colors"
          >
            <Languages size={14} className="text-teal-600" />
            <span>{lang === "zh" ? "EN" : "中文"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            <Share2 size={14} className="text-teal-600" />
            <span className="hidden md:inline">{t.shareBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
              allReady
                ? "bg-emerald-50/70 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70"
                : "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
            }`}
            title={t.apiModalTitle}
          >
            {allReady ? (
              <CheckCircle2 size={14} className="text-emerald-600" />
            ) : (
              <AlertTriangle size={14} className="text-amber-600" />
            )}
            <span className="hidden xl:inline">
              {allReady
                ? `${t.apiTextShort}:${aiSettings.textProvider === "google" ? "Gemini" : "OpenAI"} / ${
                    t.apiImageShort
                  }:${aiSettings.imageProvider === "google" ? "Gemini" : "OpenAI"}`
                : t.apiConfigBtn}
            </span>
            <Key size={13} />
          </button>
        </div>
      </header>

      <main className="flex-1">
        <div className={activeTab === "survey" ? "block" : "hidden"}>
          <SurveyModule
            lang={lang}
            aiSettings={aiSettings}
            incomingImage={surveyIncoming}
            onOpenSettings={() => setSettingsOpen(true)}
            onSendToCanvas={handleSendToCanvas}
            onSendToRenderer={handleSendToRenderer}
          />
        </div>
        <div className={activeTab === "materials" ? "block" : "hidden"}>
          <MaterialsRendererModule
            lang={lang}
            aiSettings={aiSettings}
            incomingContext={rendererIncoming}
            onOpenSettings={() => setSettingsOpen(true)}
            onSendToCanvas={handleSendToCanvas}
            onSendToSurvey={handleSendToSurvey}
            onAddCanvasAsset={handleAddCanvasAsset}
          />
        </div>
        <div className={activeTab === "canvas" ? "block" : "hidden"}>
          <CanvasStudioModule
            isActive={activeTab === "canvas"}
            lang={lang}
            runtimeMode={runtimeMode}
            aiSettings={aiSettings}
            incomingScene={canvasIncoming}
            assetsNonce={assetsNonce}
            onOpenSettings={() => setSettingsOpen(true)}
            onSendToSurvey={handleSendToSurvey}
          />
        </div>
      </main>

      <ApiSettingsModal
        open={settingsOpen}
        lang={lang}
        runtimeMode={runtimeMode}
        settings={aiSettings}
        serverStatus={serverStatus}
        onSave={handleSaveSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <ShareModal open={shareOpen} lang={lang} onClose={() => setShareOpen(false)} />
    </div>
  );
}
