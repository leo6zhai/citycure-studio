import { ReactNode } from "react";

export type MetricType = "boolean" | "scale5" | "number" | "percentage" | "select";

export interface Metric {
  id: string;
  label: string;
  type: MetricType;
  options?: string[];
}

export interface SubCategory {
  title: string;
  metrics: Metric[];
}

export interface MainCategory {
  id: string;
  title: string;
  icon: ReactNode;
  subCategories: SubCategory[];
}

export interface DesignIteration {
  id: string;
  imageUrl: string;
  strategy: string;
  score: number;
  reasoning: string;
  provider?: string;
  model?: string;
  note?: string;
  timestamp: number;
}

export interface SurveyData {
  id?: string;
  siteName: string;
  snapshotId: string;
  streetWidth: number;
  buildingHeight: number;
  hwRatio: number;
  canyonType: string;
  originalImageUrl: string;
  gestaltScore: number; // -3 to +3
  manualScoreOverride: boolean;
  taxonomyData: Record<string, any>;
  mechanismHypothesis: string;
  suggestions: string;
  selectedMaterials: string[];
  generatedResults: DesignIteration[];
  createdAt?: number;
  dateString?: string;
}
