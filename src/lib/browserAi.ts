import { GoogleGenAI } from "@google/genai";
import { AiProvider, AiSettings } from "../types/ai";

const SKETCH_STYLE_PROMPTS: Record<string, { zh: string; en: string }> = {
  realistic: { zh: "逼真的3D渲染物体", en: "realistic, high-quality 3D rendered object" },
  cartoon: { zh: "卡通风格的3D渲染物体", en: "cartoon style 3D rendered object" },
  lowpoly: { zh: "低多边形风格的3D渲染物体", en: "low poly style 3D rendered object" },
  metallic: { zh: "具有金属质感的3D渲染物体", en: "3D rendered object with metallic material" },
  glass: { zh: "具有玻璃质感的半透明3D渲染物体", en: "translucent 3D rendered object with glass material" },
  clay: { zh: "具有黏土质感的3D渲染物体", en: "3D rendered object with clay material" },
};

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

function extractJsonFromText<T = any>(raw: string): T {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) return JSON.parse(objMatch[0]) as T;
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) return JSON.parse(arrMatch[0]) as T;
    throw new Error("Model output could not be parsed as valid JSON.");
  }
}

function mapAspectRatioToOpenAiSize(aspectRatio: string | undefined, model: string): string {
  const isDallE3 = model.toLowerCase().includes("dall-e-3");
  const isDallE2 = model.toLowerCase().includes("dall-e-2");
  if (isDallE2) return "1024x1024";
  switch (aspectRatio) {
    case "16:9":
    case "4:3":
      return isDallE3 ? "1792x1024" : "1536x1024";
    case "9:16":
    case "3:4":
      return isDallE3 ? "1024x1792" : "1024x1536";
    default:
      return "1024x1024";
  }
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

async function blobUrlToDataUrl(url: string): Promise<string> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch generated image (${resp.status})`);
  const blob = await resp.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read image blob"));
    reader.readAsDataURL(blob);
  });
}

function createBrowserGoogleClient(settings: AiSettings): GoogleGenAI {
  const key = settings.google.apiKey.trim();
  if (!key) {
    throw new Error(
      "未配置 Google Gemini API Key / Google Gemini API Key missing. Please open API Settings and enter your key."
    );
  }
  const opts: ConstructorParameters<typeof GoogleGenAI>[0] = { apiKey: key };
  if (settings.google.baseUrl.trim()) {
    opts.httpOptions = { baseUrl: normalizeBaseUrl(settings.google.baseUrl.trim()) };
  }
  return new GoogleGenAI(opts);
}

function assertBrowserOpenAiKey(settings: AiSettings) {
  if (!settings.openai.apiKey.trim()) {
    throw new Error(
      "未配置 OpenAI API Key / OpenAI API Key missing. Please open API Settings and enter your key."
    );
  }
}

async function browserTextOrVision(params: {
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
  jsonMode?: boolean;
  settings: AiSettings;
  forceProvider?: AiProvider;
}): Promise<{ text: string; provider: AiProvider; model: string }> {
  const provider = params.forceProvider || params.settings.textProvider;

  if (provider === "google") {
    const ai = createBrowserGoogleClient(params.settings);
    const model = params.settings.google.textModel.trim() || "gemini-2.5-flash";
    const parts: any[] = [];
    if (params.imageBase64) {
      parts.push({
        inlineData: {
          mimeType: params.mimeType || "image/jpeg",
          data: params.imageBase64,
        },
      });
    }
    parts.push({ text: params.prompt });

    const response = await ai.models.generateContent({
      model,
      contents: { parts },
      config: params.jsonMode ? { responseMimeType: "application/json" } : undefined,
    });
    const text = response.text?.trim() || "";
    if (!text) throw new Error("Empty response from Google Gemini.");
    return { text, provider: "google", model };
  }

  assertBrowserOpenAiKey(params.settings);
  const baseUrl = normalizeBaseUrl(params.settings.openai.baseUrl.trim() || "https://api.openai.com/v1");
  const model = params.settings.openai.textModel.trim() || "gpt-4.1";
  const messages: any[] = params.imageBase64
    ? [
        {
          role: "user",
          content: [
            { type: "text", text: params.prompt },
            {
              type: "image_url",
              image_url: { url: `data:${params.mimeType || "image/jpeg"};base64,${params.imageBase64}` },
            },
          ],
        },
      ]
    : [{ role: "user", content: params.prompt }];

  const send = async (withJson: boolean) => {
    const body: Record<string, any> = { model, messages };
    if (withJson) body.response_format = { type: "json_object" };
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.settings.openai.apiKey.trim()}`,
      },
      body: JSON.stringify(body),
    });
    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw Object.assign(new Error(data?.error?.message || `OpenAI API error (${resp.status})`), {
        status: resp.status,
      });
    }
    return data;
  };

  let data: any;
  try {
    data = await send(Boolean(params.jsonMode));
  } catch (err: any) {
    if (params.jsonMode && err?.status === 400) data = await send(false);
    else throw err;
  }

  const content = data?.choices?.[0]?.message?.content;
  const text =
    typeof content === "string"
      ? content.trim()
      : Array.isArray(content)
        ? content.map((c: any) => c?.text || "").join("\n").trim()
        : "";
  if (!text) throw new Error("Empty response from OpenAI.");
  return { text, provider: "openai", model };
}

async function browserGenerateOrEditImage(params: {
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
  aspectRatio?: string;
  settings: AiSettings;
}): Promise<{ imageDataUrl: string; provider: AiProvider; model: string; note?: string }> {
  const provider = params.settings.imageProvider;

  if (provider === "google") {
    const ai = createBrowserGoogleClient(params.settings);
    const model = params.settings.google.imageModel.trim() || "gemini-2.5-flash-image";

    if (model.toLowerCase().startsWith("imagen-") && !params.imageBase64) {
      const res: any = await ai.models.generateImages({
        model,
        prompt: params.prompt,
        config: {
          numberOfImages: 1,
          ...(params.aspectRatio ? { aspectRatio: params.aspectRatio as any } : {}),
        },
      });
      const b64 = res?.generatedImages?.[0]?.image?.imageBytes;
      if (!b64) throw new Error("Imagen returned no image.");
      return { imageDataUrl: `data:image/png;base64,${b64}`, provider: "google", model };
    }

    const parts: any[] = [];
    if (params.imageBase64) {
      parts.push({ inlineData: { data: params.imageBase64, mimeType: params.mimeType || "image/png" } });
    }
    parts.push({ text: params.prompt });

    const call = async (withAspect: boolean) => {
      const config: Record<string, any> = { responseModalities: ["TEXT", "IMAGE"] };
      if (withAspect && params.aspectRatio) config.imageConfig = { aspectRatio: params.aspectRatio };
      return ai.models.generateContent({ model, contents: { parts }, config });
    };

    let response: any;
    try {
      response = await call(Boolean(params.aspectRatio));
    } catch {
      response = await call(false);
    }

    for (const part of response?.candidates?.[0]?.content?.parts || []) {
      if (part?.inlineData?.data) {
        return {
          imageDataUrl: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`,
          provider: "google",
          model,
        };
      }
    }
    throw new Error("Google model returned no image. Ensure an image-capable model is selected.");
  }

  assertBrowserOpenAiKey(params.settings);
  const baseUrl = normalizeBaseUrl(params.settings.openai.baseUrl.trim() || "https://api.openai.com/v1");
  const model = params.settings.openai.imageModel.trim() || "gpt-image-1";
  const size = mapAspectRatioToOpenAiSize(params.aspectRatio, model);
  const isDallE3 = model.toLowerCase().includes("dall-e-3");
  const isDallE = model.toLowerCase().includes("dall-e");

  if (params.imageBase64 && !isDallE3) {
    const mime = params.mimeType || "image/png";
    const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : mime.includes("webp") ? "webp" : "png";
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", params.prompt);
    form.append("size", size);
    if (isDallE) form.append("response_format", "b64_json");
    form.append("image", base64ToBlob(params.imageBase64, mime), `scene.${ext}`);

    const resp = await fetch(`${baseUrl}/images/edits`, {
      method: "POST",
      headers: { Authorization: `Bearer ${params.settings.openai.apiKey.trim()}` },
      body: form,
    });
    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error?.message || `OpenAI edit error (${resp.status})`);
    const first = data?.data?.[0];
    if (first?.b64_json) return { imageDataUrl: `data:image/png;base64,${first.b64_json}`, provider: "openai", model };
    if (first?.url) return { imageDataUrl: await blobUrlToDataUrl(first.url), provider: "openai", model };
    throw new Error("OpenAI edit returned no image.");
  }

  let effectivePrompt = params.prompt;
  let note: string | undefined;
  if (params.imageBase64 && isDallE3) {
    try {
      const desc = await browserTextOrVision({
        prompt: "Describe this street view's camera angle, buildings, and lighting in 3 concise English sentences.",
        imageBase64: params.imageBase64,
        mimeType: params.mimeType,
        settings: params.settings,
        forceProvider: "openai",
      });
      effectivePrompt = `Preserve this street view context: ${desc.text}\n\nModifications: ${params.prompt}`;
      note = "DALL-E 3 does not support direct image editing; used vision-guided regeneration. Switch to gpt-image-1 for pixel-accurate edits.";
    } catch {
      note = "DALL-E 3 only supports text-to-image; recommend switching to gpt-image-1.";
    }
  }

  const body: Record<string, any> = { model, prompt: effectivePrompt, size };
  if (isDallE) body.response_format = "b64_json";

  const resp = await fetch(`${baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.settings.openai.apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });
  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data?.error?.message || `OpenAI image error (${resp.status})`);
  const first = data?.data?.[0];
  if (first?.b64_json) {
    return { imageDataUrl: `data:image/png;base64,${first.b64_json}`, provider: "openai", model, note };
  }
  if (first?.url) {
    return { imageDataUrl: await blobUrlToDataUrl(first.url), provider: "openai", model, note };
  }
  throw new Error("OpenAI returned no image.");
}

async function searchWikimediaBrowser(keyword: string, settings: AiSettings): Promise<{ urls: string[]; source: string }> {
  let query = keyword;
  if (/[\u4e00-\u9fa5]/.test(keyword) && (settings.google.apiKey.trim() || settings.openai.apiKey.trim())) {
    try {
      const tr = await browserTextOrVision({
        prompt: `Translate this streetscape element into 2-4 concise English words for Wikimedia Commons search. Return ONLY the English words: "${keyword}"`,
        settings,
      });
      if (tr.text && tr.text.length < 60) query = tr.text.replace(/["'\n]/g, "").trim();
    } catch {
      // ignore
    }
  }
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
    query
  )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=600&format=json&origin=*`;
  const resp = await fetch(url);
  if (!resp.ok) return { urls: [], source: "Wikimedia Commons" };
  const data: any = await resp.json();
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const urls: string[] = [];
  for (const p of pages as any[]) {
    const info = p?.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime || "");
    if (!mime.startsWith("image/") || mime.includes("tiff") || mime.includes("djvu")) continue;
    const candidate = info.thumburl || info.url;
    if (typeof candidate === "string" && candidate.startsWith("https://")) urls.push(candidate);
  }
  return { urls: urls.slice(0, 8), source: "Wikimedia Commons" };
}

export async function runBrowserDirectEndpoint(
  endpoint: string,
  payload: Record<string, any>,
  settings: AiSettings
): Promise<any> {
  const isEn = payload.lang === "en";
  const outLang = isEn ? "English" : "Chinese";

  switch (endpoint) {
    case "/api/ai/test": {
      const provider: AiProvider = payload.provider === "openai" ? "openai" : "google";
      const start = Date.now();
      const model = provider === "google" ? settings.google.textModel : settings.openai.textModel;
      try {
        const res = await browserTextOrVision({
          prompt: "Reply with exactly: OK",
          settings,
          forceProvider: provider,
        });
        return {
          ok: true,
          provider,
          model: res.model,
          latencyMs: Date.now() - start,
          message: isEn ? `Connected (${res.text.slice(0, 30)})` : `连接成功（响应：${res.text.slice(0, 30)}）`,
        };
      } catch (err: any) {
        return {
          ok: false,
          provider,
          model,
          latencyMs: Date.now() - start,
          message: err?.message || "Connection failed",
        };
      }
    }

    case "/api/ai/analyze-survey": {
      const prompt = `
You are an urban design & restorative environment researcher for CityCure Studio (site: ${payload.siteName || "Urban Street"}).
Analyze the uploaded street photo as a field surveyor.
Tasks:
1. Generate "snapshotId" (e.g. "CC_STREET_001").
2. Estimate "streetWidth" (5-100m) and "buildingHeight" (5-150m).
3. Populate every metric in the taxonomy:
   - boolean: true/false (for "no_ads" and "no_wires", true = CLEAN / no ads or overhead wires).
   - scale5: integer 1-5.
   - number: non-negative integer count.
   - percentage: 0-100.
   - select: exact string from options.
4. Estimate "gestaltScore" from -3.0 to +3.0 (one decimal).
5. Write "mechanismHypothesis" in ${outLang} (2-3 sentences).

Taxonomy: ${JSON.stringify(payload.taxonomyStructure)}
Return ONLY valid JSON: { "snapshotId": "string", "streetWidth": number, "buildingHeight": number, "gestaltScore": number, "taxonomyData": {}, "mechanismHypothesis": "string" }
`.trim();
      const res = await browserTextOrVision({
        prompt,
        imageBase64: payload.imageBase64,
        mimeType: payload.mimeType,
        jsonMode: true,
        settings,
      });
      return { data: extractJsonFromText(res.text), provider: res.provider, model: res.model };
    }

    case "/api/ai/reasoning": {
      const s = payload.surveyData;
      const prompt = `Context: Urban restorative micro-renewal survey (${s.siteName || "Urban Street"}), W=${s.streetWidth}m, H=${s.buildingHeight}m, H/W=${s.hwRatio}, PRS=${s.gestaltScore} (-3 to +3). Metrics: ${JSON.stringify(
        s.taxonomyData || {}
      )}. Write a concise 1-paragraph Mechanism Hypothesis in ${outLang} linking spatial cues to psychological restoration.`;
      return browserTextOrVision({ prompt, settings });
    }

    case "/api/ai/suggestions": {
      const s = payload.surveyData;
      const prompt = `Context: Urban restorative survey (${s.siteName || "Urban Street"}), PRS=${s.gestaltScore}, Diagnosis: ${
        s.mechanismHypothesis || "N/A"
      }, Metrics: ${JSON.stringify(
        s.taxonomyData || {}
      )}. Provide 3 concrete, actionable low-cost micro-renewal suggestions in ${outLang}. Output ONLY a numbered list (1. 2. 3.).`;
      return browserTextOrVision({ prompt, settings });
    }

    case "/api/ai/restorative-plan": {
      const s = payload.surveyData || {};
      const mats =
        Array.isArray(payload.selectedMaterials) && payload.selectedMaterials.length > 0
          ? `Selected Community Elements: ${payload.selectedMaterials.join(", ")}`
          : "";
      const strategyPrompt = `Act as a senior restorative urban designer. Original PRS: ${s.gestaltScore ?? 0}. Diagnosis: ${
        s.mechanismHypothesis || "Needs micro-renewal"
      }. Suggestions: ${s.suggestions || "Add shaded greenery, seating, pedestrian comfort"}. ${mats}
Return ONLY valid JSON: { "strategy": "3-5 concise bullet points in ${outLang}", "visualPrompt": "Concise English architectural visualization prompt preserving exact original buildings and perspective" }`;
      const textRes = await browserTextOrVision({ prompt: strategyPrompt, jsonMode: true, settings });
      let strategy = textRes.text;
      let visualPrompt = s.suggestions || "Add greenery, shaded seating, and pedestrian comfort";
      try {
        const parsed = extractJsonFromText<{ strategy?: string; visualPrompt?: string }>(textRes.text);
        if (parsed.strategy) strategy = parsed.strategy;
        if (parsed.visualPrompt) visualPrompt = parsed.visualPrompt;
      } catch {
        // fallback
      }

      const imgRes = await browserGenerateOrEditImage({
        prompt: `Photorealistic urban micro-renewal visualization. Strictly preserve the exact original camera angle, street perspective, and buildings. Apply: ${visualPrompt}. ${mats}. Crisp natural daylight architectural photography.`,
        imageBase64: payload.imageBase64,
        mimeType: payload.mimeType,
        aspectRatio: "16:9",
        settings,
      });

      let newScore = Number(s.gestaltScore ?? 0);
      let reasoning = isEn ? "Redesign rendered; awaiting manual review." : "已完成改造渲染，待进一步复核评分。";
      try {
        const genBase64 = imgRes.imageDataUrl.split(",")[1] || "";
        const genMime = imgRes.imageDataUrl.match(/^data:(image\/[a-z+]+);base64,/i)?.[1] || "image/png";
        const evalRes = await browserTextOrVision({
          prompt: `Review this redesigned streetscape image. Original PRS was ${
            s.gestaltScore ?? 0
          } (-3 to +3). Return ONLY valid JSON: { "newScore": number (-3.0 to +3.0), "reasoning": "2-3 sentences in ${outLang} comparing before vs after restorative quality" }`,
          imageBase64: genBase64,
          mimeType: genMime,
          jsonMode: true,
          settings,
        });
        const ep = extractJsonFromText<{ newScore?: number; reasoning?: string }>(evalRes.text);
        if (typeof ep.newScore === "number" && Number.isFinite(ep.newScore)) {
          newScore = Math.max(-3, Math.min(3, Number(ep.newScore.toFixed(1))));
        }
        if (ep.reasoning) reasoning = ep.reasoning;
      } catch {
        // non-fatal
      }

      return {
        strategy,
        imageUrl: imgRes.imageDataUrl,
        score: newScore,
        reasoning,
        provider: imgRes.provider,
        model: imgRes.model,
        note: imgRes.note,
      };
    }

    case "/api/ai/render-design":
      return browserGenerateOrEditImage({
        prompt: payload.prompt,
        imageBase64: payload.imageBase64,
        mimeType: payload.mimeType,
        aspectRatio: payload.aspectRatio || "16:9",
        settings,
      });

    case "/api/ai/sketch-to-3d": {
      const style = SKETCH_STYLE_PROMPTS[payload.sketchStyle] || SKETCH_STYLE_PROMPTS.realistic;
      const prompt = isEn
        ? `Convert this sketch into a ${style.en} for an urban streetscape collage asset, high-quality, detailed, completely isolated on a solid pure white background (#FFFFFF).`
        : `将这张草图转换为一个${style.zh}，用于城市公共空间街景拼贴素材，高质量、立体感强，完整孤立在纯白色背景（#FFFFFF）上。`;
      return browserGenerateOrEditImage({
        prompt,
        imageBase64: payload.imageBase64,
        mimeType: payload.mimeType || "image/jpeg",
        aspectRatio: "1:1",
        settings,
      });
    }

    case "/api/ai/erase": {
      const prompt = isEn
        ? "The translucent red painted areas indicate objects to remove. Completely remove those red-marked objects and realistically inpaint the surrounding street pavement and facades while strictly preserving original brightness, color balance, and framing."
        : "图片中红色半透明涂抹区域标记了需要移除的物体。请彻底移除红色标记覆盖的物体，并根据周围环境逼真修复背景铺装与立面，严格保持原图其余区域亮度、色彩与构图不变。";
      return browserGenerateOrEditImage({
        prompt,
        imageBase64: payload.imageBase64,
        mimeType: payload.mimeType || "image/png",
        aspectRatio: "16:9",
        settings,
      });
    }

    case "/api/ai/magic-render": {
      const extra = payload.customInstruction ? `\nExtra instruction: ${payload.customInstruction}` : "";
      const prompt = isEn
        ? `Re-render this streetscape collage (real street background + pasted public-space assets/sketches) into a seamless photorealistic architectural photograph. Keep existing buildings and perspective strictly unchanged; blend pasted objects with realistic materials, contact shadows, and daylight.${extra}`
        : `将这张包含真实街道背景与拼贴素材/手绘草图的合成图重新渲染为极其逼真的建筑实景照片。严格保持原有建筑、透视与街道布局不变，将拼贴元素自然融入光影、材质与地面投影中。${extra}`;
      return browserGenerateOrEditImage({
        prompt,
        imageBase64: payload.imageBase64,
        mimeType: payload.mimeType || "image/png",
        aspectRatio: "16:9",
        settings,
      });
    }

    case "/api/ai/search-assets":
      return searchWikimediaBrowser(payload.keyword, settings);

    default:
      throw new Error(`Unsupported endpoint in browser-direct mode: ${endpoint}`);
  }
}
