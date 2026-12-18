"use client";

import { useState } from "react";
import { ExternalLink, Loader2, Plane, RefreshCw } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  buildFlightAwareUrl,
  buildFlightTrackerUrl,
  formatShortDate,
} from "@/lib/trip-utils";
import type { FlightInfo, GuideSource, Trip } from "@/types/trip";

interface FlightModalProps {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  getIdToken: () => Promise<string | null>;
  onUpdateTrip: (nextTrip: Trip) => Promise<void>;
}

export function FlightModal({
  open,
  onClose,
  trip,
  getIdToken,
  onUpdateTrip,
}: FlightModalProps) {
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkFlightLive = async (flight: FlightInfo) => {
    setError(null);
    setCheckingId(flight.id);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/ai/flight-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          flightNumber: flight.flightNumber,
          airline: flight.airline,
          date: flight.date,
          departureAirport: flight.departureAirport,
          arrivalAirport: flight.arrivalAirport,
        }),
      });

      const data = (await res.json()) as {
        statusBadge?: string;
        summary?: string;
        terminalInfo?: string;
        checkInReminder?: string;
        sources?: GuideSource[];
        checkedAt?: string;
        error?: string;
      };

      if (!res.ok || !data.summary) {
        setError(data.error || "查詢失敗，請改用下方即時航班追蹤連結");
        return;
      }

      const nextFlights = trip.flights.map((f) =>
        f.id === flight.id
          ? {
              ...f,
              statusNote: data.statusBadge,
              lastCheckedAt: data.checkedAt || new Date().toISOString(),
              lastCheckedSummary: [
                data.summary,
                data.terminalInfo ? `航廈：${data.terminalInfo}` : "",
                data.checkInReminder ? `提醒：${data.checkInReminder}` : "",
              ]
                .filter(Boolean)
                .join("\n"),
              lastCheckedSources: data.sources ?? [],
            }
          : f
      );
      await onUpdateTrip({ ...trip, flights: nextFlights });
    } catch {
      setError("網路異常，請稍後再試或直接點選追蹤連結");
    } finally {
      setCheckingId(null);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="航班資訊與即時動態"
      subtitle={`${trip.title} · 共 ${trip.flights.length} 段航程`}
    >
      <div className="space-y-4">
        {error ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            {error}
          </div>
        ) : null}

        {trip.flights.length === 0 ? (
          <p className="text-sm text-[#5B677D]">
            此旅程尚未記錄航班，你可以向 AI 領隊提供班機號碼整理進手冊。
          </p>
        ) : (
          trip.flights.map((flt) => (
            <div
              key={flt.id}
              className="rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    flt.direction === "outbound"
                      ? "bg-[#D95D39]/15 text-[#B34222]"
                      : "bg-[#1B263B]/10 text-[#1B263B]"
                  }`}
                >
                  {flt.direction === "outbound" ? "去程" : "回程"} ·{" "}
                  {formatShortDate(flt.date)}
                </span>
                {flt.statusNote ? (
                  <span className="rounded-full bg-[#2A7B62]/15 px-2.5 py-0.5 text-xs font-bold text-[#2A7B62]">
                    {flt.statusNote}
                  </span>
                ) : null}
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-[#5B677D]">
                    {flt.airline}
                  </div>
                  <div className="text-lg font-bold text-[#1B263B]">
                    {flt.flightNumber}
                    {flt.bookingRef ? (
                      <span className="ml-2 text-xs font-medium text-[#5B677D]">
                        訂位代號 {flt.bookingRef}
                      </span>
                    ) : null}
                  </div>
                </div>
                <Plane className="h-6 w-6 text-[#D95D39]" aria-hidden="true" />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-[#FAF8F4] p-3 text-xs">
                <div>
                  <div className="font-bold text-[#1B263B]">
                    {flt.departureTime}
                  </div>
                  <div className="mt-0.5 font-medium text-[#1B263B]">
                    {flt.departureAirport}
                  </div>
                  {flt.departureTerminal ? (
                    <div className="text-[#5B677D]">{flt.departureTerminal}</div>
                  ) : null}
                </div>
                <div className="border-l border-[#E8E2D6] pl-3">
                  <div className="font-bold text-[#1B263B]">{flt.arrivalTime}</div>
                  <div className="mt-0.5 font-medium text-[#1B263B]">
                    {flt.arrivalAirport}
                  </div>
                  {flt.arrivalTerminal ? (
                    <div className="text-[#5B677D]">{flt.arrivalTerminal}</div>
                  ) : null}
                </div>
              </div>

              {flt.baggageNote ? (
                <p className="mt-2.5 text-xs leading-relaxed text-[#5B677D]">
                  🧳 {flt.baggageNote}
                </p>
              ) : null}

              {flt.lastCheckedSummary ? (
                <div className="mt-3 rounded-2xl bg-[#2A7B62]/8 p-3 text-xs leading-relaxed text-[#1B263B]">
                  <div className="font-bold text-[#2A7B62]">
                    AI 聯網查證摘要：
                  </div>
                  <p className="mt-1 whitespace-pre-wrap">
                    {flt.lastCheckedSummary}
                  </p>
                  {flt.lastCheckedSources && flt.lastCheckedSources.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {flt.lastCheckedSources.map((s, idx) => (
                        <a
                          key={idx}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium ring-1 ring-[#E8E2D6]"
                        >
                          <span className="max-w-[140px] truncate">{s.title}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={checkingId === flt.id}
                  onClick={() => checkFlightLive(flt)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B263B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#273652] disabled:opacity-60"
                >
                  {checkingId === flt.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  AI 聯網查動態
                </button>
                <a
                  href={buildFlightTrackerUrl(flt.flightNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1B263B]"
                >
                  Google 即時動態
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href={buildFlightAwareUrl(flt.flightNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1B263B]"
                >
                  FlightAware
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          ))
        )}
      </div>
    </ModalDialog>
  );
}
