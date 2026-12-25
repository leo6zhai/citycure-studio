import React, { useState, useEffect, useRef } from "react";
import {
  Camera,
  Sparkles,
  Loader2,
  Ruler,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Wand2,
  Save,
  History,
  Trash2,
  Download,
  FileCode2,
  Eye,
  TrendingUp,
  MessageSquareQuote,
  Copy,
  Check,
  X,
  Paintbrush,
  Layers,
  Calculator,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { AiSettings } from "../../types/ai";
import { DesignIteration, Metric, SurveyData } from "../../types/survey";
import {
  INITIAL_SURVEY_DATA,
  NEGATIVE_METRICS,
  TAXONOMY,
  TAXONOMY_PROMPT_STRUCTURE,
  calculateAutoPrsScore,
  calculateCanyonType,
} from "../../data/taxonomy";
import { MATERIAL_CATEGORIES } from "../../data/materials";
import { postAi } from "../../lib/aiClient";
import { dbDelete, dbGetAll, dbPut } from "../../lib/localDb";
import { compressDataUrl, compressImageFile, splitDataUrl } from "../../lib/imageUtils";
import {
  downloadTextFile,
  generateArchiveHtmlReport,
  generateSurveyCsv,
  generateSurveyHtmlReport,
} from "../../lib/surveyExport";
import { BeforeAfterSlider } from "../../components/BeforeAfterSlider";
import { Lang, UI_TEXT } from "../../i18n";

interface Props {
  lang: Lang;
  aiSettings: AiSettings;
  incomingImage?: { url: string; title?: string; nonce: number } | null;
  onOpenSettings: () => void;
  onSendToCanvas: (imageUrl: string, title?: string) => void;
  onSendToRenderer: (imageUrl: string, materials?: string[]) => void;
}

const MetricInputRow: React.FC<{
  lang: Lang;
  metric: Metric;
  value: any;
  disabled?: boolean;
  onChange: (val: any) => void;
}> = ({ lang, metric, value, disabled, onChange }) => {
  const t = UI_TEXT[lang];
  const isNeg = NEGATIVE_METRICS.includes(metric.id);
  const [enLabel, zhLabel] = metric.label.split(" / ");
  const primary = lang === "zh" ? zhLabel || metric.label : enLabel || metric.label;
  const secondary = lang === "zh" ? (zhLabel ? enLabel : "") : zhLabel || "";

  return (
    <div className="py-2.5 border-b border-stone-100 last:border-none flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div className="min-w-0">
        <div className="text-xs font-medium text-stone-800 flex items-center gap-1.5">
          <span>{primary}</span>
          {isNeg && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
              {t.negMetricBadge}
            </span>
          )}
        </div>
        {secondary && <div className="text-[11px] text-stone-400">{secondary}</div>}
      </div>

      <div className={`shrink-0 ${disabled ? "opacity-60 pointer-events-none" : ""}`}>
        {metric.type === "boolean" && (
          <div className="inline-flex rounded-lg border border-stone-200 overflow-hidden bg-stone-50">
            {[
              { label: t.yes, v: true },
              { label: t.no, v: false },
            ].map((opt) => (
              <button
                key={String(opt.v)}
                type="button"
                onClick={() => onChange(opt.v)}
                className={`px-3 py-1 text-xs font-medium transition-colors ${
                  value === opt.v ? "bg-teal-600 text-white" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {metric.type === "scale5" && (
          <div className="inline-flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onChange(n)}
                className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                  Number(value) === n
                    ? isNeg
                      ? "bg-amber-500 text-white border-amber-500"
                      : "bg-teal-600 text-white border-teal-600"
                    : "bg-white text-stone-600 border-stone-200 hover:border-teal-300"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        )}

        {metric.type === "number" && (
          <input
            type="number"
            min={0}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
            placeholder="0"
            className="w-20 px-2.5 py-1 text-xs font-mono text-right border border-stone-200 rounded-lg focus:border-teal-500 outline-none bg-white"
          />
        )}

        {metric.type === "percentage" && (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Number(value) || 0}
              onChange={(e) => onChange(Number(e.target.value))}
              className="w-24 accent-amber-500"
            />
            <span className="text-xs font-mono text-stone-700 w-9 text-right">{Number(value) || 0}%</span>
          </div>
        )}

        {metric.type === "select" && metric.options && (
          <div className="inline-flex rounded-lg border border-stone-200 overflow-hidden bg-stone-50">
            {metric.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onChange(opt)}
                className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                  value === opt ? "bg-teal-600 text-white" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {lang === "zh" ? opt.split("/")[1] || opt : opt.split("/")[0] || opt}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export function SurveyModule({
  lang,
  aiSettings,
  incomingImage,
  onOpenSettings,
  onSendToCanvas,
  onSendToRenderer,
}: Props) {
  const t = UI_TEXT[lang];
  const [viewMode, setViewMode] = useState<"form" | "history">("form");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [data, setData] = useState<SurveyData>(INITIAL_SURVEY_DATA);
  const [history, setHistory] = useState<SurveyData[]>([]);
  const [expandedCats, setExpandedCats] = useState<string[]>(["nature", "space"]);
  const [selectedIterIdx, setSelectedIterIdx] = useState(0);
  const [compareMode, setCompareMode] = useState<"slider" | "side">("slider");
  const [showMaterialPicker, setShowMaterialPicker] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isReasoning, setIsReasoning] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSuggestions, setCopiedSuggestions] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [htmlPreview, setHtmlPreview] = useState<{ title: string; html: string; filename: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const reloadHistory = async () => {
    const items = await dbGetAll<SurveyData & { id: string }>("surveys");
    setHistory(items);
  };

  useEffect(() => {
    reloadHistory();
  }, []);

  useEffect(() => {
    if (!incomingImage?.url) return;
    setData((prev) => ({
      ...INITIAL_SURVEY_DATA,
      siteName: prev.siteName,
      snapshotId: incomingImage.title || `CC_${Date.now().toString().slice(-5)}`,
      originalImageUrl: incomingImage.url,
    }));
    setSelectedIterIdx(0);
    setViewMode("form");
    setStep(1);
    setErrorMsg(null);
  }, [incomingImage?.nonce]);

  useEffect(() => {
    if (data.manualScoreOverride) return;
    const auto = calculateAutoPrsScore(data.taxonomyData);
    if (auto !== data.gestaltScore) {
      setData((prev) => ({ ...prev, gestaltScore: auto }));
    }
  }, [data.taxonomyData, data.manualScoreOverride]);

  const handleGeometryChange = (width: number, height: number) => {
    const { ratio, type } = calculateCanyonType(width, height);
    setData((prev) => ({ ...prev, streetWidth: width, buildingHeight: height, hwRatio: ratio, canyonType: type }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file, 1280, 1280, 0.82);
      setData((prev) => ({
        ...prev,
        originalImageUrl: compressed,
        snapshotId: prev.snapshotId || file.name.replace(/\.[^/.]+$/, "").slice(0, 28),
      }));
    } catch (err: any) {
      setErrorMsg(err?.message || "Image read failed");
    } finally {
      e.target.value = "";
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!data.originalImageUrl) {
      setErrorMsg(t.uploadFirstHint);
      return;
    }
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const { base64, mimeType } = splitDataUrl(data.originalImageUrl);
      const res = await postAi<{ data: any; provider: string; model: string }>(
        "/api/ai/analyze-survey",
        {
          imageBase64: base64,
          mimeType,
          siteName: data.siteName,
          taxonomyStructure: TAXONOMY_PROMPT_STRUCTURE,
          lang,
        },
        aiSettings
      );
      const ai = res.data || {};
      const nextWidth = Number(ai.streetWidth) || data.streetWidth;
      const nextHeight = Number(ai.buildingHeight) || data.buildingHeight;
      const { ratio, type } = calculateCanyonType(nextWidth, nextHeight);

      setData((prev) => ({
        ...prev,
        snapshotId: ai.snapshotId || prev.snapshotId || `CC_${Date.now().toString().slice(-4)}`,
        streetWidth: nextWidth,
        buildingHeight: nextHeight,
        hwRatio: ratio,
        canyonType: type,
        taxonomyData: { ...prev.taxonomyData, ...(ai.taxonomyData || {}) },
        gestaltScore:
          typeof ai.gestaltScore === "number"
            ? Math.max(-3, Math.min(3, Number(ai.gestaltScore.toFixed(1))))
            : prev.gestaltScore,
        manualScoreOverride: typeof ai.gestaltScore === "number",
        mechanismHypothesis: ai.mechanismHypothesis || prev.mechanismHypothesis,
      }));
    } catch (err: any) {
      setErrorMsg(err?.message || "AI analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAiReasoning = async () => {
    setIsReasoning(true);
    setErrorMsg(null);
    try {
      const res = await postAi<{ text: string }>("/api/ai/reasoning", { surveyData: data, lang }, aiSettings);
      setData((prev) => ({ ...prev, mechanismHypothesis: res.text }));
    } catch (err: any) {
      setErrorMsg(err?.message || "Reasoning failed");
    } finally {
      setIsReasoning(false);
    }
  };

  const handleAiSuggest = async () => {
    setIsSuggesting(true);
    setErrorMsg(null);
    try {
      const res = await postAi<{ text: string }>("/api/ai/suggestions", { surveyData: data, lang }, aiSettings);
      setData((prev) => ({ ...prev, suggestions: res.text }));
    } catch (err: any) {
      setErrorMsg(err?.message || "Suggestions failed");
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleGenerateIteration = async () => {
    if (!data.originalImageUrl) {
      setErrorMsg(t.uploadFirstHint);
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const { base64, mimeType } = splitDataUrl(data.originalImageUrl);
      const res = await postAi<{
        strategy: string;
        imageUrl: string;
        score: number;
        reasoning: string;
        provider: string;
        model: string;
        note?: string;
      }>(
        "/api/ai/restorative-plan",
        {
          surveyData: data,
          imageBase64: base64,
          mimeType,
          selectedMaterials: data.selectedMaterials,
          lang,
        },
        aiSettings
      );

      const newIter: DesignIteration = {
        id: uuidv4(),
        imageUrl: res.imageUrl,
        strategy: res.strategy,
        score: res.score,
        reasoning: res.reasoning,
        provider: res.provider,
        model: res.model,
        note: res.note,
        timestamp: Date.now(),
      };

      setData((prev) => ({
        ...prev,
        generatedResults: [newIter, ...prev.generatedResults],
      }));
      setSelectedIterIdx(0);
    } catch (err: any) {
      setErrorMsg(err?.message || "Generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveRecord = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const id = data.id || uuidv4();
      const origCompressed = data.originalImageUrl
        ? await compressDataUrl(data.originalImageUrl, 1200, 0.8)
        : "";
      const compressedIters = await Promise.all(
        data.generatedResults.map(async (it) => ({
          ...it,
          imageUrl: await compressDataUrl(it.imageUrl, 1200, 0.82),
        }))
      );

      const record: SurveyData & { id: string; createdAt: number } = {
        ...data,
        id,
        snapshotId: data.snapshotId || `CC_${Date.now().toString().slice(-5)}`,
        originalImageUrl: origCompressed,
        generatedResults: compressedIters,
        createdAt: data.createdAt || Date.now(),
        dateString: data.dateString || new Date().toLocaleString(lang === "en" ? "en-US" : "zh-CN"),
      };
      await dbPut("surveys", record);
      setData(record);
      await reloadHistory();
      setViewMode("history");
    } catch (err: any) {
      setErrorMsg(err?.message || "Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    await dbDelete("surveys", id);
    setDeleteConfirmId(null);
    await reloadHistory();
  };

  const handleLoadRecord = (item: SurveyData) => {
    setData(item);
    setSelectedIterIdx(0);
    setViewMode("form");
    setStep(3);
  };

  const handleNewSurvey = () => {
    setData({ ...INITIAL_SURVEY_DATA, siteName: data.siteName });
    setSelectedIterIdx(0);
    setStep(1);
    setViewMode("form");
    setErrorMsg(null);
  };

  const toggleMaterial = (name: string) => {
    setData((prev) => ({
      ...prev,
      selectedMaterials: prev.selectedMaterials.includes(name)
        ? prev.selectedMaterials.filter((m) => m !== name)
        : [...prev.selectedMaterials, name],
    }));
  };

  const activeIter = data.generatedResults[selectedIterIdx];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Sub-header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("form")}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              viewMode === "form"
                ? "bg-stone-900 text-white shadow-sm"
                : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
            }`}
          >
            {t.surveyWorkflow}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("history")}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              viewMode === "history"
                ? "bg-stone-900 text-white shadow-sm"
                : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
            }`}
          >
            <History size={14} />
            {t.surveyArchive} ({history.length})
          </button>
          {viewMode === "form" && (
            <button
              type="button"
              onClick={handleNewSurvey}
              className="px-3 py-2 rounded-xl text-xs font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-100 flex items-center gap-1 transition-colors"
            >
              <RotateCcw size={13} /> {t.newBlankSurvey}
            </button>
          )}
        </div>

        {viewMode === "form" && (
          <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl p-1">
            {[
              { n: 1 as const, label: t.step1 },
              { n: 2 as const, label: t.step2 },
              { n: 3 as const, label: t.step3 },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  step === s.n ? "bg-teal-600 text-white shadow-sm" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Error banner */}
      {errorMsg && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {errorMsg.includes("API") && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                {t.goConfigureApi}
              </button>
            )}
            <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-400 hover:text-rose-700">
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ==================== HISTORY ARCHIVE ==================== */}
      {viewMode === "history" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {t.archiveTitle} ({history.length})
              </h2>
              <p className="text-xs text-stone-500">{t.archiveSub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={() => {
                  const csv = generateSurveyCsv(history);
                  if (csv) downloadTextFile(csv, `CityCure_Archive_${Date.now()}.csv`, "text/csv;charset=utf-8;");
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 flex items-center gap-1.5 disabled:opacity-40"
              >
                <Download size={14} /> {t.exportCsv}
              </button>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={() => {
                  const html = generateArchiveHtmlReport(history);
                  setHtmlPreview({
                    title: `${t.archiveTitle} (${history.length})`,
                    html,
                    filename: `CityCure_Archive_${Date.now()}.html`,
                  });
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 disabled:opacity-40"
              >
                <FileCode2 size={14} /> {t.exportArchiveHtml}
              </button>
            </div>
          </div>

          {history.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-stone-300 py-16 text-center text-stone-400">
              <History size={40} className="mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium text-stone-600">{t.noRecords}</p>
              <button
                type="button"
                onClick={handleNewSurvey}
                className="mt-4 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
              >
                {t.startFirstSurvey}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {history.map((item) => {
                const latest = item.generatedResults?.[0];
                const delta = latest ? Number((latest.score - item.gestaltScore).toFixed(1)) : null;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleLoadRecord(item)}
                    className="bg-white rounded-2xl border border-stone-200 hover:border-teal-400 hover:shadow-md transition-all p-4 cursor-pointer flex flex-col"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-sm text-stone-900 truncate">
                          {item.snapshotId || "UNNAMED"}
                        </div>
                        <div className="text-[11px] text-stone-400 truncate">
                          {item.siteName} · {item.dateString}
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1 text-xs font-bold">
                        <span
                          className={`px-2 py-0.5 rounded-md ${
                            item.gestaltScore >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {item.gestaltScore > 0 ? "+" : ""}
                          {item.gestaltScore}
                        </span>
                        {latest && (
                          <span className="px-2 py-0.5 rounded-md bg-teal-600 text-white">
                            → {latest.score > 0 ? "+" : ""}
                            {latest.score}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 h-28 mb-3">
                      <div className="relative rounded-lg overflow-hidden bg-stone-100">
                        {item.originalImageUrl ? (
                          <img src={item.originalImageUrl} className="w-full h-full object-cover" alt="Before" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-stone-400">
                            {t.noOriginalImg}
                          </div>
                        )}
                        <span className="absolute bottom-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-black/60 text-white">
                          Before
                        </span>
                      </div>
                      <div className="relative rounded-lg overflow-hidden bg-stone-100">
                        {latest?.imageUrl ? (
                          <img src={latest.imageUrl} className="w-full h-full object-cover" alt="After" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-stone-400">
                            {t.pendingGen}
                          </div>
                        )}
                        <span className="absolute bottom-1 right-1 text-[10px] px-1.5 py-0.5 rounded bg-teal-600/85 text-white">
                          After
                        </span>
                      </div>
                    </div>

                    <div className="mt-auto pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                      <span>
                        {item.generatedResults?.length || 0} {t.iterationsUnit}
                        {delta !== null ? ` · ${t.deltaPrefix} ${delta >= 0 ? "+" : ""}${delta}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (deleteConfirmId === item.id) handleDeleteRecord(item.id!);
                          else setDeleteConfirmId(item.id!);
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                          deleteConfirmId === item.id
                            ? "bg-rose-600 text-white"
                            : "text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                        }`}
                      >
                        {deleteConfirmId === item.id ? t.confirmDelete : <Trash2 size={14} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== STEP 1 ==================== */}
      {viewMode === "form" && step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="mb-3">
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <Camera size={17} className="text-teal-600" />
                  {t.uploadCardTitle}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">{t.uploadCardSub}</p>
              </div>

              <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />

              {data.originalImageUrl ? (
                <div className="relative rounded-xl overflow-hidden bg-stone-100 border border-stone-200 mb-4">
                  <img
                    src={data.originalImageUrl}
                    alt="Uploaded street"
                    className="w-full max-h-[340px] object-contain bg-stone-900"
                  />
                  <div className="absolute top-3 right-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-white/90 hover:bg-white text-stone-800 text-xs font-semibold shadow"
                    >
                      {t.changePhoto}
                    </button>
                    <button
                      type="button"
                      onClick={() => setData((prev) => ({ ...prev, originalImageUrl: "" }))}
                      className="p-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white shadow"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-64 rounded-xl border-2 border-dashed border-stone-300 hover:border-teal-500 hover:bg-teal-50/40 transition-all flex flex-col items-center justify-center text-stone-500 mb-4"
                >
                  <Camera size={36} className="mb-2.5 text-stone-400" />
                  <span className="text-sm font-semibold text-stone-700">{t.clickUploadPhoto}</span>
                  <span className="text-xs text-stone-400 mt-1">{t.supportFormats}</span>
                </button>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleAnalyzePhoto}
                  disabled={!data.originalImageUrl || isAnalyzing}
                  className="flex-1 py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-stone-300 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 size={17} className="animate-spin" /> {t.analyzingBtn}
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} /> {t.analyzeBtn}
                    </>
                  )}
                </button>
                {data.originalImageUrl && (
                  <button
                    type="button"
                    onClick={() => onSendToCanvas(data.originalImageUrl, data.snapshotId || "Street")}
                    className="py-3 px-3.5 rounded-xl border border-stone-200 hover:border-teal-400 hover:text-teal-700 bg-white text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Paintbrush size={15} /> {t.sendToCanvas}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <Ruler size={17} className="text-teal-600" />
                {t.geometryTitle}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">{t.siteNameLabel}</label>
                  <input
                    type="text"
                    value={data.siteName}
                    onChange={(e) => setData((prev) => ({ ...prev, siteName: e.target.value }))}
                    placeholder={t.siteNamePlaceholder}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-xl focus:border-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">{t.snapshotIdLabel}</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={data.snapshotId}
                      onChange={(e) => setData((prev) => ({ ...prev, snapshotId: e.target.value }))}
                      placeholder="e.g. SSP_001"
                      className="flex-1 px-3 py-2 text-sm font-mono border border-stone-200 rounded-xl focus:border-teal-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({ ...prev, snapshotId: `CC_${Date.now().toString().slice(-5)}` }))
                      }
                      className="px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-mono text-stone-600"
                      title={t.autoGenId}
                    >
                      #
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-stone-700">{t.streetWidthLabel}</span>
                    <span className="font-mono font-bold text-teal-700">{data.streetWidth} m</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={100}
                    step={1}
                    value={data.streetWidth}
                    onChange={(e) => handleGeometryChange(Number(e.target.value), data.buildingHeight)}
                    className="w-full accent-teal-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-stone-700">{t.buildingHeightLabel}</span>
                    <span className="font-mono font-bold text-teal-700">{data.buildingHeight} m</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={150}
                    step={2}
                    value={data.buildingHeight}
                    onChange={(e) => handleGeometryChange(data.streetWidth, Number(e.target.value))}
                    className="w-full accent-teal-600"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-teal-50 border border-teal-200/80 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">{t.hwRatioLabel}</div>
                  <div className="text-3xl font-bold text-teal-900 font-mono mt-0.5">{data.hwRatio}</div>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-teal-600 text-white text-xs font-semibold shadow-sm">
                  {data.canyonType}
                </span>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  {t.nextStep2} <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STEP 2 ==================== */}
      {viewMode === "form" && step === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-3">
            <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl px-4 py-2.5 text-xs text-emerald-800 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Calculator size={15} />
                {t.taxonomyBanner}
              </span>
              <button
                type="button"
                onClick={() =>
                  setExpandedCats(expandedCats.length === TAXONOMY.length ? [] : TAXONOMY.map((c) => c.id))
                }
                className="shrink-0 font-semibold underline"
              >
                {expandedCats.length === TAXONOMY.length ? t.collapseAll : t.expandAll}
              </button>
            </div>

            {TAXONOMY.map((cat) => {
              const open = expandedCats.includes(cat.id);
              return (
                <div key={cat.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCats((prev) =>
                        prev.includes(cat.id) ? prev.filter((x) => x !== cat.id) : [...prev, cat.id]
                      )
                    }
                    className={`w-full px-4 py-3.5 flex items-center justify-between text-left transition-colors ${
                      open ? "bg-teal-50/70 text-teal-900" : "hover:bg-stone-50 text-stone-800"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 font-bold text-sm">
                      <span
                        className={`p-1.5 rounded-lg ${
                          open ? "bg-teal-600 text-white" : "bg-stone-100 text-stone-500"
                        }`}
                      >
                        {cat.icon}
                      </span>
                      {cat.title}
                    </div>
                    {open ? (
                      <ChevronUp size={18} className="text-teal-600" />
                    ) : (
                      <ChevronDown size={18} className="text-stone-400" />
                    )}
                  </button>

                  {open && (
                    <div className="px-4 pb-3 border-t border-stone-100">
                      {cat.subCategories.map((sub) => (
                        <div key={sub.title} className="mt-3">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-teal-700 border-l-2 border-teal-500 pl-2 mb-1">
                            {sub.title}
                          </h4>
                          {sub.metrics.map((m) => (
                            <MetricInputRow
                              key={m.id}
                              lang={lang}
                              metric={m}
                              value={data.taxonomyData[m.id]}
                              onChange={(val) =>
                                setData((prev) => ({
                                  ...prev,
                                  taxonomyData: { ...prev.taxonomyData, [m.id]: val },
                                }))
                              }
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm sticky top-20 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">{t.prsScoreLabel}</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.manualScoreOverride}
                    onChange={(e) => setData((prev) => ({ ...prev, manualScoreOverride: e.target.checked }))}
                    className="accent-teal-600"
                  />
                  {t.manualLock}
                </label>
              </div>

              <div className="text-center py-2">
                <div
                  className={`text-4xl font-bold font-mono ${
                    data.gestaltScore >= 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {data.gestaltScore > 0 ? "+" : ""}
                  {data.gestaltScore}
                </div>
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={0.1}
                  value={data.gestaltScore}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      gestaltScore: Number(e.target.value),
                      manualScoreOverride: true,
                    }))
                  }
                  className="w-full mt-3 accent-teal-600"
                />
                <div className="flex justify-between text-[10px] text-stone-400 font-mono">
                  <span>{t.prsLow}</span>
                  <span>{t.prsMid}</span>
                  <span>{t.prsHigh}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-100">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-stone-800">{t.mechanismLabel}</label>
                  <button
                    type="button"
                    onClick={handleAiReasoning}
                    disabled={isReasoning}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 font-semibold flex items-center gap-1 disabled:opacity-50"
                  >
                    {isReasoning ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                    {t.aiGenReason}
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={data.mechanismHypothesis}
                  onChange={(e) => setData((prev) => ({ ...prev, mechanismHypothesis: e.target.value }))}
                  placeholder={t.mechanismPlaceholder}
                  className="w-full p-3 text-xs leading-relaxed border border-stone-200 rounded-xl focus:border-teal-500 outline-none resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <ChevronLeft size={15} /> {t.prevStep}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex-[2] py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1"
                >
                  {t.nextStep3} <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STEP 3 ==================== */}
      {viewMode === "form" && step === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-800">{t.beforeSceneTitle}</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-bold font-mono ${
                    data.gestaltScore >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                  }`}
                >
                  PRS {data.gestaltScore > 0 ? "+" : ""}
                  {data.gestaltScore}
                </span>
              </div>
              {data.originalImageUrl ? (
                <img
                  src={data.originalImageUrl}
                  alt="Original"
                  className="w-full h-40 object-cover rounded-xl border border-stone-100"
                />
              ) : (
                <div className="w-full h-40 rounded-xl bg-stone-100 flex items-center justify-center text-xs text-stone-400">
                  {t.uploadFirstHint}
                </div>
              )}
              {data.mechanismHypothesis && (
                <p className="mt-2.5 text-xs text-stone-500 border-l-2 border-teal-400 pl-2.5 leading-relaxed">
                  {data.mechanismHypothesis}
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-stone-800">{t.suggestionsLabel}</label>
                <div className="flex items-center gap-1.5">
                  {data.suggestions && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(data.suggestions);
                        setCopiedSuggestions(true);
                        setTimeout(() => setCopiedSuggestions(false), 1800);
                      }}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                    >
                      {copiedSuggestions ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAiSuggest}
                    disabled={isSuggesting}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 font-semibold flex items-center gap-1 disabled:opacity-50"
                  >
                    {isSuggesting ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                    {t.aiGenSuggest}
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={data.suggestions}
                onChange={(e) => setData((prev) => ({ ...prev, suggestions: e.target.value }))}
                placeholder={t.suggestionsPlaceholder}
                className="w-full p-3 text-xs leading-relaxed border border-stone-200 rounded-xl focus:border-teal-500 outline-none resize-none"
              />

              <div>
                <button
                  type="button"
                  onClick={() => setShowMaterialPicker(!showMaterialPicker)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1.5"
                >
                  <Layers size={13} />
                  {t.linkMaterials} ({data.selectedMaterials.length} {t.selectedCountSuffix})
                  {showMaterialPicker ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>

                {data.selectedMaterials.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {data.selectedMaterials.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px]"
                      >
                        {m}
                        <button type="button" onClick={() => toggleMaterial(m)}>
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {showMaterialPicker && (
                  <div className="mt-2 max-h-48 overflow-y-auto p-2.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5 custom-scrollbar">
                    {MATERIAL_CATEGORIES.map((cat) => (
                      <div key={cat.id}>
                        <div className="text-[11px] font-bold text-stone-600 mb-1">
                          {lang === "zh" ? cat.name : cat.nameEn}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {cat.items.map((item) => {
                            const label = lang === "zh" ? item.name : item.nameEn;
                            const active = data.selectedMaterials.includes(label);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => toggleMaterial(label)}
                                className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                                  active
                                    ? "bg-teal-600 text-white border-teal-600"
                                    : "bg-white text-stone-600 border-stone-200 hover:border-teal-300"
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerateIteration}
                disabled={isGenerating || !data.originalImageUrl}
                className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-stone-300 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={17} className="animate-spin" /> {t.generatingPlan}
                  </>
                ) : (
                  <>
                    <Wand2 size={17} />
                    {data.generatedResults.length > 0 ? t.genNextIter : t.genFirstPlan}
                  </>
                )}
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-2.5">
              <button
                type="button"
                onClick={handleSaveRecord}
                disabled={isSaving}
                className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Save size={14} /> {isSaving ? t.saving : t.saveToArchive}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const html = generateSurveyHtmlReport(data, selectedIterIdx);
                    setHtmlPreview({
                      title: `CityCure · ${data.snapshotId || "Report"}`,
                      html,
                      filename: `CityCure_${data.snapshotId || Date.now()}.html`,
                    });
                  }}
                  className="py-2 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Eye size={14} /> {t.previewHtmlReport}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const html = generateSurveyHtmlReport(data, selectedIterIdx);
                    downloadTextFile(html, `CityCure_${data.snapshotId || Date.now()}.html`, "text/html;charset=utf-8;");
                  }}
                  className="py-2 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <FileCode2 size={14} /> {t.exportHtmlReport}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {activeIter ? (
              <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                <div className="px-4 py-3 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 bg-stone-50">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-stone-800">
                      {t.iterVersion} v{data.generatedResults.length - selectedIterIdx}
                    </span>
                    <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setCompareMode("slider")}
                        className={`px-2 py-0.5 rounded-md font-medium ${
                          compareMode === "slider" ? "bg-teal-600 text-white" : "text-stone-600"
                        }`}
                      >
                        {t.sliderCompare}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompareMode("side")}
                        className={`px-2 py-0.5 rounded-md font-medium ${
                          compareMode === "side" ? "bg-teal-600 text-white" : "text-stone-600"
                        }`}
                      >
                        {t.resultOnly}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                    <span>PRS</span>
                    <span className="font-mono">
                      {activeIter.score > 0 ? "+" : ""}
                      {activeIter.score}
                    </span>
                    {activeIter.score > data.gestaltScore && (
                      <span className="inline-flex items-center text-[11px] text-emerald-600">
                        <TrendingUp size={13} className="mr-0.5" />+
                        {(activeIter.score - data.gestaltScore).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-stone-950/5">
                  {compareMode === "slider" && data.originalImageUrl ? (
                    <BeforeAfterSlider
                      beforeUrl={data.originalImageUrl}
                      afterUrl={activeIter.imageUrl}
                      beforeLabel={`${t.beforeLabel} (${data.gestaltScore > 0 ? "+" : ""}${data.gestaltScore})`}
                      afterLabel={`${t.afterLabel} (${activeIter.score > 0 ? "+" : ""}${activeIter.score})`}
                    />
                  ) : (
                    <img
                      src={activeIter.imageUrl}
                      alt="Generated restorative design"
                      className="w-full rounded-xl object-contain max-h-[460px] bg-stone-900"
                    />
                  )}
                </div>

                {activeIter.note && (
                  <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                    {activeIter.note}
                  </div>
                )}

                <div className="p-4 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-stone-800 flex items-center gap-1.5 mb-1.5">
                      <MessageSquareQuote size={14} className="text-teal-600" />
                      {t.aiSelfEvalTitle}
                    </h4>
                    <p className="text-xs text-stone-700 leading-relaxed bg-teal-50/70 border border-teal-100 rounded-xl p-3">
                      {activeIter.reasoning}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                      {t.strategyTitle}
                    </h4>
                    <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">{activeIter.strategy}</p>
                  </div>

                  <div className="pt-3 border-t border-stone-100 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSendToCanvas(activeIter.imageUrl, `${data.snapshotId || "CityCure"}_v`)}
                      className="flex-1 py-2 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Paintbrush size={13} /> {t.sendToCanvas}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToRenderer(activeIter.imageUrl, data.selectedMaterials)}
                      className="py-2 px-3 rounded-xl border border-stone-200 hover:border-teal-400 text-stone-700 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Layers size={13} /> {t.sendToRenderer}
                    </button>
                    <a
                      href={activeIter.imageUrl}
                      download={`${data.snapshotId || "citycure"}_v${data.generatedResults.length - selectedIterIdx}.png`}
                      className="py-2 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1"
                    >
                      <Download size={13} /> {t.downloadImg}
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[380px] bg-white rounded-2xl border-2 border-dashed border-stone-200 flex flex-col items-center justify-center text-stone-400 p-8 text-center">
                <Sparkles size={40} className="mb-3 opacity-40 text-teal-600" />
                <p className="text-sm font-semibold text-stone-600">{t.emptyResultTitle}</p>
                <p className="text-xs text-stone-400 mt-1 max-w-xs">{t.emptyResultSub}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-stone-100 bg-stone-50 text-xs font-bold text-stone-600 flex items-center justify-between">
                <span>
                  {t.iterListTitle} ({data.generatedResults.length})
                </span>
                {activeIter?.model && (
                  <span className="text-[10px] font-mono text-stone-400 truncate max-w-[110px]">
                    {activeIter.model}
                  </span>
                )}
              </div>
              <div className="p-2.5 space-y-2 max-h-[560px] overflow-y-auto custom-scrollbar">
                {data.generatedResults.length === 0 ? (
                  <div className="py-10 text-center text-xs text-stone-400">{t.noIterations}</div>
                ) : (
                  data.generatedResults.map((res, idx) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => setSelectedIterIdx(idx)}
                      className={`w-full text-left p-2 rounded-xl border transition-all flex gap-2.5 ${
                        selectedIterIdx === idx
                          ? "bg-teal-50/80 border-teal-500 ring-1 ring-teal-500"
                          : "bg-white border-stone-100 hover:border-stone-300"
                      }`}
                    >
                      <img
                        src={res.imageUrl}
                        alt={`v${data.generatedResults.length - idx}`}
                        className="w-16 h-16 rounded-lg object-cover shrink-0 bg-stone-100"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-stone-800">
                            v{data.generatedResults.length - idx}
                          </span>
                          <span
                            className={`text-xs font-mono font-bold ${
                              res.score >= data.gestaltScore ? "text-emerald-600" : "text-stone-500"
                            }`}
                          >
                            {res.score > 0 ? "+" : ""}
                            {res.score}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 line-clamp-2 leading-tight">{res.reasoning}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {htmlPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-stone-200">
            <div className="px-5 py-3.5 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
              <div className="font-bold text-sm text-stone-900">{htmlPreview.title}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(htmlPreview.html, htmlPreview.filename, "text/html;charset=utf-8;")
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download size={14} /> {t.downloadHtml}
                </button>
                <button
                  type="button"
                  onClick={() => setHtmlPreview(null)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <iframe title={htmlPreview.title} sandbox="" srcDoc={htmlPreview.html} className="flex-1 w-full bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}
