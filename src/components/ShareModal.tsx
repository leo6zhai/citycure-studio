import React, { useState } from "react";
import { X, Share2, Copy, Check, Globe, AlertTriangle, ShieldCheck } from "lucide-react";
import { Lang, UI_TEXT } from "../i18n";

interface Props {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

export function ShareModal({ open, lang, onClose }: Props) {
  const t = UI_TEXT[lang];
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";
  const hostname = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const isLocalhost =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0" || hostname.endsWith(".local");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: "CityCure Studio",
        text: t.brandSub,
        url: currentUrl,
      });
    } catch {
      // user cancelled
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-600 text-white">
              <Share2 size={17} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">{t.shareTitle}</h2>
              <p className="text-xs text-stone-500">{t.shareSub}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {isLocalhost ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                {t.shareLocalWarningTitle}
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">{t.shareLocalWarningBody}</p>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <Globe size={16} className="text-emerald-600 shrink-0" />
              <span>{t.sharePublicReady}</span>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={currentUrl}
              className="flex-1 px-3 py-2 text-xs font-mono bg-stone-100 border border-stone-200 rounded-xl text-stone-700 outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? t.copied : t.copyLink}
            </button>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="px-3 py-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-semibold shrink-0"
              >
                {t.nativeShare}
              </button>
            )}
          </div>

          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600 flex items-start gap-2 leading-relaxed">
            <ShieldCheck size={15} className="text-teal-600 shrink-0 mt-0.5" />
            <span>{t.shareByokNote}</span>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-stone-200 bg-stone-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
