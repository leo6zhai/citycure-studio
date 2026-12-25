import { NEGATIVE_METRICS, TAXONOMY } from "../data/taxonomy";
import { Metric, SurveyData } from "../types/survey";

const SAFE_IMAGE_DATA_URL = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeImageDataUrl(url?: string): string {
  if (!url) return "";
  const trimmed = url.trim();
  return SAFE_IMAGE_DATA_URL.test(trimmed) ? trimmed : "";
}

function formatMetricValue(metric: Metric, rawValue: unknown): string {
  if (rawValue === undefined || rawValue === null || rawValue === "") {
    return '<span class="muted">—</span>';
  }
  if (metric.type === "boolean") {
    const isTrue = rawValue === true;
    const isNeg = NEGATIVE_METRICS.includes(metric.id);
    const positive = isNeg ? !isTrue : isTrue;
    return `<span class="badge ${positive ? "badge-good" : "badge-neutral"}">${isTrue ? "Yes / 是" : "No / 否"}</span>`;
  }
  if (metric.type === "scale5") {
    const num = Math.max(1, Math.min(5, Number(rawValue) || 1));
    const pct = (num / 5) * 100;
    const isNeg = NEGATIVE_METRICS.includes(metric.id);
    return `<div class="meter-wrap"><div class="meter-track"><div class="meter-fill ${
      isNeg ? "bar-warn" : "bar-teal"
    }" style="width:${pct}%"></div></div><span class="mono">${num}/5</span></div>`;
  }
  if (metric.type === "percentage") {
    return `<span class="mono">${Math.max(0, Math.min(100, Number(rawValue) || 0))}%</span>`;
  }
  if (metric.type === "number") {
    return `<span class="mono">${Number.isFinite(Number(rawValue)) ? Number(rawValue) : escapeHtml(rawValue)}</span>`;
  }
  return `<span>${escapeHtml(rawValue)}</span>`;
}

const SHARED_STYLES = `
:root { --bg:#fafaf9; --card:#fff; --ink:#1c1917; --muted:#78716c; --line:#e7e5e4; --teal:#0d9488; --teal-soft:#f0fdfa; --emerald:#059669; --emerald-soft:#ecfdf5; --rose:#e11d48; --amber:#d97706; }
*{box-sizing:border-box}
body{margin:0;padding:32px 20px 64px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--ink);line-height:1.6}
.container{max-width:980px;margin:0 auto}
.header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;padding-bottom:18px;border-bottom:2px solid var(--ink);margin-bottom:24px}
.brand{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--teal);margin-bottom:4px}
h1{margin:0;font-size:26px;font-weight:700}
.meta-line{font-size:13px;color:var(--muted)}
.print-hint{font-size:12px;color:var(--muted);background:#fff;border:1px solid var(--line);padding:6px 12px;border-radius:999px}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.kpi-label{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.kpi-value{font-size:24px;font-weight:700;margin-top:4px}
.kpi-sub{font-size:12px;color:var(--muted);margin-top:2px}
.score-pos{color:var(--emerald)} .score-neg{color:var(--rose)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:18px;page-break-inside:avoid}
.card-title{margin:0 0 10px;font-size:14px;font-weight:700}
.card-accent{border-left:4px solid var(--teal)}
.image-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-bottom:18px}
.image-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.image-box img{width:100%;height:260px;object-fit:cover;border-radius:10px;display:block}
.prose{margin:0;font-size:14px;color:#44403c;white-space:pre-wrap}
.muted{color:var(--muted)} .mono{font-family:ui-monospace,Consolas,monospace;font-size:12px}
.cat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:14px}
.cat-card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;page-break-inside:avoid}
.cat-head{background:var(--teal-soft);border-bottom:1px solid #ccfbf1;padding:10px 14px;font-size:13px;font-weight:700;color:#115e59}
.sub-head{padding:8px 14px 4px;font-size:11px;font-weight:700;color:var(--teal)}
.metric-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 14px;border-bottom:1px solid #f5f5f4;font-size:12.5px}
.meter-wrap{display:flex;align-items:center;gap:8px}
.meter-track{width:68px;height:6px;background:#e7e5e4;border-radius:999px;overflow:hidden}
.meter-fill{height:100%;border-radius:999px}
.bar-teal{background:var(--teal)} .bar-warn{background:var(--amber)}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600}
.badge-good{background:var(--emerald-soft);color:var(--emerald)} .badge-neutral{background:#f5f5f4;color:#57534e}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:11px;text-transform:uppercase;color:var(--muted);background:#fafaf9}
.thumb{width:76px;height:50px;object-fit:cover;border-radius:6px;border:1px solid var(--line)}
.footer{margin-top:28px;padding-top:14px;border-top:1px solid var(--line);font-size:12px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
@media print{body{background:#fff;padding:0}.print-hint{display:none}}
`;

export function generateSurveyHtmlReport(data: SurveyData, selectedIterIdx = 0): string {
  const snapshotId = data.snapshotId?.trim() || "UNNAMED_SCENE";
  const dateStr = data.dateString || new Date().toLocaleString("zh-CN");
  const score = Number(data.gestaltScore) || 0;
  const activeIter = data.generatedResults[selectedIterIdx] || data.generatedResults[0];
  const originalImg = sanitizeImageDataUrl(data.originalImageUrl);
  const generatedImg = sanitizeImageDataUrl(activeIter?.imageUrl);
  const delta = activeIter ? Number((activeIter.score - score).toFixed(1)) : null;

  const taxonomyHtml = TAXONOMY.map((cat) => {
    const subsHtml = cat.subCategories
      .map(
        (sub) =>
          `<div class="sub-head">${escapeHtml(sub.title)}</div>` +
          sub.metrics
            .map(
              (m) =>
                `<div class="metric-row"><span>${escapeHtml(m.label)}</span>${formatMetricValue(
                  m,
                  data.taxonomyData?.[m.id]
                )}</div>`
            )
            .join("")
      )
      .join("");
    return `<div class="cat-card"><div class="cat-head">${escapeHtml(cat.title)}</div>${subsHtml}</div>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'none';" />
  <title>CityCure Report - ${escapeHtml(snapshotId)}</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div>
        <div class="brand">CityCure Studio · ${escapeHtml(data.siteName || "Field Survey")}</div>
        <h1>Streetscape Restoration Report</h1>
        <div class="meta-line">Snapshot ID: <span class="mono">${escapeHtml(snapshotId)}</span> · Recorded: ${escapeHtml(dateStr)}</div>
      </div>
      <div class="print-hint">按 Ctrl/Cmd + P 可保存为 PDF</div>
    </header>

    <section class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Before PRS / 现状评分</div>
        <div class="kpi-value ${score >= 0 ? "score-pos" : "score-neg"}">${score > 0 ? "+" : ""}${score}</div>
        <div class="kpi-sub">Scale -3.0 ~ +3.0</div>
      </div>
      ${
        activeIter
          ? `<div class="kpi">
        <div class="kpi-label">After PRS / 改造后评估</div>
        <div class="kpi-value ${activeIter.score >= 0 ? "score-pos" : "score-neg"}">${activeIter.score > 0 ? "+" : ""}${activeIter.score}</div>
        <div class="kpi-sub">${delta !== null ? `变化：${delta >= 0 ? "+" : ""}${delta}` : ""}</div>
      </div>`
          : ""
      }
      <div class="kpi">
        <div class="kpi-label">H/W Ratio / 高宽比</div>
        <div class="kpi-value">${escapeHtml(data.hwRatio)}</div>
        <div class="kpi-sub">${escapeHtml(data.canyonType)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Dimensions / 尺度</div>
        <div class="kpi-value">${escapeHtml(data.streetWidth)}m / ${escapeHtml(data.buildingHeight)}m</div>
        <div class="kpi-sub">Width (W) / Height (H)</div>
      </div>
    </section>

    <section class="image-grid">
      <div class="image-box">
        <h2 class="card-title">Original Scene / 现状原图</h2>
        ${originalImg ? `<img src="${originalImg}" alt="Before" />` : '<div class="muted">暂无原图</div>'}
      </div>
      <div class="image-box">
        <h2 class="card-title">Restorative Vision / 修复改造方案</h2>
        ${generatedImg ? `<img src="${generatedImg}" alt="After" />` : '<div class="muted">暂无改造图</div>'}
      </div>
    </section>

    <section class="card">
      <h2 class="card-title">Mechanism Hypothesis / 机制假设</h2>
      <p class="prose">${escapeHtml(data.mechanismHypothesis || "暂无记录")}</p>
    </section>

    <section class="card">
      <h2 class="card-title">Suggestions / 改造建议</h2>
      <p class="prose">${escapeHtml(data.suggestions || "暂无建议")}</p>
    </section>

    ${
      activeIter
        ? `<section class="card card-accent">
      <h2 class="card-title">Restorative Design Strategy / 设计策略</h2>
      <p class="prose">${escapeHtml(activeIter.strategy)}</p>
      <h3 class="card-title" style="margin-top:14px;">AI Self-Evaluation / 改造后评估说明</h3>
      <p class="prose">${escapeHtml(activeIter.reasoning)}</p>
    </section>`
        : ""
    }

    <section>
      <h2 class="card-title" style="margin:20px 0 12px;">Taxonomy Diagnostic Metrics / 分类诊断明细</h2>
      <div class="cat-grid">${taxonomyHtml}</div>
    </section>

    <footer class="footer">
      <span>Generated by CityCure Studio 2.0</span>
      <span>Standalone Offline HTML Report</span>
    </footer>
  </div>
</body>
</html>`;
}

export function generateArchiveHtmlReport(history: SurveyData[]): string {
  const count = history.length;
  const avgScore =
    count > 0 ? history.reduce((sum, item) => sum + (Number(item.gestaltScore) || 0), 0) / count : 0;
  const rowsHtml = history
    .map((item) => {
      const latest = item.generatedResults?.[0];
      const thumb = sanitizeImageDataUrl(latest?.imageUrl || item.originalImageUrl);
      const s = Number(item.gestaltScore) || 0;
      return `<tr>
        <td>${thumb ? `<img class="thumb" src="${thumb}" />` : "—"}</td>
        <td><div class="mono" style="font-weight:700">${escapeHtml(item.snapshotId || "No ID")}</div><div class="muted" style="font-size:11px">${escapeHtml(item.siteName || "")} · ${escapeHtml(item.dateString || "")}</div></td>
        <td class="mono">W ${escapeHtml(item.streetWidth)}m / H ${escapeHtml(item.buildingHeight)}m (H/W ${escapeHtml(item.hwRatio)})</td>
        <td class="mono ${s >= 0 ? "score-pos" : "score-neg"}" style="font-weight:700">${s > 0 ? "+" : ""}${s}${
        latest ? ` → ${latest.score > 0 ? "+" : ""}${latest.score}` : ""
      }</td>
        <td style="max-width:280px;font-size:12px">${escapeHtml(item.mechanismHypothesis || item.suggestions || "—")}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'none';" />
  <title>CityCure Studio Archive (${count})</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div>
        <div class="brand">CityCure Studio</div>
        <h1>Survey Archive Summary (${count} Records)</h1>
        <div class="meta-line">Exported: ${escapeHtml(new Date().toLocaleString("zh-CN"))} · Avg Before PRS: ${avgScore >= 0 ? "+" : ""}${avgScore.toFixed(2)}</div>
      </div>
      <div class="print-hint">按 Ctrl/Cmd + P 可保存为 PDF</div>
    </header>
    <section class="card" style="padding:0;overflow-x:auto">
      <table>
        <thead><tr><th>Preview</th><th>Snapshot / Site</th><th>Geometry</th><th>PRS (Before → After)</th><th>Diagnosis</th></tr></thead>
        <tbody>${rowsHtml || '<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">暂无归档记录</td></tr>'}</tbody>
      </table>
    </section>
  </div>
</body>
</html>`;
}

export function generateSurveyCsv(history: SurveyData[]): string | null {
  if (history.length === 0) return null;
  const allMetricIds: string[] = [];
  TAXONOMY.forEach((cat) => cat.subCategories.forEach((sub) => sub.metrics.forEach((m) => allMetricIds.push(m.id))));

  const fixedHeaders = [
    "Snapshot ID",
    "Site Name",
    "Date",
    "Street Width (m)",
    "Building Height (m)",
    "H/W Ratio",
    "Canyon Type",
    "Before PRS",
    "Latest After PRS",
    "PRS Delta",
    "Mechanism Hypothesis",
    "Suggestions",
    "Latest Strategy",
    "Latest Self-Evaluation",
  ];

  const fmt = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  const rows = history.map((item) => {
    const latest = item.generatedResults?.[0];
    const delta = latest ? Number((latest.score - item.gestaltScore).toFixed(1)) : "";
    const fixed = [
      fmt(item.snapshotId),
      fmt(item.siteName),
      fmt(item.dateString || ""),
      item.streetWidth,
      item.buildingHeight,
      item.hwRatio,
      fmt(item.canyonType),
      item.gestaltScore,
      latest ? latest.score : "",
      delta,
      fmt(item.mechanismHypothesis),
      fmt(item.suggestions),
      fmt(latest?.strategy || ""),
      fmt(latest?.reasoning || ""),
    ];
    const metrics = allMetricIds.map((id) => fmt(item.taxonomyData?.[id]));
    return [...fixed, ...metrics].join(",");
  });

  return "\uFEFF" + [[...fixedHeaders, ...allMetricIds].join(","), ...rows].join("\n");
}

export function downloadTextFile(content: string, rawFilename: string, mimeType: string) {
  const safeName = rawFilename.replace(/[^\w\u4e00-\u9fa5.-]+/g, "_") || "CityCure_Export";
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
