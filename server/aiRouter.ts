import { GoogleGenAI } from "@google/genai";

export type AiProvider = "google" | "openai";

export interface GoogleConfigInput {
  apiKey?: string;
  baseUrl?: string;
  textModel?: string;
  imageModel?: string;
}

export interface OpenAiConfigInput {
  apiKey?: string;
  baseUrl?: string;
  textModel?: string;
  imageModel?: string;
}

export interface AiRequestConfig {
  textProvider?: AiProvider;
  imageProvider?: AiProvider;
  google?: GoogleConfigInput;
  openai?: OpenAiConfigInput;
}

export interface ResolvedAiConfig {
  textProvider: AiProvider;
  imageProvider: AiProvider;
  google: {
    apiKey: string;
    baseUrl: string;
    textModel: string;
    imageModel: string;
  };
  openai: {
    apiKey: string;
    baseUrl: string;
    textModel: string;
    imageModel: string;
  };
}

export const SERVER_DEFAULTS = {
  googleTextModel: process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash",
  googleImageModel: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
  googleBaseUrl: process.env.GEMINI_BASE_URL || "",
  openaiBaseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  openaiTextModel: process.env.OPENAI_TEXT_MODEL || "gpt-4.1",
  openaiImageModel: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
};

export function resolveAiConfig(input?: AiRequestConfig): ResolvedAiConfig {
  const envGoogleKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  const envOpenAiKey = process.env.OPENAI_API_KEY || "";

  const googleKey = (input?.google?.apiKey || "").trim() || envGoogleKey;
  const openAiKey = (input?.openai?.apiKey || "").trim() || envOpenAiKey;

  const defaultProvider: AiProvider = googleKey ? "google" : openAiKey ? "openai" : "google";

  return {
    textProvider: input?.textProvider || defaultProvider,
    imageProvider: input?.imageProvider || defaultProvider,
    google: {
      apiKey: googleKey,
      baseUrl: (input?.google?.baseUrl || "").trim() || SERVER_DEFAULTS.googleBaseUrl,
      textModel: (input?.google?.textModel || "").trim() || SERVER_DEFAULTS.googleTextModel,
      imageModel: (input?.google?.imageModel || "").trim() || SERVER_DEFAULTS.googleImageModel,
    },
    openai: {
      apiKey: openAiKey,
      baseUrl: normalizeBaseUrl((input?.openai?.baseUrl || "").trim() || SERVER_DEFAULTS.openaiBaseUrl),
      textModel: (input?.openai?.textModel || "").trim() || SERVER_DEFAULTS.openaiTextModel,
      imageModel: (input?.openai?.imageModel || "").trim() || SERVER_DEFAULTS.openaiImageModel,
    },
  };
}

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

function createGoogleClient(cfg: ResolvedAiConfig["google"]): GoogleGenAI {
  if (!cfg.apiKey) {
    throw Object.assign(
      new Error("未配置 Google Gemini API Key。请点击右上角「API 配置」填写，或在 .env.local 中设置 GEMINI_API_KEY。"),
      { status: 400 }
    );
  }
  const options: ConstructorParameters<typeof GoogleGenAI>[0] = { apiKey: cfg.apiKey };
  if (cfg.baseUrl) {
    options.httpOptions = { baseUrl: normalizeBaseUrl(cfg.baseUrl) };
  }
  return new GoogleGenAI(options);
}

function assertOpenAiKey(cfg: ResolvedAiConfig["openai"]) {
  if (!cfg.apiKey) {
    throw Object.assign(
      new Error("未配置 OpenAI API Key。请点击右上角「API 配置」填写，或在 .env.local 中设置 OPENAI_API_KEY。"),
      { status: 400 }
    );
  }
}

export function extractJsonFromText<T = any>(raw: string): T {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) {
      return JSON.parse(objMatch[0]) as T;
    }
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) {
      return JSON.parse(arrMatch[0]) as T;
    }
    throw new Error("模型返回的内容无法解析为有效 JSON。");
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
    case "1:1":
    default:
      return "1024x1024";
  }
}

async function fetchUrlAsDataUrl(url: string): Promise<string> {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`无法下载生成图片 (${resp.status})`);
  }
  const contentType = resp.headers.get("content-type") || "image/png";
  const buf = Buffer.from(await resp.arrayBuffer());
  return `data:${contentType};base64,${buf.toString("base64")}`;
}

export interface TextVisionParams {
  prompt: string;
  systemPrompt?: string;
  imageBase64?: string;
  mimeType?: string;
  jsonMode?: boolean;
  config?: AiRequestConfig;
  forceProvider?: AiProvider;
}

export async function generateTextOrVision(params: TextVisionParams): Promise<{
  text: string;
  provider: AiProvider;
  model: string;
}> {
  const cfg = resolveAiConfig(params.config);
  const provider = params.forceProvider || cfg.textProvider;

  if (provider === "google") {
    const ai = createGoogleClient(cfg.google);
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
      model: cfg.google.textModel,
      contents: { parts },
      config: {
        ...(params.systemPrompt ? { systemInstruction: params.systemPrompt } : {}),
        ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    });

    const text = response.text?.trim() || "";
    if (!text) {
      throw new Error("Google Gemini 返回了空内容，请检查模型名称或稍后重试。");
    }
    return { text, provider: "google", model: cfg.google.textModel };
  }

  // OpenAI or OpenAI-compatible Chat Completions
  assertOpenAiKey(cfg.openai);
  const messages: any[] = [];
  if (params.systemPrompt) {
    messages.push({ role: "system", content: params.systemPrompt });
  }

  if (params.imageBase64) {
    const mime = params.mimeType || "image/jpeg";
    messages.push({
      role: "user",
      content: [
        { type: "text", text: params.prompt },
        {
          type: "image_url",
          image_url: { url: `data:${mime};base64,${params.imageBase64}` },
        },
      ],
    });
  } else {
    messages.push({ role: "user", content: params.prompt });
  }

  const callOpenAi = async (withJsonFormat: boolean) => {
    const body: Record<string, any> = {
      model: cfg.openai.textModel,
      messages,
    };
    if (withJsonFormat) {
      body.response_format = { type: "json_object" };
    }
    const resp = await fetch(`${cfg.openai.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.openai.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data?.error?.message || `OpenAI API 错误 (${resp.status})`;
      throw Object.assign(new Error(msg), { status: resp.status });
    }
    return data;
  };

  let data: any;
  try {
    data = await callOpenAi(Boolean(params.jsonMode));
  } catch (err: any) {
    // Some OpenAI-compatible models reject response_format: json_object
    if (params.jsonMode && err?.status === 400) {
      data = await callOpenAi(false);
    } else {
      throw err;
    }
  }

  const content = data?.choices?.[0]?.message?.content;
  const text =
    typeof content === "string"
      ? content.trim()
      : Array.isArray(content)
        ? content.map((c: any) => c?.text || "").join("\n").trim()
        : "";

  if (!text) {
    throw new Error("OpenAI 返回了空内容，请检查模型名称或配额。");
  }
  return { text, provider: "openai", model: cfg.openai.textModel };
}

export interface ImageGenParams {
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
  aspectRatio?: string;
  config?: AiRequestConfig;
  forceProvider?: AiProvider;
}

export async function generateOrEditImage(params: ImageGenParams): Promise<{
  imageDataUrl: string;
  provider: AiProvider;
  model: string;
  note?: string;
}> {
  const cfg = resolveAiConfig(params.config);
  const provider = params.forceProvider || cfg.imageProvider;

  if (provider === "google") {
    const ai = createGoogleClient(cfg.google);
    const model = cfg.google.imageModel;

    // Dedicated Imagen model path (text-to-image only)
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
      if (!b64) {
        throw new Error("Imagen 模型未返回图像数据。");
      }
      return {
        imageDataUrl: `data:image/png;base64,${b64}`,
        provider: "google",
        model,
      };
    }

    // Gemini native multimodal image generation / editing
    const parts: any[] = [];
    if (params.imageBase64) {
      parts.push({
        inlineData: {
          data: params.imageBase64,
          mimeType: params.mimeType || "image/png",
        },
      });
    }
    parts.push({ text: params.prompt });

    const runGeminiImage = async (includeImageConfig: boolean) => {
      const genConfig: Record<string, any> = {
        responseModalities: ["TEXT", "IMAGE"],
      };
      if (includeImageConfig && params.aspectRatio) {
        genConfig.imageConfig = { aspectRatio: params.aspectRatio };
      }
      return ai.models.generateContent({
        model,
        contents: { parts },
        config: genConfig,
      });
    };

    let response: any;
    try {
      response = await runGeminiImage(Boolean(params.aspectRatio));
    } catch (err: any) {
      // Fallback if model does not accept imageConfig field
      if (params.aspectRatio) {
        response = await runGeminiImage(false);
      } else {
        throw err;
      }
    }

    const resParts = response?.candidates?.[0]?.content?.parts || [];
    for (const part of resParts) {
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType || "image/png";
        return {
          imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
          provider: "google",
          model,
        };
      }
    }
    const textHint = resParts.map((p: any) => p?.text).filter(Boolean).join(" ").slice(0, 200);
    throw new Error(
      textHint
        ? `Google 模型未返回图像（模型回复：${textHint}）`
        : "Google 模型未返回图像，请确认当前图像模型支持生图（如 gemini-2.5-flash-image 或 gemini-3.1-flash-image-preview）。"
    );
  }

  // OpenAI or OpenAI-compatible Image API
  assertOpenAiKey(cfg.openai);
  const model = cfg.openai.imageModel;
  const size = mapAspectRatioToOpenAiSize(params.aspectRatio, model);
  const isDallE3 = model.toLowerCase().includes("dall-e-3");
  const isDallE = model.toLowerCase().includes("dall-e");

  // Image-to-Image / Edit path
  if (params.imageBase64 && !isDallE3) {
    const mime = params.mimeType || "image/png";
    const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : mime.includes("webp") ? "webp" : "png";
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", params.prompt);
    form.append("size", size);
    if (isDallE) {
      form.append("response_format", "b64_json");
    }
    const buffer = Buffer.from(params.imageBase64, "base64");
    const blob = new Blob([buffer], { type: mime });
    form.append("image", blob, `scene.${ext}`);

    const resp = await fetch(`${cfg.openai.baseUrl}/images/edits`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.openai.apiKey}`,
      },
      body: form,
    });

    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data?.error?.message || `OpenAI 图像编辑 API 错误 (${resp.status})`;
      throw Object.assign(new Error(msg), { status: resp.status });
    }

    const first = data?.data?.[0];
    if (first?.b64_json) {
      return {
        imageDataUrl: `data:image/png;base64,${first.b64_json}`,
        provider: "openai",
        model,
      };
    }
    if (first?.url) {
      const dataUrl = await fetchUrlAsDataUrl(first.url);
      return { imageDataUrl: dataUrl, provider: "openai", model };
    }
    throw new Error("OpenAI 图像编辑未返回图片数据。");
  }

  // Text-to-image (or DALL-E 3 vision-assisted fallback when input image was given)
  let effectivePrompt = params.prompt;
  let note: string | undefined;

  if (params.imageBase64 && isDallE3) {
    try {
      const desc = await generateTextOrVision({
        prompt:
          "Describe this street scene's camera angle, building facades, street width, lighting, and perspective in 3 concise English sentences so an architectural visualizer can recreate the exact street with modifications.",
        imageBase64: params.imageBase64,
        mimeType: params.mimeType,
        config: params.config,
        forceProvider: "openai",
      });
      effectivePrompt = `Preserve this exact street view context: ${desc.text}\n\nApply these architectural modifications: ${params.prompt}`;
      note = "DALL-E 3 不支持原图编辑接口，已自动通过视觉理解重建场景；建议切换为 gpt-image-1 以获得更精准的原图局部修改效果。";
    } catch {
      note = "DALL-E 3 仅支持文生图模式，建议改用 gpt-image-1 进行图生图改造。";
    }
  }

  const body: Record<string, any> = {
    model,
    prompt: effectivePrompt,
    size,
  };
  if (isDallE) {
    body.response_format = "b64_json";
  }

  const resp = await fetch(`${cfg.openai.baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.openai.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = data?.error?.message || `OpenAI 生图 API 错误 (${resp.status})`;
    throw Object.assign(new Error(msg), { status: resp.status });
  }

  const first = data?.data?.[0];
  if (first?.b64_json) {
    return {
      imageDataUrl: `data:image/png;base64,${first.b64_json}`,
      provider: "openai",
      model,
      note,
    };
  }
  if (first?.url) {
    const dataUrl = await fetchUrlAsDataUrl(first.url);
    return { imageDataUrl: dataUrl, provider: "openai", model, note };
  }

  throw new Error("OpenAI 未返回图片数据。");
}

function isProblematicAssetUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("purepng.com") ||
    lower.includes("pixabay.com") ||
    lower.includes("cdn.pixabay.com") ||
    lower.includes("shutterstock.com") ||
    lower.includes("gettyimages.com")
  );
}

async function searchWikimediaCommons(keyword: string): Promise<string[]> {
  try {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      keyword
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=600&format=json&origin=*`;

    const resp = await fetch(apiUrl, {
      headers: { "User-Agent": "CityCureStudio/2.0 (Urban Restorative Design Tool)" },
    });
    if (!resp.ok) return [];
    const data: any = await resp.json();
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
    const urls: string[] = [];
    for (const p of pages as any[]) {
      const info = p?.imageinfo?.[0];
      if (!info) continue;
      const mime = String(info.mime || "");
      if (!mime.startsWith("image/") || mime.includes("tiff") || mime.includes("djvu")) continue;
      const candidate = info.thumburl || info.url;
      if (typeof candidate === "string" && candidate.startsWith("https://")) {
        urls.push(candidate);
      }
    }
    return urls.slice(0, 8);
  } catch {
    return [];
  }
}

export async function searchStreetAssets(keyword: string, config?: AiRequestConfig): Promise<{
  urls: string[];
  source: string;
}> {
  const cfg = resolveAiConfig(config);
  let searchQuery = keyword;

  // Try translating Chinese keywords to concise English for better Commons hits
  if (/[\u4e00-\u9fa5]/.test(keyword) && (cfg.google.apiKey || cfg.openai.apiKey)) {
    try {
      const tr = await generateTextOrVision({
        prompt: `Translate this urban street furniture/landscape keyword into 2-4 concise English search words for Wikimedia Commons. Return ONLY the English words, no punctuation: "${keyword}"`,
        config,
      });
      if (tr.text && tr.text.length < 60) {
        searchQuery = tr.text.replace(/["'\n]/g, "").trim();
      }
    } catch {
      // ignore translation error
    }
  }

  // Primary: reliable Wikimedia Commons direct thumbnails
  const wikiUrls = await searchWikimediaCommons(searchQuery);
  if (wikiUrls.length >= 4) {
    return { urls: wikiUrls, source: "Wikimedia Commons" };
  }

  // Secondary: Google Search Grounding if Google key is available
  if (cfg.google.apiKey) {
    try {
      const ai = createGoogleClient(cfg.google);
      const response = await ai.models.generateContent({
        model: cfg.google.textModel,
        contents: `Find 8 high-quality DIRECT image URLs (.png, .jpg, .webp) for "${searchQuery}" suitable for an urban streetscape redesign collage. Use reliable open hosts like upload.wikimedia.org or images.unsplash.com. Never use pixabay.com or purepng.com. Return ONLY a JSON array of URL strings.`,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
        },
      });
      const text = response.text || "";
      const parsed = extractJsonFromText<string[]>(text);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (u) => typeof u === "string" && u.startsWith("https://") && !isProblematicAssetUrl(u)
        );
        const merged = Array.from(new Set([...wikiUrls, ...cleaned])).slice(0, 8);
        if (merged.length > 0) {
          return { urls: merged, source: "Wikimedia + Google Search" };
        }
      }
    } catch {
      // fall through
    }
  }

  return { urls: wikiUrls, source: "Wikimedia Commons" };
}

export async function testProviderConnection(
  provider: AiProvider,
  config?: AiRequestConfig
): Promise<{ ok: boolean; provider: AiProvider; model: string; latencyMs: number; message: string }> {
  const start = Date.now();
  const cfg = resolveAiConfig(config);
  const model = provider === "google" ? cfg.google.textModel : cfg.openai.textModel;

  try {
    const res = await generateTextOrVision({
      prompt: "Reply with exactly: OK",
      config,
      forceProvider: provider,
    });
    return {
      ok: true,
      provider,
      model: res.model,
      latencyMs: Date.now() - start,
      message: `连接成功（响应：${res.text.slice(0, 40)}）`,
    };
  } catch (err: any) {
    return {
      ok: false,
      provider,
      model,
      latencyMs: Date.now() - start,
      message: err?.message || "连接失败",
    };
  }
}
