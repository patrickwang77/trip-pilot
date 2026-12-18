"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, LogIn, Users } from "lucide-react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { useAuth } from "@/components/AuthProvider";

function JoinTripContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    loading,
    accessLoading,
    isAllowlisted,
    isFirebaseMode,
    signInWithGoogle,
    getIdToken,
  } = useAuth();

  const initialCode = (searchParams.get("code") || "").toUpperCase();
  const [code, setCode] = useState(initialCode);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setError(null);
    setJoining(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/trips/join", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          inviteCode: code.trim().toUpperCase(),
          photoURL: user?.photoURL ?? undefined,
        }),
      });
      const data = (await res.json()) as { tripId?: string; error?: string };
      if (!res.ok || !data.tripId) {
        setError(data.error || "加入失敗，請確認邀請碼");
        return;
      }
      router.push(`/trips/${data.tripId}`);
    } catch {
      setError("連線失敗，請稍後再試");
    } finally {
      setJoining(false);
    }
  };

  if (isFirebaseMode && user && !accessLoading && !isAllowlisted) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] px-4 py-8">
        <AccessDeniedCard />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAF8F4] px-4 py-8">
      <div className="mx-auto max-w-md rounded-3xl border border-[#E8E2D6] bg-white p-6 shadow-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B677D] hover:text-[#1B263B]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          返回首頁
        </Link>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2A7B62]/15 text-[#2A7B62]">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#1B263B]">
              加入旅伴共用旅程
            </h1>
            <p className="text-xs text-[#5B677D]">
              同步每日行程、美食清單與團體打包進度
            </p>
          </div>
        </div>

        {isFirebaseMode && !loading && !user ? (
          <div className="mt-6 rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] p-4 text-center">
            <p className="text-sm text-[#5B677D]">
              請先登入 Google 帳號，即可憑邀請碼加入旅程。
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-[#1B263B] px-5 py-2.5 text-sm font-bold text-white"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Google 一鍵登入
            </button>
          </div>
        ) : (
          <form onSubmit={handleJoin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="join-code"
                className="block text-xs font-bold text-[#5B677D]"
              >
                旅程邀請碼
              </label>
              <input
                id="join-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="例如 FUK4D3"
                required
                className="mt-1.5 w-full rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-3 text-center text-lg font-bold uppercase tracking-widest text-[#1B263B] focus:border-[#D95D39] focus:outline-none"
              />
            </div>

            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={joining || !code.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D95D39] px-5 py-3 text-sm font-bold text-white hover:bg-[#C24F2D] disabled:opacity-60"
            >
              {joining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  正在加入旅程...
                </>
              ) : (
                "加入這趟旅程"
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#FAF8F4] text-sm text-[#5B677D]">
          載入邀請頁面中...
        </div>
      }
    >
      <JoinTripContent />
    </Suspense>
  );
}
