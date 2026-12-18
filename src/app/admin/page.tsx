"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface AllowlistEntry {
  email: string;
  role: "admin" | "member";
  note?: string;
  addedBy?: string;
  addedAt?: string;
}

export default function AdminAllowlistPage() {
  const { user, loading, accessLoading, isAdmin, getIdToken } = useAuth();
  const [entries, setEntries] = useState<AllowlistEntry[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchList = useCallback(async () => {
    setListLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin/allowlist", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data = (await res.json()) as {
        entries?: AllowlistEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "無法載入白名單");
        return;
      }
      setEntries(data.entries ?? []);
    } catch {
      setError("連線異常，無法取得白名單");
    } finally {
      setListLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (!loading && !accessLoading && isAdmin) {
      void fetchList();
    } else if (!loading && !accessLoading) {
      setListLoading(false);
    }
  }, [loading, accessLoading, isAdmin, fetchList]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin/allowlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ email: email.trim(), note: note.trim() }),
      });
      const data = (await res.json()) as {
        entry?: AllowlistEntry;
        error?: string;
      };
      if (!res.ok || !data.entry) {
        setError(data.error || "新增失敗");
        return;
      }
      setSuccessMsg(`已將 ${data.entry.email} 加入白名單！`);
      setEmail("");
      setNote("");
      await fetchList();
    } catch {
      setError("連線失敗，請稍後再試");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (targetEmail: string) => {
    if (
      !window.confirm(
        `確定要將 ${targetEmail} 從白名單移除嗎？移除後對方將立即無法使用此 App。`
      )
    ) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin/allowlist", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "移除失敗");
        return;
      }
      setSuccessMsg(`已移除 ${targetEmail}`);
      await fetchList();
    } catch {
      setError("連線失敗，請稍後再試");
    }
  };

  if (loading || accessLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAF8F4] text-sm text-[#5B677D]">
        正在驗證管理員身分...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] px-4 py-12">
        <div className="mx-auto max-w-md rounded-3xl border border-[#E8E2D6] bg-white p-6 text-center shadow-xs">
          <h1 className="text-lg font-bold text-[#1B263B]">
            無權限存取管理員後台
          </h1>
          <p className="mt-2 text-sm text-[#5B677D]">
            此頁面僅限系統管理員本人開啟。
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-1.5 rounded-2xl bg-[#1B263B] px-5 py-2.5 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回首頁
          </Link>
        </div>
      </div>
    );
  }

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
            <h1 className="flex items-center gap-1.5 text-base font-bold text-[#1B263B]">
              <ShieldCheck className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
              白名單權限管理（僅管理員可見）
            </h1>
            <p className="text-xs text-[#5B677D]">
              只有清單內的 Google 帳號能發起旅程、輸入邀請碼加入團及呼叫 AI
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        <section className="rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-[#1B263B]">
            新增允許的旅伴 / 使用者（Google Email）
          </h2>
          <form onSubmit={handleAdd} className="mt-3 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="friend@gmail.com"
                aria-label="允許的 Google Email"
                className="rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-2.5 text-sm text-[#1B263B] focus:border-[#D95D39] focus:outline-none"
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="備註（選填，如：家人、福岡旅伴）"
                aria-label="備註"
                className="rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-2.5 text-sm text-[#1B263B] focus:border-[#D95D39] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !email.trim()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C24F2D] disabled:opacity-50 sm:w-auto"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              加入白名單
            </button>
          </form>

          {error ? (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          ) : null}
          {successMsg ? (
            <p className="mt-3 rounded-xl bg-[#2A7B62]/10 px-3 py-2 text-xs font-semibold text-[#2A7B62]">
              {successMsg}
            </p>
          ) : null}
        </section>

        <section className="rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#F2EDE3] pb-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#1B263B]">
              <UserCheck className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
              已開通帳號清單（{entries.length}）
            </h2>
          </div>

          {listLoading ? (
            <p className="py-6 text-center text-xs text-[#5B677D]">
              讀取白名單中...
            </p>
          ) : (
            <ul className="divide-y divide-[#F2EDE3]">
              {entries.map((item) => (
                <li
                  key={item.email}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-[#1B263B]">
                        {item.email}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.role === "admin"
                            ? "bg-[#1B263B] text-white"
                            : "bg-[#2A7B62]/15 text-[#2A7B62]"
                        }`}
                      >
                        {item.role === "admin" ? "管理員" : "白名單"}
                      </span>
                    </div>
                    {item.note ? (
                      <p className="mt-0.5 text-xs text-[#5B677D]">
                        備註：{item.note}
                      </p>
                    ) : null}
                  </div>

                  {item.role !== "admin" ? (
                    <button
                      type="button"
                      onClick={() => handleRemove(item.email)}
                      aria-label={`移除 ${item.email}`}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-[#F2EDE3] p-4 text-xs leading-relaxed text-[#5B677D]">
          <strong className="text-[#1B263B]">安全規則說明：</strong>
          白名單成員可自行發起旅程，或輸入您分享的 6 碼邀請碼加入指定該團；未在白名單內的
          Google 帳號即使拿到邀請碼也會被後端 API 與 Firestore 安全規則完全阻擋，無法消耗您的
          Gemini API 額度。
        </section>
      </main>
    </div>
  );
}
