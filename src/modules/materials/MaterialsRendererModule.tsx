import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Sparkles,
  ImagePlus,
  Edit3,
  X,
  Loader2,
  Download,
  Copy,
  Check,
  Paintbrush,
  ClipboardList,
  Plus,
  Trash2,
  AlertCircle,
  Scissors,
  Layers,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { AiSettings } from "../../types/ai";
import { MATERIAL_CATEGORIES, MaterialItem } from "../../data/materials";
import { postAi } from "../../lib/aiClient";
import { dbDelete, dbGetAll, dbPut } from "../../lib/localDb";
import { compressDataUrl, compressImageFile, removeWhiteBackground, splitDataUrl } from "../../lib/imageUtils";
import { BeforeAfterSlider } from "../../components/BeforeAfterSlider";
import { Lang, UI_TEXT } from "../../i18n";

interface RenderRecord {
  id: string;
  mode: "generate" | "edit" | "single";
  prompt: string;
  materials: string[];
  aspectRatio: string;
  beforeUrl?: string;
  imageUrl: string;
  provider?: string;
  model?: string;
  createdAt: number;
}

interface Props {
  lang: Lang;
  aiSettings: AiSettings;
  incomingContext?: { imageUrl?: string; materials?: string[]; nonce: number } | null;
  onOpenSettings: () => void;
  onSendToCanvas: (imageUrl: string, title?: string) => void;
  onSendToSurvey: (imageUrl: string, title?: string) => void;
  onAddCanvasAsset: (asset: { id: string; name: string; type: "image"; src: string }) => Promise<void>;
}

const DEFAULT_PROMPTS: Record<Lang, string> = {
  zh: "高密度老旧社区公共空间修复性微更新，阳光透过乔木树冠洒在整洁的人行道上，充满人本尺度的生活气息，建筑摄影实拍质感。",
  en: "Restorative micro-renewal of a high-density neighborhood public space, warm afternoon sunlight filtering through shade trees onto clean pedestrian paving, human-scale livability, realistic architectural photography.",
};

export function MaterialsRendererModule({
  lang,
  aiSettings,
  incomingContext,
  onOpenSettings,
  onSendToCanvas,
  onSendToSurvey,
  onAddCanvasAsset,
}: Props) {
  const t = UI_TEXT[lang];
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItems, setSelectedItems] = useState<MaterialItem[]>([]);
  const [inspectedItem, setInspectedItem] = useState<MaterialItem | null>(null);

  const [mode, setMode] = useState<"generate" | "edit">("generate");
  const [basePrompt, setBasePrompt] = useState(DEFAULT_PROMPTS[lang]);
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [resultMeta, setResultMeta] = useState<{ provider?: string; model?: string; note?: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [singlePrompt, setSinglePrompt] = useState("");
  const [singleGenerating, setSingleGenerating] = useState(false);
  const [singleImage, setSingleImage] = useState<string | null>(null);
  const [singleIsolated, setSingleIsolated] = useState(true);
  const [singleCopied, setSingleCopied] = useState(false);
  const [addedToCanvasToast, setAddedToCanvasToast] = useState(false);

  const [history, setHistory] = useState<RenderRecord[]>([]);

  // Update default prompt cleanly if user hasn't customized it
  useEffect(() => {
    if (basePrompt === DEFAULT_PROMPTS.zh || basePrompt === DEFAULT_PROMPTS.en) {
      setBasePrompt(DEFAULT_PROMPTS[lang]);
    }
  }, [lang]);

  const reloadHistory = async () => {
    const items = await dbGetAll<RenderRecord>("renders");
    setHistory(items);
  };

  useEffect(() => {
    reloadHistory();
  }, []);

  useEffect(() => {
    if (!incomingContext) return;
    if (incomingContext.imageUrl) {
      setUploadedImage(incomingContext.imageUrl);
      setMode("edit");
    }
    if (incomingContext.materials && incomingContext.materials.length > 0) {
      const matched: MaterialItem[] = [];
      MATERIAL_CATEGORIES.forEach((cat) =>
        cat.items.forEach((it) => {
          if (incomingContext.materials!.includes(it.name) || incomingContext.materials!.includes(it.nameEn)) {
            matched.push(it);
          }
        })
      );
      if (matched.length > 0) setSelectedItems(matched);
    }
  }, [incomingContext?.nonce]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MATERIAL_CATEGORIES.filter((cat) => activeCategory === "all" || cat.id === activeCategory)
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            !q ||
            item.name.toLowerCase().includes(q) ||
            item.nameEn.toLowerCase().includes(q) ||
            item.desc.toLowerCase().includes(q) ||
            item.descEn.toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [activeCategory, searchQuery]);

  const toggleSelect = (item: MaterialItem) => {
    setSelectedItems((prev) =>
      prev.some((x) => x.id === item.id) ? prev.filter((x) => x.id !== item.id) : [...prev, item]
    );
  };

  const openSingleItem = (item: MaterialItem) => {
    setInspectedItem(item);
    setSingleImage(null);
    setSingleIsolated(true);
    setAddedToCanvasToast(false);
    setSinglePrompt(
      `High-quality architectural 3D render of ${item.nameEn} (${item.descEn}), clean studio lighting, realistic timber/stone/metal/foliage materials, isolated cleanly on a pure solid white background (#FFFFFF) for streetscape collage.`
    );
  };

  const handleUploadBase = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 1280, 1280, 0.84);
      setUploadedImage(url);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || "Upload failed");
    } finally {
      e.target.value = "";
    }
  };

  const handleGenerateMain = async () => {
    if (mode === "edit" && !uploadedImage) {
      setErrorMsg(t.uploadBaseScene);
      return;
    }
    setGenerating(true);
    setErrorMsg(null);
    setResultMeta(null);

    try {
      let fullPrompt = basePrompt.trim();
      if (selectedItems.length > 0) {
        const specs =
          lang === "zh"
            ? selectedItems.map((it) => `${it.name}（${it.desc}）`).join("；")
            : selectedItems.map((it) => `${it.nameEn} (${it.descEn})`).join("; ");
        fullPrompt +=
          lang === "zh"
            ? `\n\n请在改造设计中自然融入以下社区修复性设计元素：${specs}。`
            : `\n\nNaturally integrate these restorative public-space elements: ${specs}.`;
      }
      if (mode === "edit") {
        fullPrompt +=
          lang === "zh"
            ? "\n严格保持原照片的街道空间透视、周围建筑结构与自然光影一致，呈现逼真实景摄影效果。"
            : "\nStrictly preserve the original camera perspective, surrounding buildings, and natural daylight realism.";
      }

      const payload: Record<string, any> = { prompt: fullPrompt, aspectRatio, lang };
      if (mode === "edit" && uploadedImage) {
        const { base64, mimeType } = splitDataUrl(uploadedImage);
        payload.imageBase64 = base64;
        payload.mimeType = mimeType;
      }

      const res = await postAi<{ imageDataUrl: string; provider: string; model: string; note?: string }>(
        "/api/ai/render-design",
        payload,
        aiSettings
      );

      setResultImage(res.imageDataUrl);
      setResultMeta({ provider: res.provider, model: res.model, note: res.note });

      const compressedOut = await compressDataUrl(res.imageDataUrl, 1200, 0.84);
      const record: RenderRecord = {
        id: uuidv4(),
        mode,
        prompt: basePrompt.trim(),
        materials: selectedItems.map((x) => (lang === "zh" ? x.name : x.nameEn)),
        aspectRatio,
        beforeUrl: mode === "edit" && uploadedImage ? await compressDataUrl(uploadedImage, 960, 0.78) : undefined,
        imageUrl: compressedOut,
        provider: res.provider,
        model: res.model,
        createdAt: Date.now(),
      };
      await dbPut("renders", record);
      await reloadHistory();
    } catch (err: any) {
      setErrorMsg(err?.message || "Rendering failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateSingle = async () => {
    if (!inspectedItem || !singlePrompt.trim()) return;
    setSingleGenerating(true);
    setErrorMsg(null);
    try {
      const prompt = singleIsolated
        ? singlePrompt.trim()
        : `Architectural rendering of ${inspectedItem.nameEn} (${inspectedItem.descEn}) placed naturally in a restorative community public space, warm natural daylight, photorealistic landscape photography.`;

      const res = await postAi<{ imageDataUrl: string }>(
        "/api/ai/render-design",
        { prompt, aspectRatio: singleIsolated ? "1:1" : "16:9", lang },
        aiSettings
      );
      setSingleImage(res.imageDataUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || "Single asset render failed");
    } finally {
      setSingleGenerating(false);
    }
  };

  const handleSendSingleAssetToCanvas = async () => {
    if (!inspectedItem || !singleImage) return;
    const processed = singleIsolated ? await removeWhiteBackground(singleImage, 38) : singleImage;
    await onAddCanvasAsset({
      id: `mat-${inspectedItem.id}-${Date.now()}`,
      name: lang === "zh" ? inspectedItem.name : inspectedItem.nameEn,
      type: "image",
      src: processed,
    });
    setAddedToCanvasToast(true);
    setTimeout(() => setAddedToCanvasToast(false), 2500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {errorMsg && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-2">
            {errorMsg.includes("API") && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
              >
                {t.goConfigureApi}
              </button>
            )}
            <button type="button" onClick={() => setErrorMsg(null)}>
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: 65-Item Material Database */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 shadow-sm flex flex-col max-h-[82vh] overflow-hidden">
          <div className="p-4 border-b border-stone-200 bg-stone-50 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                  <Layers size={16} className="text-teal-600" />
                  {t.matLibTitle}
                </h2>
                <p className="text-[11px] text-stone-500 mt-0.5">{t.matLibSub}</p>
              </div>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedItems([])}
                  className="text-[11px] text-rose-600 hover:underline shrink-0"
                >
                  {t.clearSelection}({selectedItems.length})
                </button>
              )}
            </div>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchMatPlaceholder}
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:border-teal-500 outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCategory("all")}
                className={`text-[11px] px-2.5 py-1 rounded-full font-medium transition-colors ${
                  activeCategory === "all"
                    ? "bg-stone-900 text-white"
                    : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                }`}
              >
                {t.allCategories}
              </button>
              {MATERIAL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`text-[11px] px-2.5 py-1 rounded-full font-medium transition-colors ${
                    activeCategory === cat.id
                      ? "bg-teal-600 text-white"
                      : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {lang === "zh" ? cat.name.replace(/类$/, "") : cat.nameEn}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
            {filteredCategories.map((cat) => (
              <div key={cat.id}>
                <div className="mb-2">
                  <h3 className="text-xs font-bold text-stone-800">{lang === "zh" ? cat.name : cat.nameEn}</h3>
                  <p className="text-[11px] text-stone-400">{lang === "zh" ? cat.description : cat.descriptionEn}</p>
                </div>
                <div className="space-y-2">
                  {cat.items.map((item) => {
                    const checked = selectedItems.some((x) => x.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 ${
                          checked
                            ? "bg-teal-50/70 border-teal-400"
                            : "bg-white border-stone-200 hover:border-stone-300"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSelect(item)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                checked
                                  ? "bg-teal-600 border-teal-600 text-white"
                                  : "border-stone-300 bg-white"
                              }`}
                            >
                              {checked ? <Check size={11} /> : <Plus size={10} className="text-stone-400" />}
                            </span>
                            <span className="truncate">{lang === "zh" ? item.name : item.nameEn}</span>
                          </div>
                          <p className="text-[11px] text-stone-500 mt-1 pl-5 leading-relaxed">
                            {lang === "zh" ? item.desc : item.descEn}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => openSingleItem(item)}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-teal-600 hover:text-white text-stone-600 text-[11px] font-semibold transition-colors"
                        >
                          {t.singleDraw}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Renderer + History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-stone-100 bg-stone-50 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-stone-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMode("generate")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                    mode === "generate" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                  }`}
                >
                  <ImagePlus size={15} /> {t.modeTxt2Img}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                    mode === "edit" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                  }`}
                >
                  <Edit3 size={15} /> {t.modeImg2Img}
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-stone-500">{t.aspectRatio}:</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="border border-stone-200 rounded-lg px-2.5 py-1.5 bg-white text-xs font-medium outline-none focus:border-teal-500"
                >
                  <option value="16:9">{t.ratioLandscape}</option>
                  <option value="4:3">4:3</option>
                  <option value="1:1">{t.ratioSquare}</option>
                  <option value="3:4">3:4</option>
                  <option value="9:16">{t.ratioPortrait}</option>
                </select>
              </div>
            </div>

            {mode === "edit" && (
              <div className="p-5 border-b border-stone-100 bg-stone-50/40">
                <label className="block text-xs font-bold text-stone-700 mb-2.5">{t.baseSceneLabel}</label>
                {uploadedImage ? (
                  <div className="relative inline-block">
                    <img
                      src={uploadedImage}
                      alt="Base street"
                      className="h-44 rounded-xl object-cover border border-stone-200"
                    />
                    <button
                      type="button"
                      onClick={() => setUploadedImage(null)}
                      className="absolute -top-2 -right-2 p-1 rounded-full bg-white border border-stone-200 text-stone-500 hover:text-rose-600 shadow"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer border-2 border-dashed border-stone-300 hover:border-teal-500 rounded-xl p-6 flex flex-col items-center justify-center text-stone-500 transition-colors">
                    <ImagePlus size={26} className="mb-2 text-stone-400" />
                    <span className="text-xs font-semibold text-stone-700">{t.uploadBaseScene}</span>
                    <input type="file" accept="image/*" onChange={handleUploadBase} className="hidden" />
                  </label>
                )}
              </div>
            )}

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">{t.promptLabel}</label>
                <textarea
                  rows={3}
                  value={basePrompt}
                  onChange={(e) => setBasePrompt(e.target.value)}
                  className="w-full p-3 text-xs leading-relaxed bg-stone-50 border border-stone-200 rounded-xl focus:border-teal-500 outline-none resize-none"
                />
              </div>

              {selectedItems.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium text-stone-500 mb-1.5">{t.selectedMatsNote}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedItems.map((it) => (
                      <span
                        key={it.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium"
                      >
                        {lang === "zh" ? it.name : it.nameEn}
                        <button type="button" onClick={() => toggleSelect(it)}>
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateMain}
                disabled={generating || (mode === "edit" && !uploadedImage)}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-stone-300 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                {generating ? (
                  <>
                    <Loader2 size={17} className="animate-spin" /> {t.renderingBtn}
                  </>
                ) : (
                  <>
                    <Sparkles size={17} /> {t.renderDesignBtn}
                  </>
                )}
              </button>
            </div>
          </div>

          {resultImage && (
            <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-stone-100 bg-stone-50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-stone-800">{t.renderResultTitle}</span>
                  {resultMeta?.model && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-200/70 text-stone-600">
                      {resultMeta.provider} · {resultMeta.model}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSendToCanvas(resultImage, "Rendered_Scene")}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Paintbrush size={12} /> {t.sendToCanvas}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToSurvey(resultImage, "Rendered_Design")}
                    className="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:border-teal-400 text-stone-700 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <ClipboardList size={12} /> {t.sendToSurvey}
                  </button>
                  <a
                    href={resultImage}
                    download={`citycure_render_${Date.now()}.png`}
                    className="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-700 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Download size={12} /> {t.download}
                  </a>
                </div>
              </div>

              {resultMeta?.note && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  {resultMeta.note}
                </div>
              )}

              <div className="p-4">
                {mode === "edit" && uploadedImage ? (
                  <BeforeAfterSlider
                    beforeUrl={uploadedImage}
                    afterUrl={resultImage}
                    beforeLabel={t.beforeLabel}
                    afterLabel={t.afterLabel}
                  />
                ) : (
                  <img
                    src={resultImage}
                    alt="Rendered design"
                    className="w-full rounded-xl object-contain max-h-[500px] bg-stone-900"
                  />
                )}
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
              <div className="text-xs font-bold text-stone-700 mb-3">
                {t.recentRenders} ({history.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {history.slice(0, 8).map((rec) => (
                  <div
                    key={rec.id}
                    className="group relative rounded-xl overflow-hidden border border-stone-200 bg-stone-100 aspect-[4/3] cursor-pointer"
                    onClick={() => {
                      setResultImage(rec.imageUrl);
                      if (rec.beforeUrl) {
                        setUploadedImage(rec.beforeUrl);
                        setMode("edit");
                      } else {
                        setMode("generate");
                      }
                    }}
                  >
                    <img src={rec.imageUrl} alt="history" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dbDelete("renders", rec.id).then(reloadHistory);
                      }}
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-rose-600"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single-Material Modal */}
      {inspectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div>
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <Sparkles size={16} className="text-teal-600" />
                  {t.singleModalTitle}: {lang === "zh" ? inspectedItem.name : inspectedItem.nameEn}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {lang === "zh" ? inspectedItem.desc : inspectedItem.descEn}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const txt =
                      lang === "zh"
                        ? `【${inspectedItem.name}】${inspectedItem.desc}`
                        : `[${inspectedItem.nameEn}] ${inspectedItem.descEn}`;
                    navigator.clipboard.writeText(txt);
                    setSingleCopied(true);
                    setTimeout(() => setSingleCopied(false), 1800);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-600 hover:bg-stone-100 flex items-center gap-1"
                >
                  {singleCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {singleCopied ? t.copied : t.copySpec}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedItem(null)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 flex flex-col gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 bg-teal-50/70 border border-teal-200 rounded-xl p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={singleIsolated}
                    onChange={(e) => setSingleIsolated(e.target.checked)}
                    className="accent-teal-600"
                  />
                  <span>{t.isolatedWhiteCheck}</span>
                </label>

                <textarea
                  rows={6}
                  value={singlePrompt}
                  onChange={(e) => setSinglePrompt(e.target.value)}
                  className="w-full p-3 text-xs border border-stone-200 rounded-xl focus:border-teal-500 outline-none resize-none"
                />

                <button
                  type="button"
                  onClick={handleGenerateSingle}
                  disabled={singleGenerating}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-stone-300 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  {singleGenerating ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  {singleGenerating ? t.generatingShort : t.genSingleBtn}
                </button>
              </div>

              <div className="md:col-span-7 bg-stone-100 rounded-xl border border-stone-200 min-h-[280px] flex flex-col items-center justify-center p-4 relative">
                {singleImage ? (
                  <>
                    <img
                      src={singleImage}
                      alt={inspectedItem.name}
                      className="max-h-[340px] object-contain rounded-lg"
                    />
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleSendSingleAssetToCanvas}
                        className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Scissors size={14} />
                        {addedToCanvasToast ? t.addedToCanvas : t.addCutoutToCanvas}
                      </button>
                      <a
                        href={singleImage}
                        download={`${inspectedItem.nameEn}.png`}
                        className="px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-stone-50"
                      >
                        <Download size={14} /> {t.downloadPng}
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-stone-400 text-xs">{t.singleEmptyHint}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
