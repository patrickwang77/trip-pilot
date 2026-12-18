"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Compass,
  FileText,
  FileUp,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { useAuth } from "@/components/AuthProvider";
import { saveNewTrip } from "@/lib/trip-repository";
import { addDaysToDateString, getLocalDateString } from "@/lib/trip-utils";
import type { PersonalChecklist, Trip } from "@/types/trip";

export default function NewTripPage() {
  const router = useRouter();
  const { user, loading, accessLoading, isAllowlisted, isFirebaseMode, getIdToken } =
    useAuth();

  const [mode, setMode] = useState<"destination" | "digest">("destination");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    const today = getLocalDateString();
    setStartDate((prev) => prev || today);
    setEndDate((prev) => prev || addDaysToDateString(today, 3));
  }, []);
  const [preferences, setPreferences] = useState("");
  const [rawText, setRawText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setFiles((prev) => [...prev, ...selected].slice(0, 5));
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError("請先回首頁登入 Google 帳號後再建立旅程");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const token = await getIdToken();
      let response: Response;

      if (mode === "digest" && files.length > 0) {
        const fd = new FormData();
        fd.append("mode", mode);
        fd.append("destination", destination);
        fd.append("startDate", startDate);
        fd.append("endDate", endDate);
        fd.append("preferences", preferences);
        fd.append("rawText", rawText);
        for (const f of files) {
          fd.append("files", f);
        }
        response = await fetch("/api/ai/ingest-trip", {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: fd,
        });
      } else {
        response = await fetch("/api/ai/ingest-trip", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            mode,
            destination,
            startDate,
            endDate,
            preferences,
            rawText,
          }),
        });
      }

      const payload = (await response.json()) as {
        trip?: Trip;
        personalChecklist?: PersonalChecklist;
        error?: string;
      };

      if (!response.ok || !payload.trip || !payload.personalChecklist) {
        setError(payload.error || "建立行程失敗，請稍後再試");
        return;
      }

      const savedId = await saveNewTrip(
        payload.trip,
        payload.personalChecklist,
        token
      );
      router.push(`/trips/${savedId}`);
    } catch {
      setError("網路或伺服器回應異常，請稍後再試");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F4] pb-16">
      <header className="sticky top-0 z-20 border-b border-[#E8E2D6] bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href="/"
            aria-label="返回首頁"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E2D6] bg-white text-[#1B263B] hover:bg-[#F2EDE3]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-base font-bold text-[#1B263B]">
              AI 建立 / 消化旅程手冊
            </h1>
            <p className="text-xs text-[#5B677D]">
              一次生成每日時間軸、美食伴手禮、行前與回程清單
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-5">
        {isFirebaseMode && (loading || accessLoading) ? (
          <div className="rounded-3xl border border-[#E8E2D6] bg-white p-8 text-center text-sm text-[#5B677D]">
            正在驗證帳號權限...
          </div>
        ) : isFirebaseMode && user && !isAllowlisted ? (
          <AccessDeniedCard />
        ) : (
          <>
        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="建立方式"
          className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E8E2D6] bg-[#F2EDE3] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "destination"}
            onClick={() => setMode("destination")}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition ${
              mode === "destination"
                ? "bg-white text-[#1B263B] shadow-xs"
                : "text-[#5B677D] hover:text-[#1B263B]"
            }`}
          >
            <Compass className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
            只填目的地從零規劃
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "digest"}
            onClick={() => setMode("digest")}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition ${
              mode === "digest"
                ? "bg-white text-[#1B263B] shadow-xs"
                : "text-[#5B677D] hover:text-[#1B263B]"
            }`}
          >
            <FileText className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
            貼行程 / 傳 PDF・截圖消化
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-5 space-y-5 rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs sm:p-6"
        >
          <div>
            <label
              htmlFor="destination-input"
              className="flex items-center gap-1.5 text-sm font-bold text-[#1B263B]"
            >
              <MapPin className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
              目的地{mode === "destination" ? "（必填）" : "（選填，若文件內含可留空）"}
            </label>
            <input
              id="destination-input"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              required={mode === "destination"}
              placeholder="例如：日本福岡、韓國釜山、東京鎌倉"
              className="mt-2 w-full rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-3 text-sm text-[#1B263B] placeholder:text-[#8A94A6] focus:border-[#D95D39] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="start-date"
                className="flex items-center gap-1.5 text-xs font-bold text-[#5B677D]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                出發日期
              </label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1B263B] focus:border-[#D95D39] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="end-date"
                className="flex items-center gap-1.5 text-xs font-bold text-[#5B677D]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                回程日期
              </label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1B263B] focus:border-[#D95D39] focus:outline-none"
              />
            </div>
          </div>

          {mode === "digest" ? (
            <>
              <div>
                <label
                  htmlFor="raw-text"
                  className="block text-sm font-bold text-[#1B263B]"
                >
                  貼上現有行程草稿、機票訂房文字或筆記
                </label>
                <textarea
                  id="raw-text"
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="可直接貼上：航班編號/時間、飯店名稱、想去的景點清單、Google Keep 或 LINE 記事本的旅遊草稿..."
                  className="mt-2 w-full rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] p-4 text-sm leading-relaxed text-[#1B263B] placeholder:text-[#8A94A6] focus:border-[#D95D39] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-sm font-bold text-[#1B263B]">
                  上傳行程 PDF、電子機票或訂房截圖（選填，最多 5 份，單檔 ≤ 10MB）
                </span>
                <label className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#D8D0C0] bg-[#FAF8F4] px-4 py-6 text-center transition hover:border-[#D95D39]">
                  <FileUp className="h-6 w-6 text-[#D95D39]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#1B263B]">
                    點擊選擇 PDF 或 PNG / JPG 截圖
                  </span>
                  <span className="text-xs text-[#5B677D]">
                    Gemini 4 將自動辨識航班、時間、地址與注意事項
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {files.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {files.map((f, idx) => (
                      <li
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-[#1B263B]">
                          {f.name}（{Math.max(1, Math.round(f.size / 1024))} KB）
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          aria-label={`移除 ${f.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </>
          ) : null}

          <div>
            <label
              htmlFor="preferences-input"
              className="block text-sm font-bold text-[#1B263B]"
            >
              旅遊偏好、同行成員或特殊需求（選填）
            </label>
            <input
              id="preferences-input"
              type="text"
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              placeholder="例如：不吃生食、帶長輩步調放慢、想逛扭蛋與古著、搭早去晚回班機"
              className="mt-2 w-full rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-3 text-sm text-[#1B263B] placeholder:text-[#8A94A6] focus:border-[#D95D39] focus:outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D95D39] px-5 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#C24F2D] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                AI 領隊正在聯網查證並整理專屬手冊（約 10–25 秒）...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                {mode === "destination"
                  ? "請 AI 規劃完整旅遊手冊"
                  : "請 AI 消化並整理成旅遊手冊"}
              </>
            )}
          </button>
        </form>
          </>
        )}
      </main>
    </div>
  );
}
