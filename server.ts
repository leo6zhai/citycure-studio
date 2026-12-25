import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { createServer as createViteServer } from "vite";
import {
  AiProvider,
  AiRequestConfig,
  SERVER_DEFAULTS,
  extractJsonFromText,
  generateOrEditImage,
  generateTextOrVision,
  searchStreetAssets,
  testProviderConnection,
} from "./server/aiRouter";

// Load .env.local first (if present), then .env
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
dotenv.config();

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const SKETCH_STYLE_PROMPTS: Record<string, { zh: string; en: string }> = {
  realistic: { zh: "逼真的3D渲染物体", en: "realistic, high-quality 3D rendered object" },
  cartoon: { zh: "卡通风格的3D渲染物体", en: "cartoon style 3D rendered object" },
  lowpoly: { zh: "低多边形风格的3D渲染物体", en: "low poly style 3D rendered object" },
  metallic: { zh: "具有金属质感的3D渲染物体", en: "3D rendered object with metallic material" },
  glass: { zh: "具有玻璃质感的半透明3D渲染物体", en: "translucent 3D rendered object with glass material" },
  clay: { zh: "具有黏土质感的3D渲染物体", en: "3D rendered object with clay material" },
};

function getValidatedMimeType(mimeType: unknown, fallback: string): string {
  if (typeof mimeType === "string" && ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return mimeType;
  }
  return fallback;
}

function sendError(res: express.Response, error: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, error);
  const err = error as { status?: number; message?: string };
  const status =
    typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({ error: err?.message || fallbackMessage });
}

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "0.0.0.0" || h.endsWith(".local")) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(h)) {
    return true;
  }
  return false;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3080;

  app.use(express.json({ limit: "50mb" }));

  // --- Health & Env Status (never exposes raw API keys) ---
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", app: "CityCure Studio", version: "2.0.0" });
  });

  app.get("/api/ai/status", (_req, res) => {
    res.json({
      envConfigured: {
        google: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
      },
      defaults: {
        googleTextModel: process.env.GEMINI_TEXT_MODEL || SERVER_DEFAULTS.googleTextModel,
        googleImageModel: process.env.GEMINI_IMAGE_MODEL || SERVER_DEFAULTS.googleImageModel,
        googleBaseUrl: process.env.GEMINI_BASE_URL || SERVER_DEFAULTS.googleBaseUrl,
        openaiBaseUrl: process.env.OPENAI_BASE_URL || SERVER_DEFAULTS.openaiBaseUrl,
        openaiTextModel: process.env.OPENAI_TEXT_MODEL || SERVER_DEFAULTS.openaiTextModel,
        openaiImageModel: process.env.OPENAI_IMAGE_MODEL || SERVER_DEFAULTS.openaiImageModel,
      },
    });
  });

  // --- Connectivity Test ---
  app.post("/api/ai/test", async (req, res) => {
    const provider: AiProvider = req.body?.provider === "openai" ? "openai" : "google";
    const aiConfig: AiRequestConfig | undefined = req.body?.aiConfig;
    const result = await testProviderConnection(provider, aiConfig);
    res.status(result.ok ? 200 : 400).json(result);
  });

  // --- Module 1: CityCure Field Survey Vision Analysis ---
  app.post("/api/ai/analyze-survey", async (req, res) => {
    const { imageBase64, mimeType, taxonomyStructure, siteName, lang, aiConfig } = req.body ?? {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ error: "imageBase64 is required." });
    }

    const outLang = lang === "en" ? "English" : "Chinese";
    const locationContext = typeof siteName === "string" && siteName.trim() ? siteName.trim() : "High-Density Urban Neighbourhood";
    const prompt = `
You are an urban design & restorative environment researcher for CityCure Studio (site: ${locationContext}).
Analyze the uploaded street scene photo as a field surveyor.

Tasks:
1. Generate a concise "snapshotId" (e.g., "CC_STREET_001").
2. Estimate "streetWidth" (meters, 5-100) and "buildingHeight" (meters, 5-150).
3. Populate every metric in the taxonomy below based on visual evidence:
   - boolean: true/false (Note: for "no_ads" and "no_wires", true means CLEAN / no ads or overhead wires visible).
   - scale5: integer 1 (Low/Bad) to 5 (High/Good).
   - number: non-negative integer count of visible items.
   - percentage: integer 0-100.
   - select: pick the exact option string from options.
4. Estimate an overall restorative potential score "gestaltScore" from -3.0 to +3.0 (one decimal).
5. Write "mechanismHypothesis": a concise, insightful ${outLang} explanation (2-3 sentences) linking spatial/visual cues to psychological restoration.

Taxonomy: ${JSON.stringify(taxonomyStructure)}

Return ONLY a valid JSON object matching:
{
  "snapshotId": "string",
  "streetWidth": number,
  "buildingHeight": number,
  "gestaltScore": number,
  "taxonomyData": { "metric_id": value },
  "mechanismHypothesis": "string"
}
`.trim();

    try {
      const result = await generateTextOrVision({
        prompt,
        imageBase64,
        mimeType: getValidatedMimeType(mimeType, "image/jpeg"),
        jsonMode: true,
        config: aiConfig,
      });
      const parsed = extractJsonFromText(result.text);
      res.json({ data: parsed, provider: result.provider, model: result.model });
    } catch (error) {
      sendError(res, error, "AI 街景识图分析失败");
    }
  });

  // --- Module 1: Mechanism Hypothesis ---
  app.post("/api/ai/reasoning", async (req, res) => {
    const { surveyData, lang, aiConfig } = req.body ?? {};
    if (!surveyData) return res.status(400).json({ error: "surveyData is required." });

    const outLang = lang === "en" ? "English" : "Chinese";
    const prompt = `
Context: Urban restorative micro-renewal field survey (${surveyData.siteName || "Urban Street"}).
Street Geometry: W=${surveyData.streetWidth}m, H=${surveyData.buildingHeight}m, H/W=${surveyData.hwRatio} (${surveyData.canyonType}).
Current Restorative Score (PRS): ${surveyData.gestaltScore} (Scale -3 to +3).
Diagnostic Metrics: ${JSON.stringify(surveyData.taxonomyData || {})}

Task: Write a concise "Mechanism Hypothesis" in ${outLang} (1 concise paragraph).
Explain clearly why this street scores ${surveyData.gestaltScore}, linking concrete physical features (greenery, shade, enclosure, maintenance, seating, safety) to human psychological restoration (ART / SRT).
`.trim();

    try {
      const result = await generateTextOrVision({ prompt, config: aiConfig });
      res.json({ text: result.text, provider: result.provider, model: result.model });
    } catch (error) {
      sendError(res, error, "机制假设生成失败");
    }
  });

  // --- Module 1: Actionable Restorative Suggestions ---
  app.post("/api/ai/suggestions", async (req, res) => {
    const { surveyData, lang, aiConfig } = req.body ?? {};
    if (!surveyData) return res.status(400).json({ error: "surveyData is required." });

    const outLang = lang === "en" ? "English" : "Chinese";
    const prompt = `
Context: Urban restorative micro-renewal survey (${surveyData.siteName || "Urban Street"}).
Current PRS Score: ${surveyData.gestaltScore} (Scale -3 to +3).
Mechanism Hypothesis: ${surveyData.mechanismHypothesis || "N/A"}
Metrics: ${JSON.stringify(surveyData.taxonomyData || {})}

Task: Provide 3 short, concrete, low-cost micro-renewal design suggestions in ${outLang} to raise the street's restorative potential (e.g., shaded pocket seating, micro-greenery, pedestrian continuity, visual clutter removal, warm lighting).
Output ONLY a numbered list (1. 2. 3.), concise and directly actionable for visualization.
`.trim();

    try {
      const result = await generateTextOrVision({ prompt, config: aiConfig });
      res.json({ text: result.text, provider: result.provider, model: result.model });
    } catch (error) {
      sendError(res, error, "改进建议生成失败");
    }
  });

  // --- Module 1: Full Restorative Design Loop (Strategy -> Image -> AI Self-Evaluation) ---
  app.post("/api/ai/restorative-plan", async (req, res) => {
    const { surveyData, imageBase64, mimeType, selectedMaterials, lang, aiConfig } = req.body ?? {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ error: "请先上传街景原图。" });
    }

    const outLang = lang === "en" ? "English" : "Chinese";
    const safeMime = getValidatedMimeType(mimeType, "image/jpeg");
    const materialsClause =
      Array.isArray(selectedMaterials) && selectedMaterials.length > 0
        ? `Selected Community Elements: ${selectedMaterials.join(", ")}`
        : "";

    try {
      // 1. Strategy Text + Clean English visual prompt
      const strategyPrompt = `
Act as a senior urban designer specializing in restorative micro-renewal.
Original Street PRS Score: ${surveyData?.gestaltScore ?? 0} (Scale -3 to +3).
Diagnosis: ${surveyData?.mechanismHypothesis || "Needs micro-renewal"}
Design Suggestions: ${surveyData?.suggestions || "Add human-scale greenery, shaded seating, clean pavement, pedestrian comfort."}
${materialsClause}

Return ONLY valid JSON:
{
  "strategy": "Detailed restorative micro-renewal strategy in ${outLang} (3-5 concise bullet points explaining spatial interventions and expected psychological benefits)",
  "visualPrompt": "Concise English architectural visualization prompt describing the exact streetscape improvements while strictly preserving original buildings, camera angle, and perspective"
}
`.trim();

      const textRes = await generateTextOrVision({
        prompt: strategyPrompt,
        jsonMode: true,
        config: aiConfig,
      });

      let strategy = textRes.text;
      let visualPrompt = surveyData?.suggestions || "Add lush greenery, shaded seating, and pedestrian-friendly paving";
      try {
        const parsed = extractJsonFromText<{ strategy?: string; visualPrompt?: string }>(textRes.text);
        if (parsed.strategy) strategy = parsed.strategy;
        if (parsed.visualPrompt) visualPrompt = parsed.visualPrompt;
      } catch {
        // keep raw text fallback
      }

      // 2. Generate Restorative Streetscape Image
      const imagePrompt = `Photorealistic urban micro-renewal architectural visualization. Strictly preserve the exact original camera angle, street perspective, surrounding building structures, and daylight realism. Apply these restorative improvements seamlessly: ${visualPrompt}. ${materialsClause}. Natural lighting, lived-in human scale, crisp architectural photography.`;

      const imgRes = await generateOrEditImage({
        prompt: imagePrompt,
        imageBase64,
        mimeType: safeMime,
        aspectRatio: "16:9",
        config: aiConfig,
      });

      // 3. AI Self-Evaluation (Before vs After PRS Re-Scoring)
      let newScore = Number(surveyData?.gestaltScore ?? 0);
      let reasoning = lang === "en" ? "Redesign rendered; ready for manual review." : "已完成改造渲染，待进一步人工复核评分。";
      try {
        const genBase64 = imgRes.imageDataUrl.split(",")[1] || "";
        const genMime = imgRes.imageDataUrl.match(/^data:(image\/[a-z+]+);base64,/i)?.[1] || "image/png";
        const evalPrompt = `
You are an urban environmental psychology evaluator reviewing a proposed restorative streetscape redesign image.
The original street had a Perceived Restorative Score (PRS) of ${surveyData?.gestaltScore ?? 0} (Scale -3.0 to +3.0).
Original diagnosis: ${surveyData?.mechanismHypothesis || "N/A"}

Task:
1. Objectively rate this NEW streetscape image's restorative potential from -3.0 to +3.0 (one decimal).
2. Explain briefly in ${outLang} (2-3 sentences) what concrete visual changes improved (or still limit) its restorative quality compared to the original scene.

Return ONLY valid JSON:
{ "newScore": number, "reasoning": "string" }
`.trim();

        const evalRes = await generateTextOrVision({
          prompt: evalPrompt,
          imageBase64: genBase64,
          mimeType: genMime,
          jsonMode: true,
          config: aiConfig,
        });
        const evalParsed = extractJsonFromText<{ newScore?: number; reasoning?: string }>(evalRes.text);
        if (typeof evalParsed.newScore === "number" && Number.isFinite(evalParsed.newScore)) {
          newScore = Math.max(-3, Math.min(3, Number(evalParsed.newScore.toFixed(1))));
        }
        if (evalParsed.reasoning) {
          reasoning = evalParsed.reasoning;
        }
      } catch (evalErr) {
        console.warn("Self-evaluation step failed (non-fatal):", evalErr);
      }

      res.json({
        strategy,
        imageUrl: imgRes.imageDataUrl,
        score: newScore,
        reasoning,
        provider: imgRes.provider,
        model: imgRes.model,
        textProvider: textRes.provider,
        textModel: textRes.model,
        note: imgRes.note,
      });
    } catch (error) {
      sendError(res, error, "恢复性改造方案生成失败");
    }
  });

  // --- Module 2: Community Asset Library & Renderer ---
  app.post("/api/ai/render-design", async (req, res) => {
    const { prompt, imageBase64, mimeType, aspectRatio, aiConfig } = req.body ?? {};
    if (typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "prompt is required." });
    }

    try {
      const result = await generateOrEditImage({
        prompt: prompt.trim(),
        imageBase64: typeof imageBase64 === "string" && imageBase64.trim() ? imageBase64 : undefined,
        mimeType: getValidatedMimeType(mimeType, "image/jpeg"),
        aspectRatio: typeof aspectRatio === "string" ? aspectRatio : "16:9",
        config: aiConfig,
      });
      res.json(result);
    } catch (error) {
      sendError(res, error, "效果图生成失败");
    }
  });

  // --- Module 3: Canvas Sketch to 3D Asset ---
  app.post("/api/ai/sketch-to-3d", async (req, res) => {
    const { imageBase64, mimeType, sketchStyle, lang, aiConfig } = req.body ?? {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ error: "imageBase64 is required." });
    }

    const styleKey = typeof sketchStyle === "string" ? sketchStyle : "realistic";
    const stylePrompt = SKETCH_STYLE_PROMPTS[styleKey] || SKETCH_STYLE_PROMPTS.realistic;
    const isZh = lang === "zh";

    const prompt = isZh
      ? `将这张简笔画草图转换为一个${stylePrompt.zh}，用于城市公共空间街景拼贴素材，高质量、细节清晰、立体感强，完整孤立在纯白色背景（#FFFFFF）上，无杂乱阴影。`
      : `Convert this sketch into a ${stylePrompt.en} for an urban streetscape collage asset, high-quality, detailed, completely isolated on a solid pure white background (#FFFFFF) with no cluttered background.`;

    try {
      const result = await generateOrEditImage({
        prompt,
        imageBase64,
        mimeType: getValidatedMimeType(mimeType, "image/jpeg"),
        aspectRatio: "1:1",
        config: aiConfig,
      });
      res.json(result);
    } catch (error) {
      sendError(res, error, "草图转 3D 素材失败");
    }
  });

  // --- Module 3: Canvas AI Eraser ---
  app.post("/api/ai/erase", async (req, res) => {
    const { imageBase64, mimeType, lang, aiConfig } = req.body ?? {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ error: "imageBase64 is required." });
    }

    const isZh = lang === "zh";
    const prompt = isZh
      ? "图片中红色半透明涂抹区域标记了需要移除的物体（如乱停车辆、电线、杂乱招牌等）。请彻底移除这些红色标记覆盖的物体，并根据周围街道环境逼真修复背景铺装与立面。务必保持原图其余区域、亮度、对比度和色彩完全不变，不要让画面变暗或改变构图。"
      : "The translucent red painted areas indicate objects to remove (such as parked cars, wires, or clutter). Completely remove the red-marked objects and realistically inpaint the surrounding pavement and facades. Strictly preserve the rest of the image, original brightness, contrast, colors, and camera framing.";

    try {
      const result = await generateOrEditImage({
        prompt,
        imageBase64,
        mimeType: getValidatedMimeType(mimeType, "image/png"),
        aspectRatio: "16:9",
        config: aiConfig,
      });
      res.json(result);
    } catch (error) {
      sendError(res, error, "AI 消除失败");
    }
  });

  // --- Module 3: Canvas Magic Render ---
  app.post("/api/ai/magic-render", async (req, res) => {
    const { imageBase64, mimeType, customInstruction, lang, aiConfig } = req.body ?? {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ error: "imageBase64 is required." });
    }

    const isZh = lang === "zh";
    const extra = typeof customInstruction === "string" && customInstruction.trim() ? `\n补充设计要求：${customInstruction.trim()}` : "";
    const prompt = isZh
      ? `这是一张包含真实街道背景以及拼贴公共空间素材/手绘草图的合成图。请将其重新渲染为极其逼真的建筑实景照片：1. 严格保持原有街道建筑、路面透视和整体空间结构不变；2. 将拼贴的座椅、植物、设施和草图自然融入实景中，赋予真实材质、地面接触阴影、环境光反射和正确透视比例；3. 去除一切贴图边缘与涂鸦生硬感，呈现自然日光下的实拍质感。${extra}`
      : `This is a streetscape collage containing a real street background with pasted public-space assets and hand-drawn sketches. Re-render it into a seamless, photorealistic architectural photograph: 1. Strictly keep the existing buildings, perspective, and street layout unchanged; 2. Seamlessly integrate all pasted elements and sketches with realistic materials, contact shadows, daylight reflections, and accurate scale; 3. Remove all compositing seams so it looks like a genuine on-site photograph.${extra}`;

    try {
      const result = await generateOrEditImage({
        prompt,
        imageBase64,
        mimeType: getValidatedMimeType(mimeType, "image/png"),
        aspectRatio: "16:9",
        config: aiConfig,
      });
      res.json(result);
    } catch (error) {
      sendError(res, error, "AI 实景融合渲染失败");
    }
  });

  // --- Module 3: Asset Search ---
  app.post("/api/ai/search-assets", async (req, res) => {
    const rawKeyword = req.body?.keyword;
    const keyword = typeof rawKeyword === "string" ? rawKeyword.trim().slice(0, 200) : "";
    if (!keyword) {
      return res.status(400).json({ error: "请输入搜索关键词。" });
    }

    try {
      const result = await searchStreetAssets(keyword, req.body?.aiConfig);
      res.json(result);
    } catch (error) {
      sendError(res, error, "素材搜索失败");
    }
  });

  // --- Safe Image Proxy (CORS avoidance for external canvas assets) ---
  app.get("/api/proxy-image", async (req, res) => {
    const imageUrl = String(req.query.url || "");
    if (!imageUrl) return res.status(400).send("URL is required");

    try {
      const urlObj = new URL(imageUrl);
      if (urlObj.protocol !== "https:" && urlObj.protocol !== "http:") {
        return res.status(400).send("Invalid URL protocol");
      }
      if (isBlockedHost(urlObj.hostname)) {
        return res.status(403).send("Blocked host");
      }

      const response = await fetch(imageUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
          Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        },
        redirect: "follow",
      });

      if (!response.ok) {
        return res.status(response.status).send(`Failed to fetch image: ${response.statusText}`);
      }

      const contentType = response.headers.get("content-type") || "image/png";
      if (!contentType.startsWith("image/")) {
        return res.status(415).send("Remote resource is not an image");
      }

      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      const buffer = Buffer.from(await response.arrayBuffer());
      res.send(buffer);
    } catch (error) {
      console.error("Proxy error:", error);
      res.status(500).send("Failed to proxy image");
    }
  });

  // --- Vite dev middleware or static production build ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CityCure Studio running at http://localhost:${PORT}`);
  });
}

startServer();
