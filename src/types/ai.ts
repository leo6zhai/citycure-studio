export type AiProvider = "google" | "openai";

export interface AiSettings {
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

export interface ServerAiStatus {
  envConfigured: {
    google: boolean;
    openai: boolean;
  };
  defaults: {
    googleTextModel: string;
    googleImageModel: string;
    googleBaseUrl: string;
    openaiBaseUrl: string;
    openaiTextModel: string;
    openaiImageModel: string;
  };
}

export const GOOGLE_TEXT_MODELS = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash（推荐·快且稳）" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro（深度分析）" },
  { id: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" },
];

export const GOOGLE_IMAGE_MODELS = [
  { id: "gemini-2.5-flash-image", label: "Gemini 2.5 Flash Image（支持图生图/消除）" },
  { id: "gemini-3.1-flash-image-preview", label: "Gemini 3.1 Flash Image Preview" },
  { id: "imagen-3.0-generate-002", label: "Imagen 3.0（仅文生图）" },
];

export const OPENAI_TEXT_MODELS = [
  { id: "gpt-4.1", label: "GPT-4.1（推荐·视觉与JSON强）" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 Mini（高性价比）" },
  { id: "gpt-4o", label: "GPT-4o" },
  { id: "gpt-5", label: "GPT-5" },
];

export const OPENAI_IMAGE_MODELS = [
  { id: "gpt-image-1", label: "GPT Image 1（推荐·支持文生图与图生图编辑）" },
  { id: "gpt-image-1.5", label: "GPT Image 1.5" },
  { id: "dall-e-3", label: "DALL-E 3（仅文生图）" },
];

export const DEFAULT_AI_SETTINGS: AiSettings = {
  textProvider: "google",
  imageProvider: "google",
  google: {
    apiKey: "",
    baseUrl: "",
    textModel: "gemini-2.5-flash",
    imageModel: "gemini-2.5-flash-image",
  },
  openai: {
    apiKey: "",
    baseUrl: "https://api.openai.com/v1",
    textModel: "gpt-4.1",
    imageModel: "gpt-image-1",
  },
};
