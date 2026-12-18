"use client";

import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  MapPin,
  Plane,
  Shirt,
  Sparkles,
  Wind,
} from "lucide-react";
import { WeatherIcon } from "@/components/trip/WeatherBadge";
import {
  buildGoogleMapsUrl,
  computeTripPhase,
  computeTripProgress,
  formatShortDate,
} from "@/lib/trip-utils";
import type {
  DailyWeather,
  PersonalChecklist,
  Trip,
  WeatherResponse,
} from "@/types/trip";

interface BriefingTabProps {
  trip: Trip;
  personalChecklist: PersonalChecklist;
  weather: WeatherResponse | null;
  weatherLoading: boolean;
  onJumpToTab: (
    tab: "briefing" | "itinerary" | "checklists" | "food" | "leader",
    dayNumber?: number
  ) => void;
  onAskLeader: (prompt: string) => void;
  onOpenFlights: () => void;
}

export function BriefingTab({
  trip,
  personalChecklist,
  weather,
  weatherLoading,
  onJumpToTab,
  onAskLeader,
  onOpenFlights,
}: BriefingTabProps) {
  const phase = computeTripPhase(trip.startDate, trip.endDate);
  const progress = computeTripProgress(trip, personalChecklist);

  const focusDayNumber = phase.currentDayNumber ?? 1;
  const focusDay =
    trip.days.find((d) => d.dayNumber === focusDayNumber) ?? trip.days[0];

  const focusWeather: DailyWeather | undefined =
    weather?.days.find((w) => w.date === focusDay?.date) ?? weather?.days[0];

  const nextItineraryItem =
    focusDay?.items.find((i) => !i.completed) ??
    trip.days.flatMap((d) => d.items).find((i) => !i.completed);

  const nextFlight =
    phase.phase === "return_day"
      ? trip.flights.find((f) => f.direction === "return") ?? trip.flights[0]
      : trip.flights.find((f) => f.direction === "outbound") ?? trip.flights[0];

  return (
    <div className="space-y-4">
      {/* Smart Phase Card */}
      <section className="rounded-3xl bg-[#1B263B] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D95D39] px-3 py-1 text-xs font-bold text-white">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {phase.label}
          </span>
          <span className="text-xs text-slate-300">
            {formatShortDate(trip.startDate)} – {formatShortDate(trip.endDate)}
          </span>
        </div>

        <h2 className="mt-3 text-xl font-bold leading-snug">{trip.title}</h2>
        <p className="mt-1.5 text-sm text-slate-200">{phase.summary}</p>

        {/* Progress Snapshot */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-3 text-center">
          <button
            type="button"
            onClick={() => onJumpToTab("itinerary", focusDayNumber)}
            className="rounded-xl px-2 py-1.5 hover:bg-white/10"
          >
            <div className="text-lg font-bold">
              {progress.itineraryDone}/{progress.itineraryTotal}
            </div>
            <div className="text-[11px] text-slate-300">行程已消</div>
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab("checklists")}
            className="rounded-xl px-2 py-1.5 hover:bg-white/10"
          >
            <div className="text-lg font-bold">
              {progress.checklistDone}/{progress.checklistTotal}
            </div>
            <div className="text-[11px] text-slate-300">清單打勾</div>
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab("food")}
            className="rounded-xl px-2 py-1.5 hover:bg-white/10"
          >
            <div className="text-lg font-bold">
              {progress.foodDone + progress.souvenirDone}/
              {progress.foodTotal + progress.souvenirTotal}
            </div>
            <div className="text-[11px] text-slate-300">吃買打卡</div>
          </button>
        </div>
      </section>

      {/* Live Weather & Outfit Card */}
      <section className="rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shirt className="h-5 w-5 text-[#D95D39]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#1B263B]">
              {trip.destination} 即時天氣與穿著建議
            </h3>
          </div>
          {focusWeather ? (
            <span className="text-xs font-medium text-[#5B677D]">
              {formatShortDate(focusWeather.date)}
            </span>
          ) : null}
        </div>

        {weatherLoading && !focusWeather ? (
          <p className="mt-3 text-sm text-[#5B677D]">正在抓取即時氣象預報...</p>
        ) : focusWeather ? (
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between rounded-2xl bg-[#FAF8F4] p-3.5 border border-[#E8E2D6]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs">
                  <WeatherIcon iconKey={focusWeather.iconKey} className="h-7 w-7" />
                </div>
                <div>
                  <div className="text-base font-bold text-[#1B263B]">
                    {focusWeather.conditionLabel} · {focusWeather.tempMinC}° –{" "}
                    {focusWeather.tempMaxC}°C
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#5B677D]">
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                      降雨 {focusWeather.precipitationProbabilityMax}%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Wind className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      風速 {focusWeather.windSpeedMaxKmh} km/h
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-bold text-[#2A7B62]">
                  {focusWeather.outfit.headline}
                </span>
                {focusWeather.outfit.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#F2EDE3] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B263B]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <p className="text-sm leading-relaxed text-[#1B263B]">
                {focusWeather.outfit.clothingLayers}
              </p>
              <p className="text-xs text-[#5B677D]">
                👟 {focusWeather.outfit.footwearTip}
              </p>
              {focusWeather.outfit.gearReminders.map((g, i) => (
                <p key={i} className="text-xs text-[#5B677D]">
                  🎒 {g}
                </p>
              ))}
            </div>

            {weather?.notice ? (
              <p className="rounded-xl bg-[#F2EDE3] px-3 py-2 text-xs text-[#5B677D]">
                {weather.notice}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onAskLeader(
                    `根據 ${formatShortDate(focusWeather.date)} 的天氣（${focusWeather.conditionLabel}、${focusWeather.tempMinC}~${focusWeather.tempMaxC}°C、降雨 ${focusWeather.precipitationProbabilityMax}%），我今天安排去「${focusDay?.title || trip.destination}」，請問具體穿搭與早晚溫差建議？`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#1B263B] ring-1 ring-[#E8E2D6] hover:bg-[#F2EDE3]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
                問 AI 領隊今日穿搭細節
              </button>
              {focusWeather.isRainy ||
              focusWeather.precipitationProbabilityMax >= 45 ? (
                <button
                  type="button"
                  onClick={() =>
                    onAskLeader(
                      `Day ${focusDay?.dayNumber ?? 1} 降雨機率偏高（${focusWeather.precipitationProbabilityMax}%），請幫我看目前的戶外行程並提供可一鍵替換的室內雨備方案！`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-900 ring-1 ring-sky-200 hover:bg-sky-100"
                >
                  🌧️ 一鍵請領隊排雨天備案
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-[#5B677D]">
            離線中或暫無法連線 Open-Meteo，連線後將自動更新最新氣溫與穿搭建議。
          </p>
        )}
      </section>

      {/* Next Up Itinerary Card */}
      {nextItineraryItem ? (
        <section className="rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#D95D39]">
              下一站待消行程
            </span>
            <button
              type="button"
              onClick={() => onJumpToTab("itinerary", focusDayNumber)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1B263B] hover:text-[#D95D39]"
            >
              看全部時間軸
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#5B677D]">
                {nextItineraryItem.time} · {nextItineraryItem.locationName}
              </div>
              <div className="mt-1 text-base font-bold text-[#1B263B]">
                {nextItineraryItem.title}
              </div>
              {nextItineraryItem.notes ? (
                <p className="mt-1 text-xs leading-relaxed text-[#5B677D]">
                  {nextItineraryItem.notes}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={buildGoogleMapsUrl(nextItineraryItem.mapQuery, trip.destination)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A7B62] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#226450]"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              開啟 Google Maps 導航
            </a>
            <button
              type="button"
              onClick={() => onJumpToTab("itinerary", focusDayNumber)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#1B263B]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#2A7B62]" aria-hidden="true" />
              前往打勾消掉
            </button>
          </div>
        </section>
      ) : null}

      {/* Compact Flight Quick Card */}
      {nextFlight ? (
        <section className="rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs">
          <button
            type="button"
            onClick={onOpenFlights}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1B263B]/8 text-[#1B263B]">
                <Plane className="h-5 w-5 text-[#D95D39]" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#5B677D]">
                  {nextFlight.direction === "outbound" ? "去程航班" : "回程航班"} ·{" "}
                  {nextFlight.flightNumber}（{formatShortDate(nextFlight.date)}）
                </div>
                <div className="text-sm font-bold text-[#1B263B]">
                  {nextFlight.departureAirport} {nextFlight.departureTime} →{" "}
                  {nextFlight.arrivalAirport} {nextFlight.arrivalTime}
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#1B263B] ring-1 ring-[#E8E2D6]">
              詳情 & 動態
            </span>
          </button>
        </section>
      ) : null}

      {/* Return Reminder Highlight if on return day or nearing end */}
      {phase.phase === "return_day" ? (
        <section className="rounded-3xl border border-[#D95D39]/40 bg-[#D95D39]/8 p-4">
          <h3 className="text-sm font-bold text-[#B34222]">
            ✈️ 回程日貼心提醒
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#1B263B]">
            {trip.returnNotices.airportTransferTip ||
              "請提早前往機場，確認行動電源放隨身行李、液體與免稅液態物放託運。"}
          </p>
          <button
            type="button"
            onClick={() => onJumpToTab("checklists")}
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#B34222] underline"
          >
            開啟回程檢查清單 & 退稅/安檢規範
          </button>
        </section>
      ) : null}
    </div>
  );
}
