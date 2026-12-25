import React, { useState, useRef, useEffect } from "react";
import { Stage, Layer, Image as KonvaImage, Line, Text, Group, Transformer, Rect } from "react-konva";
import {
  ArrowLeft,
  Upload,
  Trash2,
  PenTool,
  Box,
  Wand2,
  Eraser,
  Undo2,
  Redo2,
  Download,
  Loader2,
  Search,
  Plus,
  ZoomIn,
  ZoomOut,
  ClipboardList,
  Sparkles,
  SlidersHorizontal,
  X,
  AlertCircle,
  Layers,
  RotateCcw,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { AiSettings } from "../../types/ai";
import { MATERIAL_CATEGORIES } from "../../data/materials";
import { postAi } from "../../lib/aiClient";
import { dbDelete, dbGetAll, dbPut } from "../../lib/localDb";
import {
  compressDataUrl,
  compressImageFile,
  downloadDataUrl,
  removeWhiteBackground,
  splitDataUrl,
} from "../../lib/imageUtils";
import { BeforeAfterSlider } from "../../components/BeforeAfterSlider";
import { Lang, UI_TEXT } from "../../i18n";

export interface CanvasAsset {
  id: string;
  name: string;
  type: "image" | "emoji";
  src: string;
  createdAt?: number;
}

export interface SceneVersion {
  id: string;
  label: string;
  imageUrl: string;
  createdAt: number;
}

export interface StreetScene {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  originalUrl: string;
  versions: SceneVersion[];
  createdAt: number;
}

type Mode = "draw" | "assets" | "ai-sketch" | "erase";

interface LineData {
  id: string;
  points: number[];
  color: string;
  strokeWidth: number;
}

interface PlacedAsset {
  id: string;
  assetId: string;
  type: "image" | "emoji";
  x: number;
  y: number;
  scale: number;
  rotation: number;
  src: string;
}

const BUILTIN_ASSETS: (CanvasAsset & { nameEn: string })[] = [
  { id: "emoji-bench", name: "木制长椅", nameEn: "Bench", type: "emoji", src: "🪑" },
  { id: "emoji-plant", name: "盆栽绿植", nameEn: "Potted Plant", type: "emoji", src: "🪴" },
  { id: "emoji-tree", name: "行道乔木", nameEn: "Street Tree", type: "emoji", src: "🌳" },
  { id: "emoji-flower", name: "花卉花箱", nameEn: "Flower Box", type: "emoji", src: "🌺" },
  { id: "emoji-lamp", name: "复古路灯", nameEn: "Lamp", type: "emoji", src: "🏮" },
  { id: "emoji-trash", name: "分类垃圾桶", nameEn: "Bin", type: "emoji", src: "🗑️" },
  { id: "emoji-awning", name: "遮阳篷", nameEn: "Awning", type: "emoji", src: "⛺" },
  { id: "emoji-bike", name: "单车停放", nameEn: "Bicycle", type: "emoji", src: "🚲" },
];

const BRUSH_COLORS = ["#ffffff", "#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#1c1917"];

const SKETCH_STYLES = [
  { id: "realistic", zh: "写实 3D", en: "Realistic" },
  { id: "clay", zh: "黏土模型", en: "Clay" },
  { id: "lowpoly", zh: "低多边形", en: "Low Poly" },
  { id: "cartoon", zh: "插画卡通", en: "Cartoon" },
  { id: "metallic", zh: "金属质感", en: "Metallic" },
  { id: "glass", zh: "半透明玻璃", en: "Glass" },
];

const getAssetImgUrl = (url: string, runtimeMode: "server" | "browser") => {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
  if (runtimeMode === "browser") return url;
  if (typeof window !== "undefined" && url.includes(window.location.host)) return url;
  return `/api/proxy-image?url=${encodeURIComponent(url)}`;
};

const AssetNode: React.FC<{
  asset: PlacedAsset;
  isSelected: boolean;
  runtimeMode: "server" | "browser";
  onSelect: () => void;
  onChange: (next: PlacedAsset) => void;
  mode: Mode;
}> = ({ asset, isSelected, runtimeMode, onSelect, onChange, mode }) => {
  const shapeRef = useRef<any>(null);
  const trRef = useRef<any>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgSize, setImgSize] = useState({ width: 120, height: 120 });

  useEffect(() => {
    if (asset.type !== "image") return;
    const image = new window.Image();
    image.crossOrigin = "Anonymous";
    image.src = getAssetImgUrl(asset.src, runtimeMode);
    image.onload = () => {
      setImg(image);
      const maxSize = 160;
      const ratio = Math.min(maxSize / image.width, maxSize / image.height);
      setImgSize({ width: image.width * ratio, height: image.height * ratio });
    };
  }, [asset.src, asset.type, runtimeMode]);

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, img]);

  return (
    <>
      <Group
        ref={shapeRef}
        x={asset.x}
        y={asset.y}
        scaleX={asset.scale}
        scaleY={asset.scale}
        rotation={asset.rotation}
        draggable={mode === "assets"}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onChange({ ...asset, x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current;
          if (!node) return;
          const sx = node.scaleX();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            ...asset,
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            scale: Math.max(0.2, Math.min(5, asset.scale * sx)),
          });
        }}
      >
        {asset.type === "emoji" ? (
          <Text
            text={asset.src}
            fontSize={96}
            offsetX={48}
            offsetY={48}
            shadowColor="rgba(0,0,0,0.45)"
            shadowBlur={12}
            shadowOffsetX={6}
            shadowOffsetY={6}
          />
        ) : img ? (
          <KonvaImage
            image={img}
            width={imgSize.width}
            height={imgSize.height}
            offsetX={imgSize.width / 2}
            offsetY={imgSize.height / 2}
            shadowColor="rgba(0,0,0,0.4)"
            shadowBlur={12}
            shadowOffsetX={4}
            shadowOffsetY={6}
          />
        ) : (
          <Group offsetX={50} offsetY={50}>
            <Rect
              width={100}
              height={100}
              fill="rgba(255,255,255,0.12)"
              stroke="#ffffff"
              strokeWidth={1}
              dash={[5, 5]}
              cornerRadius={10}
            />
            <Text text="..." fontSize={14} fill="#ffffff" width={100} align="center" y={42} />
          </Group>
        )}
      </Group>
      {isSelected && mode === "assets" && (
        <Transformer
          ref={trRef}
          boundBoxFunc={(oldBox, newBox) => (newBox.width < 24 || newBox.height < 24 ? oldBox : newBox)}
        />
      )}
    </>
  );
};

interface Props {
  isActive: boolean;
  lang: Lang;
  runtimeMode: "server" | "browser";
  aiSettings: AiSettings;
  incomingScene?: { imageUrl: string; title?: string; nonce: number } | null;
  assetsNonce: number;
  onOpenSettings: () => void;
  onSendToSurvey: (imageUrl: string, title?: string) => void;
}

export function CanvasStudioModule({
  isActive,
  lang,
  runtimeMode,
  aiSettings,
  incomingScene,
  assetsNonce,
  onOpenSettings,
  onSendToSurvey,
}: Props) {
  const t = UI_TEXT[lang];
  const [scenes, setScenes] = useState<StreetScene[]>([]);
  const [activeScene, setActiveScene] = useState<StreetScene | null>(null);
  const [customAssets, setCustomAssets] = useState<CanvasAsset[]>([]);
  const [isUploadingScene, setIsUploadingScene] = useState(false);

  const [mode, setMode] = useState<Mode>("assets");
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 560 });
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);

  const [lines, setLines] = useState<LineData[]>([]);
  const [redoLines, setRedoLines] = useState<LineData[]>([]);
  const [eraseLines, setEraseLines] = useState<LineData[]>([]);
  const [redoEraseLines, setRedoEraseLines] = useState<LineData[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#10b981");
  const [brushWidth, setBrushWidth] = useState(6);
  const [eraseWidth, setEraseWidth] = useState(28);

  const [placedAssets, setPlacedAssets] = useState<PlacedAsset[]>([]);
  const [redoPlacedAssets, setRedoPlacedAssets] = useState<PlacedAsset[]>([]);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);
  const [selectedLibraryAsset, setSelectedLibraryAsset] = useState<CanvasAsset | null>(null);
  const [assetSubTab, setAssetSubTab] = useState<"mine" | "community" | "search">("mine");
  const [autoCutoutOnUpload, setAutoCutoutOnUpload] = useState(true);

  const sketchCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isSketching, setIsSketching] = useState(false);
  const [sketchLines, setSketchLines] = useState<LineData[]>([]);
  const [sketchStyle, setSketchStyle] = useState("realistic");

  const [searchKeyword, setSearchKeyword] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const [generatingMatId, setGeneratingMatId] = useState<string | null>(null);

  const [magicNote, setMagicNote] = useState("");
  const [isAiBusy, setIsAiBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const reloadScenes = async () => {
    const list = await dbGetAll<StreetScene>("scenes");
    setScenes(list);
  };

  const reloadAssets = async () => {
    const list = await dbGetAll<CanvasAsset & { id: string }>("assets");
    setCustomAssets(list);
  };

  useEffect(() => {
    reloadScenes();
    reloadAssets();
  }, [assetsNonce]);

  useEffect(() => {
    if (!incomingScene?.imageUrl) return;
    (async () => {
      const id = uuidv4();
      const compressed = await compressDataUrl(incomingScene.imageUrl, 1400, 0.85);
      const now = Date.now();
      const newScene: StreetScene = {
        id,
        name: incomingScene.title || `Scene_${new Date().toLocaleTimeString()}`,
        description: lang === "zh" ? "从其他模块导入精修" : "Imported from Studio",
        imageUrl: compressed,
        originalUrl: compressed,
        versions: [{ id: uuidv4(), label: lang === "zh" ? "原图" : "Original", imageUrl: compressed, createdAt: now }],
        createdAt: now,
      };
      await dbPut("scenes", newScene);
      await reloadScenes();
      openScene(newScene);
    })();
  }, [incomingScene?.nonce]);

  const openScene = (scene: StreetScene) => {
    setActiveScene(scene);
    setLines([]);
    setRedoLines([]);
    setEraseLines([]);
    setRedoEraseLines([]);
    setPlacedAssets([]);
    setRedoPlacedAssets([]);
    setSelectedPlacedId(null);
    setErrorMsg(null);
  };

  useEffect(() => {
    if (!activeScene?.imageUrl) {
      setBgImage(null);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => setBgImage(img);
    img.src = activeScene.imageUrl;
  }, [activeScene?.imageUrl]);

  useEffect(() => {
    if (!isActive) return;
    const update = () => {
      if (containerRef.current) {
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        if (w > 100 && h > 100) setDimensions({ width: w, height: h });
      }
    };
    const raf = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
    };
  }, [activeScene, isActive]);

  useEffect(() => {
    const canvas = sketchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    sketchLines.forEach((line) => {
      ctx.beginPath();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = line.strokeWidth;
      for (let i = 0; i < line.points.length; i += 2) {
        if (i === 0) ctx.moveTo(line.points[i], line.points[i + 1]);
        else ctx.lineTo(line.points[i], line.points[i + 1]);
      }
      ctx.stroke();
    });
  }, [sketchLines, mode]);

  const handleUploadScenes = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploadingScene(true);
    setErrorMsg(null);
    try {
      let lastCreated: StreetScene | null = null;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const dataUrl = await compressImageFile(file, 1400, 1400, 0.85);
        const now = Date.now() + i;
        const scene: StreetScene = {
          id: uuidv4(),
          name: file.name.replace(/\.[^/.]+$/, ""),
          description: lang === "zh" ? "本地上传街景" : "Uploaded street scene",
          imageUrl: dataUrl,
          originalUrl: dataUrl,
          versions: [{ id: uuidv4(), label: lang === "zh" ? "原图" : "Original", imageUrl: dataUrl, createdAt: now }],
          createdAt: now,
        };
        await dbPut("scenes", scene);
        lastCreated = scene;
      }
      await reloadScenes();
      if (files.length === 1 && lastCreated) openScene(lastCreated);
    } catch (err: any) {
      setErrorMsg(err?.message || "Scene upload failed");
    } finally {
      setIsUploadingScene(false);
      e.target.value = "";
    }
  };

  const pushSceneVersion = async (newImageUrl: string, label: string) => {
    if (!activeScene) return;
    const compressed = await compressDataUrl(newImageUrl, 1400, 0.86);
    const updated: StreetScene = {
      ...activeScene,
      imageUrl: compressed,
      versions: [...activeScene.versions, { id: uuidv4(), label, imageUrl: compressed, createdAt: Date.now() }],
    };
    await dbPut("scenes", updated);
    setActiveScene(updated);
    await reloadScenes();
  };

  const bgRect = (() => {
    if (!bgImage) return { x: 0, y: 0, width: dimensions.width, height: dimensions.height };
    const scale = Math.min(dimensions.width / bgImage.width, dimensions.height / bgImage.height);
    const w = bgImage.width * scale;
    const h = bgImage.height * scale;
    return { x: (dimensions.width - w) / 2, y: (dimensions.height - h) / 2, width: w, height: h };
  })();

  const handleStageMouseDown = (e: any) => {
    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) return;

    if (mode === "assets") {
      const clickedOnEmpty =
        e.target === stage || e.target.name() === "bg-image" || e.target.name() === "stage-backdrop";
      if (clickedOnEmpty) {
        if (selectedLibraryAsset) {
          const placed: PlacedAsset = {
            id: uuidv4(),
            assetId: selectedLibraryAsset.id,
            type: selectedLibraryAsset.type,
            x: pos.x,
            y: pos.y,
            scale: 1,
            rotation: 0,
            src: selectedLibraryAsset.src,
          };
          setPlacedAssets((prev) => [...prev, placed]);
          setRedoPlacedAssets([]);
          setSelectedPlacedId(placed.id);
          setSelectedLibraryAsset(null);
        } else {
          setSelectedPlacedId(null);
        }
      }
      return;
    }

    if (mode === "draw") {
      setIsDrawing(true);
      setLines((prev) => [...prev, { id: uuidv4(), points: [pos.x, pos.y], color: brushColor, strokeWidth: brushWidth }]);
      setRedoLines([]);
    } else if (mode === "erase") {
      setIsDrawing(true);
      setEraseLines((prev) => [
        ...prev,
        { id: uuidv4(), points: [pos.x, pos.y], color: "rgba(239,68,68,0.55)", strokeWidth: eraseWidth },
      ]);
      setRedoEraseLines([]);
    }
  };

  const handleStageMouseMove = (e: any) => {
    if (!isDrawing) return;
    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) return;

    if (mode === "draw") {
      setLines((prev) => {
        if (prev.length === 0) return prev;
        const copy = [...prev];
        copy[copy.length - 1] = { ...copy[copy.length - 1], points: [...copy[copy.length - 1].points, pos.x, pos.y] };
        return copy;
      });
    } else if (mode === "erase") {
      setEraseLines((prev) => {
        if (prev.length === 0) return prev;
        const copy = [...prev];
        copy[copy.length - 1] = { ...copy[copy.length - 1], points: [...copy[copy.length - 1].points, pos.x, pos.y] };
        return copy;
      });
    }
  };

  const handleStageMouseUp = () => setIsDrawing(false);

  const handleUndo = () => {
    if (mode === "draw" && lines.length > 0) {
      setRedoLines((r) => [...r, lines[lines.length - 1]]);
      setLines((l) => l.slice(0, -1));
    } else if (mode === "erase" && eraseLines.length > 0) {
      setRedoEraseLines((r) => [...r, eraseLines[eraseLines.length - 1]]);
      setEraseLines((l) => l.slice(0, -1));
    } else if (mode === "assets" && placedAssets.length > 0) {
      setRedoPlacedAssets((r) => [...r, placedAssets[placedAssets.length - 1]]);
      setPlacedAssets((p) => p.slice(0, -1));
      setSelectedPlacedId(null);
    }
  };

  const handleRedo = () => {
    if (mode === "draw" && redoLines.length > 0) {
      setLines((l) => [...l, redoLines[redoLines.length - 1]]);
      setRedoLines((r) => r.slice(0, -1));
    } else if (mode === "erase" && redoEraseLines.length > 0) {
      setEraseLines((l) => [...l, redoEraseLines[redoEraseLines.length - 1]]);
      setRedoEraseLines((r) => r.slice(0, -1));
    } else if (mode === "assets" && redoPlacedAssets.length > 0) {
      setPlacedAssets((p) => [...p, redoPlacedAssets[redoPlacedAssets.length - 1]]);
      setRedoPlacedAssets((r) => r.slice(0, -1));
    }
  };

  const handleCustomAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 720, 0.85);
      const finalSrc = autoCutoutOnUpload ? await removeWhiteBackground(compressed, 32) : compressed;
      const asset: CanvasAsset = {
        id: uuidv4(),
        name: file.name.replace(/\.[^/.]+$/, ""),
        type: "image",
        src: finalSrc,
        createdAt: Date.now(),
      };
      await dbPut("assets", asset);
      await reloadAssets();
      setSelectedLibraryAsset(asset);
    } catch (err: any) {
      setErrorMsg(err?.message || "Asset upload failed");
    } finally {
      e.target.value = "";
    }
  };

  const handleQuickGenMaterialAsset = async (item: { id: string; name: string; nameEn: string; descEn: string }) => {
    setGeneratingMatId(item.id);
    setErrorMsg(null);
    try {
      const prompt = `High-quality architectural 3D cutout asset of ${item.nameEn} (${item.descEn}), realistic material, front 3/4 view, completely isolated on a solid pure white background (#FFFFFF) with no ground clutter.`;
      const res = await postAi<{ imageDataUrl: string }>(
        "/api/ai/render-design",
        { prompt, aspectRatio: "1:1", lang },
        aiSettings
      );
      const transparent = await removeWhiteBackground(res.imageDataUrl, 38);
      const newAsset: CanvasAsset = {
        id: `mat-${item.id}-${Date.now()}`,
        name: lang === "zh" ? item.name : item.nameEn,
        type: "image",
        src: transparent,
        createdAt: Date.now(),
      };
      await dbPut("assets", newAsset);
      await reloadAssets();
      setSelectedLibraryAsset(newAsset);
      setAssetSubTab("mine");
    } catch (err: any) {
      setErrorMsg(err?.message || "Asset generation failed");
    } finally {
      setGeneratingMatId(null);
    }
  };

  const handleSketchTo3D = async () => {
    if (sketchLines.length === 0 || !sketchCanvasRef.current) return;
    setIsAiBusy(true);
    setBusyLabel(lang === "zh" ? "AI 正在将草图转为 3D 透明素材..." : "Converting sketch to 3D cutout...");
    setErrorMsg(null);
    try {
      const c = sketchCanvasRef.current;
      const tmp = document.createElement("canvas");
      tmp.width = c.width;
      tmp.height = c.height;
      const ctx = tmp.getContext("2d")!;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(c, 0, 0);
      const { base64, mimeType } = splitDataUrl(tmp.toDataURL("image/jpeg", 0.9));

      const res = await postAi<{ imageDataUrl: string }>(
        "/api/ai/sketch-to-3d",
        { imageBase64: base64, mimeType, sketchStyle, lang },
        aiSettings
      );
      const transparent = await removeWhiteBackground(res.imageDataUrl, 40);
      const styleObj = SKETCH_STYLES.find((s) => s.id === sketchStyle);
      const asset: CanvasAsset = {
        id: `sketch-${Date.now()}`,
        name: `3D (${lang === "zh" ? styleObj?.zh : styleObj?.en})`,
        type: "image",
        src: transparent,
        createdAt: Date.now(),
      };
      await dbPut("assets", asset);
      await reloadAssets();
      setSketchLines([]);
      setSelectedLibraryAsset(asset);
      setMode("assets");
      setAssetSubTab("mine");
    } catch (err: any) {
      setErrorMsg(err?.message || "Sketch-to-3D failed");
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleApplyErasure = async () => {
    if (eraseLines.length === 0 || !bgImage || !activeScene) return;
    setIsAiBusy(true);
    setBusyLabel(lang === "zh" ? "AI 正在消除涂抹物体并修复背景..." : "Removing marked objects & inpainting...");
    setErrorMsg(null);
    try {
      const combined = document.createElement("canvas");
      combined.width = Math.round(bgRect.width);
      combined.height = Math.round(bgRect.height);
      const ctx = combined.getContext("2d")!;
      ctx.drawImage(bgImage, 0, 0, combined.width, combined.height);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(255, 0, 0, 0.58)";
      eraseLines.forEach((line) => {
        ctx.lineWidth = line.strokeWidth;
        ctx.beginPath();
        ctx.moveTo(line.points[0] - bgRect.x, line.points[1] - bgRect.y);
        for (let i = 2; i < line.points.length; i += 2) {
          ctx.lineTo(line.points[i] - bgRect.x, line.points[i + 1] - bgRect.y);
        }
        ctx.stroke();
      });
      ctx.restore();

      const { base64, mimeType } = splitDataUrl(combined.toDataURL("image/png"));
      const res = await postAi<{ imageDataUrl: string }>(
        "/api/ai/erase",
        { imageBase64: base64, mimeType, lang },
        aiSettings
      );

      await pushSceneVersion(
        res.imageDataUrl,
        lang === "zh" ? `AI 消除 v${activeScene.versions.length}` : `Erased v${activeScene.versions.length}`
      );
      setEraseLines([]);
      setRedoEraseLines([]);
    } catch (err: any) {
      setErrorMsg(err?.message || "AI Eraser failed");
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleMagicRender = async () => {
    if (!stageRef.current || !activeScene) return;
    setSelectedPlacedId(null);
    setIsAiBusy(true);
    setBusyLabel(lang === "zh" ? "AI 正在将拼贴素材与涂鸦融合为实景照片..." : "Blending collage into photorealistic streetscape...");
    setErrorMsg(null);
    try {
      await new Promise((r) => setTimeout(r, 80));
      const dataUrl = stageRef.current.toDataURL({
        x: bgRect.x,
        y: bgRect.y,
        width: bgRect.width,
        height: bgRect.height,
        pixelRatio: 1.5,
      });
      const { base64, mimeType } = splitDataUrl(dataUrl);
      const res = await postAi<{ imageDataUrl: string }>(
        "/api/ai/magic-render",
        { imageBase64: base64, mimeType, customInstruction: magicNote, lang },
        aiSettings
      );

      await pushSceneVersion(
        res.imageDataUrl,
        lang === "zh" ? `实景融合 v${activeScene.versions.length}` : `Render v${activeScene.versions.length}`
      );
      setPlacedAssets([]);
      setRedoPlacedAssets([]);
      setLines([]);
      setRedoLines([]);
    } catch (err: any) {
      setErrorMsg(err?.message || "Magic Render failed");
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleSearchAssets = async () => {
    if (!searchKeyword.trim()) return;
    setIsSearching(true);
    setSearchResults([]);
    setErrorMsg(null);
    try {
      const res = await postAi<{ urls: string[] }>(
        "/api/ai/search-assets",
        { keyword: searchKeyword.trim(), lang },
        aiSettings
      );
      setSearchResults(res.urls || []);
    } catch (err: any) {
      setErrorMsg(err?.message || "Asset search failed");
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddSearchedUrl = async (url: string) => {
    const asset: CanvasAsset = {
      id: uuidv4(),
      name: searchKeyword.trim() || "Web Asset",
      type: "image",
      src: url,
      createdAt: Date.now(),
    };
    await dbPut("assets", asset);
    await reloadAssets();
    setSelectedLibraryAsset(asset);
    setAssetSubTab("mine");
  };

  const placeAssetAtCenter = (asset: CanvasAsset) => {
    const placed: PlacedAsset = {
      id: uuidv4(),
      assetId: asset.id,
      type: asset.type,
      x: dimensions.width / 2,
      y: dimensions.height / 2,
      scale: 1,
      rotation: 0,
      src: asset.src,
    };
    setPlacedAssets((prev) => [...prev, placed]);
    setRedoPlacedAssets([]);
    setSelectedPlacedId(placed.id);
    setMode("assets");
  };

  const handleDownloadCanvas = () => {
    if (!stageRef.current || !activeScene) return;
    setSelectedPlacedId(null);
    setTimeout(() => {
      const url = stageRef.current.toDataURL({
        x: bgRect.x,
        y: bgRect.y,
        width: bgRect.width,
        height: bgRect.height,
        pixelRatio: 2,
      });
      downloadDataUrl(url, `${activeScene.name}_canvas_${Date.now()}.png`);
    }, 60);
  };

  const localizedBuiltins: CanvasAsset[] = BUILTIN_ASSETS.map((a) => ({
    id: a.id,
    name: lang === "zh" ? a.name : a.nameEn,
    type: a.type,
    src: a.src,
  }));
  const allAssets = [...customAssets, ...localizedBuiltins];

  if (!activeScene) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">{t.canvasHomeTitle}</h1>
            <p className="text-xs text-stone-500 mt-1">{t.canvasHomeSub}</p>
          </div>
          <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm">
            {isUploadingScene ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {t.uploadScenesBtn}
            <input type="file" accept="image/*" multiple onChange={handleUploadScenes} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <label className="cursor-pointer rounded-2xl border-2 border-dashed border-stone-300 hover:border-teal-500 hover:bg-teal-50/40 bg-white aspect-[4/3] flex flex-col items-center justify-center p-6 text-center transition-all">
            {isUploadingScene ? (
              <Loader2 size={36} className="text-teal-600 animate-spin mb-3" />
            ) : (
              <Upload size={36} className="text-stone-400 mb-3" />
            )}
            <div className="text-sm font-bold text-stone-800">{t.dropSceneTitle}</div>
            <div className="text-xs text-stone-400 mt-1">{t.dropSceneSub}</div>
            <input type="file" accept="image/*" multiple onChange={handleUploadScenes} className="hidden" />
          </label>

          {scenes.map((scene) => (
            <div
              key={scene.id}
              onClick={() => openScene(scene)}
              className="group relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-900 aspect-[4/3] cursor-pointer shadow-sm hover:shadow-lg transition-all"
            >
              <img
                src={scene.imageUrl}
                alt={scene.name}
                className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent p-4 flex flex-col justify-end">
                <h3 className="text-white font-bold text-sm truncate">{scene.name}</h3>
                <p className="text-white/70 text-[11px] mt-0.5">
                  {scene.versions.length} {t.versionsCountSuffix} · {scene.description}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  dbDelete("scenes", scene.id).then(reloadScenes);
                }}
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 hover:bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-57px)] flex flex-col bg-stone-950 text-stone-100 overflow-hidden">
      <div className="px-4 py-2.5 bg-stone-900 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveScene(null)}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium flex items-center gap-1"
          >
            <ArrowLeft size={14} /> {t.backToGallery}
          </button>
          <span className="text-xs font-bold text-white truncate max-w-[180px]">{activeScene.name}</span>

          <div className="hidden md:flex items-center gap-1 ml-2 overflow-x-auto max-w-[340px]">
            {activeScene.versions.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveScene({ ...activeScene, imageUrl: v.imageUrl })}
                className={`px-2 py-1 rounded-md text-[11px] font-medium shrink-0 transition-colors ${
                  activeScene.imageUrl === v.imageUrl
                    ? "bg-teal-600 text-white"
                    : "bg-stone-800 text-stone-400 hover:text-white"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300"
            title={t.undo}
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300"
            title={t.redo}
          >
            <Redo2 size={15} />
          </button>
          {activeScene.versions.length > 1 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium flex items-center gap-1"
            >
              <SlidersHorizontal size={13} /> {t.beforeAfterBtn}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSendToSurvey(activeScene.imageUrl, activeScene.name)}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-teal-700 text-xs font-medium flex items-center gap-1 transition-colors"
          >
            <ClipboardList size={13} /> {t.sendToPrsBtn}
          </button>
          <button
            type="button"
            onClick={handleDownloadCanvas}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium flex items-center gap-1"
          >
            <Download size={13} /> {t.exportPngBtn}
          </button>
          <button
            type="button"
            onClick={handleMagicRender}
            disabled={isAiBusy}
            className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:bg-stone-700 text-white text-xs font-bold flex items-center gap-1.5 shadow"
          >
            <Sparkles size={14} /> {t.magicRenderBtn}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-950/90 border-b border-rose-800 text-rose-200 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-2">
            {errorMsg.includes("API") && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold"
              >
                {t.goConfigureApi}
              </button>
            )}
            <button type="button" onClick={() => setErrorMsg(null)}>
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-80 bg-stone-900 border-r border-stone-800 flex flex-col shrink-0 overflow-hidden">
          <div className="grid grid-cols-4 gap-1 p-2 border-b border-stone-800">
            {[
              { id: "assets" as Mode, icon: <Box size={15} />, label: t.toolAssets },
              { id: "draw" as Mode, icon: <PenTool size={15} />, label: t.toolDraw },
              { id: "ai-sketch" as Mode, icon: <Wand2 size={15} />, label: t.toolSketch3d },
              { id: "erase" as Mode, icon: <Eraser size={15} />, label: t.toolErase },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold flex flex-col items-center gap-1 transition-all ${
                  mode === m.id ? "bg-teal-600 text-white shadow" : "bg-stone-800/70 text-stone-400 hover:text-white"
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 custom-scrollbar">
            {mode === "assets" && (
              <>
                <div className="grid grid-cols-3 gap-1 bg-stone-950 p-1 rounded-xl text-[11px]">
                  {[
                    { id: "mine" as const, label: `${t.subTabMyAssets}(${allAssets.length})` },
                    { id: "community" as const, label: t.subTabCommunity },
                    { id: "search" as const, label: t.subTabSearch },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAssetSubTab(tab.id)}
                      className={`py-1.5 rounded-lg font-medium transition-colors ${
                        assetSubTab === tab.id ? "bg-stone-800 text-white" : "text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {assetSubTab === "mine" && (
                  <div className="space-y-3">
                    <label className="w-full cursor-pointer py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-center flex items-center justify-center gap-1.5">
                      <Plus size={14} /> {t.uploadCustomAsset}
                      <input type="file" accept="image/*" onChange={handleCustomAssetUpload} className="hidden" />
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-stone-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCutoutOnUpload}
                        onChange={(e) => setAutoCutoutOnUpload(e.target.checked)}
                        className="accent-teal-500"
                      />
                      {t.autoCutoutWhite}
                    </label>

                    {selectedLibraryAsset && (
                      <div className="p-2.5 rounded-xl bg-teal-950/70 border border-teal-700 text-[11px] text-teal-200 flex items-center justify-between gap-2">
                        <span>
                          {t.selectedAssetHintPrefix} 「{selectedLibraryAsset.name}」{t.selectedAssetHintSuffix}
                        </span>
                        <button
                          type="button"
                          onClick={() => placeAssetAtCenter(selectedLibraryAsset)}
                          className="px-2 py-1 rounded bg-teal-600 text-white font-semibold shrink-0"
                        >
                          {t.placeCenter}
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      {allAssets.map((a) => {
                        const active = selectedLibraryAsset?.id === a.id;
                        return (
                          <div
                            key={a.id}
                            onClick={() => setSelectedLibraryAsset(a)}
                            onDoubleClick={() => placeAssetAtCenter(a)}
                            className={`p-2 rounded-xl border cursor-pointer flex flex-col items-center gap-1 transition-all ${
                              active
                                ? "bg-teal-900/50 border-teal-500"
                                : "bg-stone-800/60 border-stone-800 hover:border-stone-600"
                            }`}
                          >
                            {a.type === "emoji" ? (
                              <span className="text-3xl leading-none py-1">{a.src}</span>
                            ) : (
                              <img
                                src={getAssetImgUrl(a.src, runtimeMode)}
                                alt={a.name}
                                className="w-12 h-12 object-contain rounded"
                              />
                            )}
                            <span className="text-[10px] text-stone-300 truncate w-full text-center">{a.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {assetSubTab === "community" && (
                  <div className="space-y-3">
                    <p className="text-[11px] text-stone-400">{t.communityQuickGenHint}</p>
                    {MATERIAL_CATEGORIES.map((cat) => (
                      <div key={cat.id} className="space-y-1.5">
                        <div className="text-[11px] font-bold text-teal-400 flex items-center gap-1">
                          <Layers size={11} /> {lang === "zh" ? cat.name : cat.nameEn}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {cat.items.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              disabled={generatingMatId !== null}
                              onClick={() => handleQuickGenMaterialAsset(item)}
                              className="text-[11px] px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-teal-600 text-stone-200 transition-colors flex items-center gap-1 disabled:opacity-50"
                              title={lang === "zh" ? item.desc : item.descEn}
                            >
                              {generatingMatId === item.id && <Loader2 size={10} className="animate-spin" />}
                              {lang === "zh" ? item.name : item.nameEn}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {assetSubTab === "search" && (
                  <div className="space-y-3">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={searchKeyword}
                        onChange={(e) => setSearchKeyword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSearchAssets()}
                        placeholder={t.searchAssetPlaceholder}
                        className="flex-1 px-3 py-2 text-xs bg-stone-950 border border-stone-700 rounded-xl outline-none focus:border-teal-500"
                      />
                      <button
                        type="button"
                        onClick={handleSearchAssets}
                        disabled={isSearching}
                        className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold"
                      >
                        {isSearching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {searchResults.map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => handleAddSearchedUrl(url)}
                          className="group relative rounded-xl overflow-hidden bg-stone-800 border border-stone-700 hover:border-teal-400 aspect-square"
                        >
                          <img
                            src={getAssetImgUrl(url, runtimeMode)}
                            alt="result"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-black/75 text-[10px] text-white py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {t.addToMyAssets}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedPlacedId && (
                  <div className="pt-3 border-t border-stone-800 space-y-2">
                    <div className="text-[11px] font-bold text-stone-400">{t.selectedObjOps}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPlacedAssets((prev) =>
                            prev.map((a) => (a.id === selectedPlacedId ? { ...a, scale: a.scale * 1.15 } : a))
                          )
                        }
                        className="py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs flex items-center justify-center gap-1"
                      >
                        <ZoomIn size={13} /> {t.enlarge}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPlacedAssets((prev) =>
                            prev.map((a) =>
                              a.id === selectedPlacedId ? { ...a, scale: Math.max(0.2, a.scale * 0.85) } : a
                            )
                          )
                        }
                        className="py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs flex items-center justify-center gap-1"
                      >
                        <ZoomOut size={13} /> {t.shrink}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlacedAssets((prev) => prev.filter((a) => a.id !== selectedPlacedId));
                          setSelectedPlacedId(null);
                        }}
                        className="py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-700 text-rose-100 text-xs flex items-center justify-center gap-1"
                      >
                        <Trash2 size={13} /> {t.delete}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {mode === "draw" && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-bold text-stone-300 mb-2">{t.brushColor}</div>
                  <div className="flex gap-2">
                    {BRUSH_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBrushColor(c)}
                        className={`w-7 h-7 rounded-full border-2 ${
                          brushColor === c ? "border-teal-400 scale-110" : "border-stone-700"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-300">{t.brushWidth}</span>
                    <span className="font-mono text-teal-400">{brushWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={28}
                    value={brushWidth}
                    onChange={(e) => setBrushWidth(Number(e.target.value))}
                    className="w-full accent-teal-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setLines([])}
                  className="w-full py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs text-stone-300 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw size={13} /> {t.clearDrawings}
                </button>
              </div>
            )}

            {mode === "ai-sketch" && (
              <div className="space-y-3">
                <div className="text-xs text-stone-400">{t.sketchHint}</div>
                <canvas
                  ref={sketchCanvasRef}
                  width={268}
                  height={220}
                  onMouseDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setIsSketching(true);
                    setSketchLines((prev) => [
                      ...prev,
                      { id: uuidv4(), points: [e.clientX - rect.left, e.clientY - rect.top], color: "#fff", strokeWidth: 3 },
                    ]);
                  }}
                  onMouseMove={(e) => {
                    if (!isSketching) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    const y = e.clientY - rect.top;
                    setSketchLines((prev) => {
                      if (prev.length === 0) return prev;
                      const copy = [...prev];
                      copy[copy.length - 1] = {
                        ...copy[copy.length - 1],
                        points: [...copy[copy.length - 1].points, x, y],
                      };
                      return copy;
                    });
                  }}
                  onMouseUp={() => setIsSketching(false)}
                  onMouseLeave={() => setIsSketching(false)}
                  className="w-full h-[220px] bg-stone-950 rounded-xl border border-stone-700 cursor-crosshair"
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {SKETCH_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSketchStyle(st.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium border ${
                        sketchStyle === st.id
                          ? "bg-teal-600 border-teal-500 text-white"
                          : "bg-stone-800 border-stone-700 text-stone-300"
                      }`}
                    >
                      {lang === "zh" ? st.zh : st.en}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSketchLines([])}
                    className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs text-stone-300"
                  >
                    {t.redraw}
                  </button>
                  <button
                    type="button"
                    onClick={handleSketchTo3D}
                    disabled={sketchLines.length === 0 || isAiBusy}
                    className="flex-1 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:bg-stone-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Wand2 size={14} /> {t.gen3dAssetBtn}
                  </button>
                </div>
              </div>
            )}

            {mode === "erase" && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-900/70 text-xs text-rose-200 leading-relaxed">
                  {t.eraseGuide}
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-300">{t.eraseSize}</span>
                    <span className="font-mono text-rose-400">{eraseWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={64}
                    value={eraseWidth}
                    onChange={(e) => setEraseWidth(Number(e.target.value))}
                    className="w-full accent-rose-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEraseLines([])}
                    className="px-3 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs text-stone-300"
                  >
                    {t.clearMask}
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyErasure}
                    disabled={eraseLines.length === 0 || isAiBusy}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-stone-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Eraser size={14} /> {t.applyEraseBtn}
                  </button>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-stone-800 space-y-2">
              <label className="block text-[11px] font-bold text-stone-400">{t.magicExtraLabel}</label>
              <input
                type="text"
                value={magicNote}
                onChange={(e) => setMagicNote(e.target.value)}
                placeholder={t.magicExtraPlaceholder}
                className="w-full px-3 py-2 text-xs bg-stone-950 border border-stone-700 rounded-xl outline-none focus:border-teal-500"
              />
            </div>
          </div>
        </aside>

        <div ref={containerRef} className="flex-1 relative bg-stone-950 overflow-hidden">
          <Stage
            ref={stageRef}
            width={dimensions.width}
            height={dimensions.height}
            onMouseDown={handleStageMouseDown}
            onMouseMove={handleStageMouseMove}
            onMouseUp={handleStageMouseUp}
            onTouchStart={handleStageMouseDown}
            onTouchMove={handleStageMouseMove}
            onTouchEnd={handleStageMouseUp}
          >
            <Layer>
              <Rect
                name="stage-backdrop"
                x={0}
                y={0}
                width={dimensions.width}
                height={dimensions.height}
                fill="#0c0a09"
              />
              {bgImage && (
                <KonvaImage
                  name="bg-image"
                  image={bgImage}
                  x={bgRect.x}
                  y={bgRect.y}
                  width={bgRect.width}
                  height={bgRect.height}
                />
              )}
              {lines.map((line) => (
                <Line
                  key={line.id}
                  points={line.points}
                  stroke={line.color}
                  strokeWidth={line.strokeWidth}
                  tension={0.4}
                  lineCap="round"
                  lineJoin="round"
                />
              ))}
              {placedAssets.map((a) => (
                <AssetNode
                  key={a.id}
                  asset={a}
                  isSelected={a.id === selectedPlacedId}
                  runtimeMode={runtimeMode}
                  onSelect={() => setSelectedPlacedId(a.id)}
                  onChange={(next) => setPlacedAssets((prev) => prev.map((x) => (x.id === a.id ? next : x)))}
                  mode={mode}
                />
              ))}
              {eraseLines.map((line) => (
                <Line
                  key={line.id}
                  points={line.points}
                  stroke={line.color}
                  strokeWidth={line.strokeWidth}
                  tension={0.3}
                  lineCap="round"
                  lineJoin="round"
                />
              ))}
            </Layer>
          </Stage>

          {isAiBusy && (
            <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center z-30">
              <Loader2 size={36} className="text-teal-400 animate-spin mb-3" />
              <div className="text-sm font-bold text-white">{busyLabel}</div>
              <div className="text-xs text-stone-400 mt-1">{t.busySub}</div>
            </div>
          )}
        </div>
      </div>

      {showCompareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl w-full max-w-4xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-800 flex items-center justify-between">
              <span className="text-sm font-bold text-white">{t.compareModalTitle}</span>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1 text-stone-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4">
              <BeforeAfterSlider
                beforeUrl={activeScene.originalUrl}
                afterUrl={activeScene.imageUrl}
                beforeLabel={t.origStreetLabel}
                afterLabel={t.currRenderLabel}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
