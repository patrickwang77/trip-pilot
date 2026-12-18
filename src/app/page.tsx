"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Compass,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { useAuth } from "@/components/AuthProvider";
import {
  deleteTrip,
  seedFukuokaSampleTrip,
  subscribeUserTrips,
} from "@/lib/trip-repository";
import {
  computeTripPhase,
  computeTripProgress,
  formatShortDate,
} from "@/lib/trip-utils";
import type { Trip } from "@/types/trip";

export default function HomePage() {
  const router = useRouter();
  const {
    user,
    loading: authLoading,
    accessLoading,
    isAdmin,
    isAllowlisted,
    isFirebaseMode,
    signInWithGoogle,
    signOut,
    getIdToken,
    authError,
  } = useAuth();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [inviteCode, setInviteCode] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);

  useEffect(() => {
    if (authLoading || accessLoading) return;
    if (!user || !isAllowlisted) {
      setTrips([]);
      setTripsLoading(false);
      return;
    }

    setTripsLoading(true);
    const unsub = subscribeUserTrips(
      user.uid,
      (list) => {
        setTrips(list);
        setTripsLoading(false);
      },
      () => {
        setTripsLoading(false);
      }
    );
    return () => unsub();
  }, [user, authLoading, accessLoading, isAllowlisted]);

  const handleLoadFukuokaSample = async () => {
    if (!user) return;
    setSampleBusy(true);
    try {
      const token = await getIdToken();
      const id = await seedFukuokaSampleTrip(
        user.uid,
        user.displayName,
        token
      );
      router.push(`/trips/${id}`);
    } finally {
      setSampleBusy(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (!cleaned) return;
    setJoinError(null);
    setJoinBusy(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/trips/join", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          inviteCode: cleaned,
          photoURL: user?.photoURL ?? undefined,
        }),
      });
      const data = (await res.json()) as { tripId?: string; error?: string };
      if (!res.ok || !data.tripId) {
        setJoinError(data.error || "無法加入該旅程，請檢查邀請碼");
        return;
      }
      router.push(`/trips/${data.tripId}`);
    } catch {
      setJoinError("網路連線異常，請稍後再試");
    } finally {
      setJoinBusy(false);
    }
  };

  const handleDeleteTrip = async (tripId: string, title: string) => {
    if (!window.confirm(`確定要刪除「${title}」嗎？此操作無法復原。`)) return;
    await deleteTrip(tripId);
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F4] pb-14">
      <header className="sticky top-0 z-20 border-b border-[#E8E2D6] bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B263B] text-[#FAF8F4] shadow-xs">
              <Compass className="h-5 w-5 text-[#D95D39]" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-[#1B263B]">
                TripPilot AI
              </span>
              <span className="block text-xs text-[#5B677D]">
                隨身旅帳與 AI 領隊
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && user ? (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2A7B62]/30 bg-[#2A7B62]/10 px-3 py-2 text-xs font-bold text-[#2A7B62] hover:bg-[#2A7B62]/20"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                權限管理
              </Link>
            ) : null}
            {isFirebaseMode ? (
              user ? (
                <div className="flex items-center gap-2">
                  <span className="hidden text-xs font-medium text-[#5B677D] sm:inline">
                    {user.displayName}
                  </span>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E2D6] bg-white px-3 py-2 text-xs font-semibold text-[#1B263B] hover:bg-[#F2EDE3]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    登出
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#273652]"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Google 登入
                </button>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D95D39]/30 bg-[#D95D39]/10 px-3 py-1.5 text-xs font-semibold text-[#B34222]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                本機 Demo 模式
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 space-y-6">
        {authError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {authError}
          </div>
        ) : null}

        {/* Access Gate when signed in but not allowlisted */}
        {isFirebaseMode && user && accessLoading ? (
          <section className="rounded-3xl border border-[#E8E2D6] bg-white p-8 text-center text-sm text-[#5B677D]">
            正在驗證帳號存取權限...
          </section>
        ) : isFirebaseMode && user && !isAllowlisted ? (
          <AccessDeniedCard />
        ) : (
          <>
            {/* Hero Action Banner */}
            <section className="rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs sm:p-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2EDE3] px-3 py-1 text-xs font-semibold text-[#1B263B]">
                <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
                行前消化 · 即時天氣穿搭 · 旅伴同步消行程
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1B263B] sm:text-3xl">
                把雜亂旅遊筆記，變成會提醒你的隨身領隊
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5B677D]">
                輸入目的地從零規劃，或直接貼上行程文字、上傳 PDF／機票截圖讓 AI
                整理成結構化手冊。旅途中自動對接即時天氣穿搭，吃喝買玩一項項打勾消掉。
              </p>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/trips/new"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#D95D39] px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#C24F2D]"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  建立新旅程／匯入行程
                </Link>
                <button
                  type="button"
                  onClick={handleLoadFukuokaSample}
                  disabled={sampleBusy || (isFirebaseMode && (!user || !isAllowlisted))}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-5 py-3 text-sm font-semibold text-[#1B263B] transition hover:bg-[#EFE9DC] disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
                  {sampleBusy ? "載入範例中..." : "體驗「福岡 4 天 3 夜」範例"}
                </button>
              </div>
            </section>

            {/* Sign-in Prompt when Firebase Mode is active but user not signed in */}
            {isFirebaseMode && !authLoading && !user ? (
              <section className="rounded-3xl border border-[#D95D39]/30 bg-white p-6 text-center shadow-xs">
                <h2 className="text-lg font-bold text-[#1B263B]">
                  登入 Google 帳號開始同步你的旅程
                </h2>
                <p className="mt-1.5 text-sm text-[#5B677D]">
                  登入後可建立多趟雲端旅程、分享邀請碼與旅伴即時消行程，並隔離你的個人打包清單（限白名單帳號使用）。
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#1B263B] px-6 py-3 text-sm font-bold text-white hover:bg-[#273652]"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  使用 Google 一鍵登入
                </button>
              </section>
            ) : null}

            {/* Companion Join Box */}
            {user && isAllowlisted ? (
              <section className="rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1B263B]">
                  <Users className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
                  加入旅伴分享的行程
                </div>
                <form
                  onSubmit={handleJoinByCode}
                  className="mt-3 flex flex-col gap-2.5 sm:flex-row"
                >
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="輸入 6 碼邀請碼（例如 FUK4D3）"
                    aria-label="旅程邀請碼"
                    className="flex-1 rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-2.5 text-sm font-medium uppercase tracking-wider text-[#1B263B] placeholder:normal-case placeholder:tracking-normal placeholder:text-[#8A94A6] focus:border-[#D95D39] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={joinBusy || !inviteCode.trim()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#1B263B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#273652] disabled:opacity-50"
                  >
                    {joinBusy ? "加入中..." : "加入旅程"}
                  </button>
                </form>
                {joinError ? (
                  <p className="mt-2 text-xs font-medium text-red-600">{joinError}</p>
                ) : null}
              </section>
            ) : null}

            {/* Trips List */}
            {user && isAllowlisted ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-bold text-[#1B263B]">
                我的旅程手冊
              </h2>
              <span className="text-xs font-medium text-[#5B677D]">
                共 {trips.length} 趟
              </span>
            </div>

            {tripsLoading ? (
              <div className="rounded-3xl border border-[#E8E2D6] bg-white p-8 text-center text-sm text-[#5B677D]">
                正在讀取旅程手冊...
              </div>
            ) : trips.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#D8D0C0] bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#5B677D]">
                  還沒有任何旅程，點擊上方「建立新旅程」或載入福岡範例開始體驗！
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5">
                {trips.map((trip) => {
                  const phase = computeTripPhase(trip.startDate, trip.endDate);
                  const progress = computeTripProgress(trip);
                  const memberCount = trip.memberIds.length;
                  const isOwner = trip.ownerId === user.uid;

                  return (
                    <div
                      key={trip.id}
                      className="group relative rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs transition hover:border-[#D95D39]/50 sm:p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                phase.phase === "in_trip" ||
                                phase.phase === "return_day"
                                  ? "bg-[#D95D39]/15 text-[#B34222]"
                                  : phase.phase === "pre_trip"
                                    ? "bg-[#1B263B]/10 text-[#1B263B]"
                                    : "bg-[#2A7B62]/15 text-[#2A7B62]"
                              }`}
                            >
                              {phase.label}
                            </span>
                            {trip.isSample ? (
                              <span className="rounded-full bg-[#F2EDE3] px-2.5 py-0.5 text-xs font-semibold text-[#5B677D]">
                                內建範例
                              </span>
                            ) : null}
                            <span className="inline-flex items-center gap-1 text-xs text-[#5B677D]">
                              <Users className="h-3.5 w-3.5" aria-hidden="true" />
                              {memberCount} 人共用
                            </span>
                          </div>

                          <Link
                            href={`/trips/${trip.id}`}
                            className="mt-2 block text-lg font-bold text-[#1B263B] group-hover:text-[#D95D39]"
                          >
                            {trip.title}
                          </Link>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5B677D]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {trip.destination}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatShortDate(trip.startDate)} –{" "}
                              {formatShortDate(trip.endDate)}
                            </span>
                          </div>
                        </div>

                        {isOwner ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteTrip(trip.id, trip.title)}
                            aria-label={`刪除 ${trip.title}`}
                            className="icon-button inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-4 border-t border-[#F2EDE3] pt-3">
                        <div className="flex-1">
                          <div className="flex items-center justify-between text-xs text-[#5B677D]">
                            <span>
                              行程已消 {progress.itineraryDone}/
                              {progress.itineraryTotal} 項
                            </span>
                            <span className="font-semibold text-[#2A7B62]">
                              {progress.overallPercent}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F2EDE3]">
                            <div
                              className="h-full rounded-full bg-[#2A7B62] transition-all"
                              style={{ width: `${progress.overallPercent}%` }}
                            />
                          </div>
                        </div>

                        <Link
                          href={`/trips/${trip.id}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#1B263B] ring-1 ring-[#E8E2D6] hover:bg-[#1B263B] hover:text-white"
                        >
                          打開手冊
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
          </>
        )}
      </main>
    </div>
  );
}
