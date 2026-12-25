import React from "react";
import { Trees, Layout, Palette, Sun, Users, Footprints, Coffee, ShieldCheck } from "lucide-react";
import { MainCategory, SurveyData } from "../types/survey";

// Fixed from legacy p1/p2 bug:
// `no_ads` ("No Ads/Graffiti") and `no_wires` ("No Overhead Wires") are POSITIVE when true,
// so they are NO LONGER erroneously placed in NEGATIVE_METRICS.
export const NEGATIVE_METRICS = [
  "veg_dry_ratio",
  "veg_trash",
  "path_blocked",
  "detour_needed",
  "dark_corner_count",
];

export const TAXONOMY: MainCategory[] = [
  {
    id: "nature",
    title: "1. Natural Elements / 自然要素",
    icon: <Trees size={18} />,
    subCategories: [
      {
        title: "1.1 Aquatic Presence / 水体感知",
        metrics: [
          { id: "water_reachability", label: "Water Reachability / 水体可达性", type: "scale5" },
          { id: "water_sound", label: "Water Sound / 水体声音存在度", type: "scale5" },
          { id: "water_clarity", label: "Water Clarity / 水体清澈度", type: "scale5" },
        ],
      },
      {
        title: "1.2 Micro Greenery / 微观绿化",
        metrics: [
          { id: "plant_density", label: "Plant Density / 植物密度", type: "scale5" },
          { id: "plant_coherence", label: "Visual Coherence / 植物连贯性", type: "scale5" },
          { id: "plant_touchable", label: "Touchability / 植物可触性", type: "boolean" },
          { id: "plant_diversity", label: "Species Diversity / 绿植多样性 (Count)", type: "number" },
        ],
      },
      {
        title: "1.3 Arboreal Greenery / 乔木绿化",
        metrics: [
          { id: "tree_coverage", label: "Canopy Coverage / 树冠覆盖程度", type: "scale5" },
          { id: "tree_density", label: "Tree Density / 树木密度", type: "scale5" },
          { id: "tree_shade_path", label: "Shade on Path / 树荫覆盖人行道", type: "boolean" },
        ],
      },
      {
        title: "1.4 Maintenance / 植被维护",
        metrics: [
          { id: "veg_dry_ratio", label: "Withered Ratio / 干枯比例 (%)", type: "percentage" },
          { id: "veg_trash", label: "Litter Visibility / 垃圾可见度", type: "scale5" },
          {
            id: "veg_trim",
            label: "Trimming Quality / 修剪整洁度",
            type: "select",
            options: ["Low/低", "Med/中", "High/高"],
          },
        ],
      },
    ],
  },
  {
    id: "space",
    title: "2. Spatial Config / 空间构型",
    icon: <Layout size={18} />,
    subCategories: [
      {
        title: "2.1 Maintenance / 空间维护",
        metrics: [
          { id: "floor_clean", label: "Pavement Cleanliness / 地面整洁情况", type: "scale5" },
          { id: "floor_color_joy", label: "Pleasant Color / 地面颜色令人愉悦", type: "boolean" },
          { id: "no_ads", label: "No Ads/Graffiti / 无小广告附着", type: "boolean" },
          { id: "no_wires", label: "No Overhead Wires / 天空无乱拉线", type: "boolean" },
        ],
      },
      {
        title: "2.2 Morphology / 空间形态",
        metrics: [
          {
            id: "street_turn",
            label: "Street Linearity / 街道转折度",
            type: "select",
            options: ["Straight/直线", "Curved/曲线", "Zigzag/折线"],
          },
        ],
      },
      {
        title: "2.3 Continuity / 行人连续性",
        metrics: [
          { id: "path_blocked", label: "Obstruction / 被占道", type: "boolean" },
          { id: "detour_needed", label: "Detour Needed / 需要绕路", type: "boolean" },
        ],
      },
      {
        title: "2.4 Resting Nodes / 停留节点",
        metrics: [
          { id: "seat_count", label: "Seating Count / 可坐点数量", type: "number" },
          { id: "shaded_seat_count", label: "Shaded Seats / 阴凉下可坐区域", type: "number" },
        ],
      },
    ],
  },
  {
    id: "aesthetic",
    title: "3. Aesthetic Features / 美学特征",
    icon: <Palette size={18} />,
    subCategories: [
      {
        title: "3.1 Interface / 界面",
        metrics: [{ id: "facade_harmony", label: "Façade Harmony / 界面和谐度", type: "scale5" }],
      },
      {
        title: "3.2 Eye-level Details / 视线细节",
        metrics: [
          { id: "detail_count_low", label: "Eye-level Details / 1.5m以下细节数", type: "number" },
          { id: "decor_exist", label: "Decoration / 有装饰元素", type: "boolean" },
        ],
      },
      {
        title: "3.3 Landmarks / 小尺度地标",
        metrics: [
          { id: "landmark_count", label: "Landmarks / 识别点数量", type: "number" },
          { id: "nav_ref", label: "Navigational Ref / 可作导航参考", type: "boolean" },
        ],
      },
    ],
  },
  {
    id: "sensory",
    title: "4. Multisensory / 多感官氛围",
    icon: <Sun size={18} />,
    subCategories: [
      {
        title: "Ambience / 氛围",
        metrics: [
          { id: "light_comfort", label: "Light Comfort / 光影舒适度", type: "scale5" },
          { id: "acoustic_calm", label: "Acoustic Calm / 声景宁静度", type: "scale5" },
          { id: "color_comfort", label: "Color Comfort / 色彩舒适度", type: "scale5" },
          { id: "wind_comfort", label: "Wind Comfort / 风环境舒适度", type: "scale5" },
        ],
      },
    ],
  },
  {
    id: "social",
    title: "5. Social Affordances / 社会可供性",
    icon: <Users size={18} />,
    subCategories: [
      {
        title: "5.1 Amenities / 休憩设施",
        metrics: [{ id: "rest_facility_count", label: "Resting Amenities / 休憩设施数", type: "number" }],
      },
      {
        title: "5.2 Activity / 活动友好",
        metrics: [
          { id: "no_car_disturb", label: "No Car Disturbance / 无车干扰", type: "scale5" },
          { id: "activity_safety", label: "Safety / 安全性", type: "scale5" },
        ],
      },
      {
        title: "5.3 Informal Seating / 非正式坐具",
        metrics: [{ id: "informal_seat_count", label: "Informal Seating / 非正式坐具数", type: "number" }],
      },
    ],
  },
  {
    id: "human",
    title: "6. Human-scale / 人本尺度",
    icon: <Footprints size={18} />,
    subCategories: [
      {
        title: "6.1 Enclosure / 围合度",
        metrics: [
          { id: "angle_flat", label: "Flat Interface / 建筑角度平整", type: "boolean" },
          { id: "visual_guide", label: "Visual Guide / 有视线引导线条", type: "boolean" },
        ],
      },
    ],
  },
  {
    id: "vibrancy",
    title: "7. Vibrancy / 生活性与活力",
    icon: <Coffee size={18} />,
    subCategories: [
      {
        title: "7.1 Density / 密度",
        metrics: [{ id: "street_life_density", label: "Street Life Density / 街道人群密度", type: "scale5" }],
      },
      {
        title: "7.2 Functions / 日常功能",
        metrics: [
          { id: "food_count", label: "F&B Outlets / 餐饮数量", type: "number" },
          { id: "store_count", label: "Convenience Stores / 便利店数量", type: "number" },
          { id: "func_mix", label: "Functional Mix / 功能混合度", type: "scale5" },
        ],
      },
    ],
  },
  {
    id: "safety",
    title: "8. Safety & Comfort / 安全与舒适",
    icon: <ShieldCheck size={18} />,
    subCategories: [
      {
        title: "8.1 Pedestrian Safety / 行人安全",
        metrics: [
          { id: "ped_safety_sense", label: "Safety Sense / 行人安全感", type: "scale5" },
          { id: "dark_corner_count", label: "Dark Corners / 昏暗盲区数量", type: "number" },
        ],
      },
      {
        title: "8.2 Continuity / 步行连续性",
        metrics: [
          { id: "blind_track_full", label: "Tactile Paving / 盲道完整性", type: "scale5" },
          { id: "ramp_count", label: "Ramps / 无障碍坡道数量", type: "number" },
          { id: "manhole_rationality", label: "Manhole Layout / 井盖合理性", type: "scale5" },
        ],
      },
    ],
  },
];

export const TAXONOMY_PROMPT_STRUCTURE = TAXONOMY.map((cat) => ({
  category: cat.title,
  metrics: cat.subCategories.flatMap((sub) =>
    sub.metrics.map((m) => ({
      id: m.id,
      label: m.label,
      type: m.type,
      options: m.options,
    }))
  ),
}));

export const INITIAL_SURVEY_DATA: SurveyData = {
  siteName: "广州琶洲 / 深水埗社区微更新",
  snapshotId: "",
  streetWidth: 20,
  buildingHeight: 60,
  hwRatio: 3.0,
  canyonType: "Deep Canyon / 深街谷",
  originalImageUrl: "",
  gestaltScore: 0,
  manualScoreOverride: false,
  taxonomyData: {},
  mechanismHypothesis: "",
  suggestions: "",
  selectedMaterials: [],
  generatedResults: [],
};

export function calculateCanyonType(width: number, height: number) {
  const safeW = Math.max(1, width);
  const ratio = Number((height / safeW).toFixed(2));
  let type = "Medium / 中等街谷";
  if (ratio < 0.5) type = "Shallow / 浅街谷";
  else if (ratio > 2) type = "Deep Canyon / 深街谷";
  return { ratio, type };
}

export function calculateAutoPrsScore(taxonomyData: Record<string, any>): number {
  let score = 0;
  for (const cat of TAXONOMY) {
    for (const sub of cat.subCategories) {
      for (const m of sub.metrics) {
        const val = taxonomyData[m.id];
        if (val === undefined || val === null || val === "") continue;
        const isNeg = NEGATIVE_METRICS.includes(m.id);
        let delta = 0;

        if (m.type === "scale5") {
          delta = (Number(val) - 3) * 0.12;
        } else if (m.type === "boolean") {
          delta = val === true ? 0.2 : -0.08;
        } else if (m.type === "number") {
          delta = Math.min(Number(val) || 0, 5) * 0.06;
        } else if (m.type === "percentage") {
          delta = ((Number(val) || 0) / 100) * 0.6;
        } else if (m.type === "select" && m.id === "veg_trim") {
          if (String(val).startsWith("High")) delta = 0.2;
          else if (String(val).startsWith("Low")) delta = -0.2;
        }

        if (isNeg) delta = -Math.abs(delta);
        score += delta;
      }
    }
  }
  return Math.max(-3, Math.min(3, Number(score.toFixed(1))));
}
