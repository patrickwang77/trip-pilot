"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  CalendarCheck,
  CheckSquare,
  Compass,
  Plane,
  Share2,
  UtensilsCrossed,
  WifiOff,
} from "lucide-react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { useAuth } from "@/components/AuthProvider";
import { BriefingTab } from "@/components/trip/BriefingTab";
import { ChecklistsTab } from "@/components/trip/ChecklistsTab";
import { FlightModal } from "@/components/trip/FlightModal";
import { FoodSouvenirTab } from "@/components/trip/FoodSouvenirTab";
import { ItineraryTab } from "@/components/trip/ItineraryTab";
import { LeaderChatTab } from "@/components/trip/LeaderChatTab";
import { ShareTripModal } from "@/components/trip/ShareTripModal";
import {
  savePersonalChecklist,
  subscribeGuideMessages,
  subscribePersonalChecklist,
  subscribeTrip,
  updateTrip,
} from "@/lib/trip-repository";
import { computeTripPhase } from "@/lib/trip-utils";
import type {
  GuideMessage,
  PersonalChecklist,
  Trip,
  WeatherResponse,
} from "@/types/trip";

type TabId = "briefing" | "itinerary" | "checklists" | "food" | "leader";

function TripWorkspaceContent({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = use(params);
  const {
    user,
    loading: authLoading,
    accessLoading,
    isAllowlisted,
    isFirebaseMode,
    getIdToken,
  } = useAuth();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [tripLoading, setTripLoading] = useState(true);
  const [personalChecklist, setPersonalChecklist] = useState<PersonalChecklist>({
    preTrip: [],
    returnTrip: [],
    updatedAt: "",
  });
  const [messages, setMessages] = useState<GuideMessage[]>([]);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>("briefing");
  const [activeDayNumber, setActiveDayNumber] = useState<number>(1);
  const [pendingLeaderPrompt, setPendingLeaderPrompt] = useState<string | null>(
    null
  );
  const [flightModalOpen, setFlightModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOffline(!navigator.onLine);
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    if (authLoading || accessLoading || !user || !isAllowlisted) {
      if (!authLoading && !accessLoading) setTripLoading(false);
      return;
    }
    setTripLoading(true);
    const unsubTrip = subscribeTrip(
      tripId,
      (data) => {
        setTrip(data);
        setTripLoading(false);
        if (data) {
          const phase = computeTripPhase(data.startDate, data.endDate);
          if (phase.currentDayNumber) {
            setActiveDayNumber(phase.currentDayNumber);
          }
        }
      },
      () => setTripLoading(false)
    );

    const unsubPersonal = subscribePersonalChecklist(
      tripId,
      user.uid,
      setPersonalChecklist
    );
    const unsubMsgs = subscribeGuideMessages(tripId, setMessages);

    return () => {
      unsubTrip();
      unsubPersonal();
      unsubMsgs();
    };
  }, [tripId, user, authLoading, accessLoading, isAllowlisted]);

  useEffect(() => {
    if (!trip?.coordinates) return;
    const { lat, lng, timezone } = trip.coordinates;
    let cancelled = false;

    const loadWeather = async () => {
      setWeatherLoading(true);
      try {
        const qs = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          timezone: timezone || "auto",
          startDate: trip.startDate,
          endDate: trip.endDate,
          locationName: trip.destination,
        });
        const res = await fetch(`/api/weather?${qs.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as WeatherResponse;
        if (!cancelled) setWeather(data);
      } catch {
        // Offline or network error handled gracefully
      } finally {
        if (!cancelled) setWeatherLoading(false);
      }
    };

    void loadWeather();
    return () => {
      cancelled = true;
    };
  }, [
    trip?.id,
    trip?.coordinates?.lat,
    trip?.coordinates?.lng,
    trip?.coordinates?.timezone,
    trip?.startDate,
    trip?.endDate,
    trip?.destination,
  ]);

  const handleUpdateTrip = async (nextTrip: Trip) => {
    setTrip(nextTrip);
    await updateTrip(nextTrip);
  };

  const handleUpdatePersonal = async (nextPersonal: PersonalChecklist) => {
    if (!user) return;
    setPersonalChecklist(nextPersonal);
    await savePersonalChecklist(tripId, user.uid, nextPersonal);
  };

  const handleApplyLeaderUpdates = async (
    nextTrip: Trip,
    nextPersonal: PersonalChecklist
  ) => {
    await handleUpdateTrip(nextTrip);
    await handleUpdatePersonal(nextPersonal);
  };

  const handleAskLeader = (prompt: string) => {
    setPendingLeaderPrompt(prompt);
    setActiveTab("leader");
  };

  if (tripLoading || (isFirebaseMode && accessLoading)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAF8F4] text-sm text-[#5B677D]">
        正在載入旅程手冊...
      </div>
    );
  }

  if (isFirebaseMode && user && !isAllowlisted) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] px-4 py-12">
        <AccessDeniedCard />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] px-4 py-12 text-center">
        <div className="mx-auto max-w-md rounded-3xl border border-[#E8E2D6] bg-white p-6">
          <h1 className="text-lg font-bold text-[#1B263B]">找不到這趟旅程</h1>
          <p className="mt-2 text-sm text-[#5B677D]">
            可能已被建立者刪除，或你尚未登入對應的 Google 帳號。
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-1.5 rounded-2xl bg-[#1B263B] px-5 py-2.5 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回旅程列表
          </Link>
        </div>
      </div>
    );
  }

  const actorUid = user?.uid ?? "demo-user";
  const actorName = user?.displayName ?? "旅人";

  const navItems: Array<{ id: TabId; label: string; icon: typeof Compass }> = [
    { id: "briefing", label: "總覽", icon: Compass },
    { id: "itinerary", label: "行程", icon: CalendarCheck },
    { id: "checklists", label: "清單", icon: CheckSquare },
    { id: "food", label: "吃買", icon: UtensilsCrossed },
    { id: "leader", label: "領隊", icon: Bot },
  ];

  return (
    <div className="min-h-dvh bg-[#FAF8F4] pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E8E2D6] bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/"
              aria-label="返回旅程總管"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8E2D6] bg-white text-[#1B263B] hover:bg-[#F2EDE3]"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-[#1B263B] sm:text-base">
                {trip.title}
              </h1>
              <p className="truncate text-[11px] text-[#5B677D]">
                {trip.destination} · {trip.memberIds.length} 人共用
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isOffline ? (
              <span
                title="離線模式：打勾變更將於連線後自動同步"
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900"
              >
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                離線快取中
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => setFlightModalOpen(true)}
              aria-label="查看航班與動態"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E8E2D6] bg-white px-3 text-xs font-bold text-[#1B263B] hover:bg-[#F2EDE3]"
            >
              <Plane className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
              <span className="hidden sm:inline">航班</span>
            </button>

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              aria-label="分享邀請碼給旅伴"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E8E2D6] bg-white px-3 text-xs font-bold text-[#1B263B] hover:bg-[#F2EDE3]"
            >
              <Share2 className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
              <span className="hidden sm:inline">分享</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-3xl px-3 pt-4 sm:px-4">
        {activeTab === "briefing" ? (
          <BriefingTab
            trip={trip}
            personalChecklist={personalChecklist}
            weather={weather}
            weatherLoading={weatherLoading}
            onJumpToTab={(tab, dayNum) => {
              if (dayNum) setActiveDayNumber(dayNum);
              setActiveTab(tab);
            }}
            onAskLeader={handleAskLeader}
            onOpenFlights={() => setFlightModalOpen(true)}
          />
        ) : null}

        {activeTab === "itinerary" ? (
          <ItineraryTab
            trip={trip}
            actorName={actorName}
            activeDayNumber={activeDayNumber}
            onSelectDay={setActiveDayNumber}
            weather={weather}
            onUpdateTrip={handleUpdateTrip}
            onAskLeader={handleAskLeader}
          />
        ) : null}

        {activeTab === "checklists" ? (
          <ChecklistsTab
            trip={trip}
            personalChecklist={personalChecklist}
            actorName={actorName}
            onUpdateTrip={handleUpdateTrip}
            onUpdatePersonal={handleUpdatePersonal}
          />
        ) : null}

        {activeTab === "food" ? (
          <FoodSouvenirTab
            trip={trip}
            actorName={actorName}
            onUpdateTrip={handleUpdateTrip}
            onAskLeader={handleAskLeader}
          />
        ) : null}

        {activeTab === "leader" ? (
          <LeaderChatTab
            trip={trip}
            personalChecklist={personalChecklist}
            weather={weather}
            activeDayNumber={activeDayNumber}
            messages={messages}
            actorUid={actorUid}
            actorName={actorName}
            getIdToken={getIdToken}
            pendingPrompt={pendingLeaderPrompt}
            onClearPendingPrompt={() => setPendingLeaderPrompt(null)}
            onApplyUpdates={handleApplyLeaderUpdates}
          />
        ) : null}
      </main>

      {/* Fixed Bottom Mobile Navigation */}
      <nav
        aria-label="旅程功能導覽"
        className="bottom-nav-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E8E2D6] bg-white/95 pt-1.5 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-[#D95D39]/12 text-[#D95D39]"
                    : "text-[#5B677D] hover:text-[#1B263B]"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <FlightModal
        open={flightModalOpen}
        onClose={() => setFlightModalOpen(false)}
        trip={trip}
        getIdToken={getIdToken}
        onUpdateTrip={handleUpdateTrip}
      />

      <ShareTripModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        trip={trip}
        isFirebaseMode={isFirebaseMode}
      />
    </div>
  );
}

export default function TripWorkspacePage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#FAF8F4] text-sm text-[#5B677D]">
          正在載入旅程手冊...
        </div>
      }
    >
      <TripWorkspaceContent params={params} />
    </Suspense>
  );
}
