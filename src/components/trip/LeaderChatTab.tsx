"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Send,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  addGuideMessage,
  markGuideMessageApplied,
} from "@/lib/trip-repository";
import { applyTripPatchActions } from "@/lib/trip-utils";
import type {
  GuideMessage,
  GuideSource,
  PersonalChecklist,
  Trip,
  TripPatchAction,
  WeatherResponse,
} from "@/types/trip";

interface LeaderChatTabProps {
  trip: Trip;
  personalChecklist: PersonalChecklist;
  weather: WeatherResponse | null;
  activeDayNumber: number;
  messages: GuideMessage[];
  actorUid: string;
  actorName: string;
  getIdToken: () => Promise<string | null>;
  pendingPrompt: string | null;
  onClearPendingPrompt: () => void;
  onApplyUpdates: (
    nextTrip: Trip,
    nextPersonal: PersonalChecklist
  ) => Promise<void>;
}

const QUICK_CHIPS = [
  "今天天氣怎麼穿最剛好？",
  "如果下午突然下雨，今天有什麼室內備案？",
  "附近晚上還有什麼高評價宵夜或居酒屋？",
  "提醒我回程退稅與行動電源、液體攜帶規定",
];

export function LeaderChatTab({
  trip,
  personalChecklist,
  weather,
  activeDayNumber,
  messages,
  actorUid,
  actorName,
  getIdToken,
  pendingPrompt,
  onClearPendingPrompt,
  onApplyUpdates,
}: LeaderChatTabProps) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedLocalNotices, setAppliedLocalNotices] = useState<
    Record<string, string[]>
  >({});
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastConsumedPromptRef = useRef<string | null>(null);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setSending(true);
    setInput("");

    try {
      await addGuideMessage(trip.id, {
        role: "user",
        content: trimmed,
        authorUid: actorUid,
        authorName: actorName,
        createdAt: new Date().toISOString(),
      });

      const token = await getIdToken();
      const res = await fetch("/api/ai/leader", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          trip,
          weatherDays: weather?.days ?? [],
          activeDayNumber,
          message: trimmed,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        proposedActions?: TripPatchAction[];
        sources?: GuideSource[];
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(data.error || "隨身領隊暫時無法回應，請稍後再試");
        return;
      }

      await addGuideMessage(trip.id, {
        role: "assistant",
        content: data.reply,
        authorUid: actorUid,
        authorName: "TripPilot AI 領隊",
        sources: data.sources ?? [],
        proposedActions: data.proposedActions ?? [],
        proposedActionsApplied: false,
        createdAt: new Date().toISOString(),
      });
    } catch {
      setError("連線至 AI 領隊失敗，請檢查網路狀態");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt && pendingPrompt !== lastConsumedPromptRef.current) {
      lastConsumedPromptRef.current = pendingPrompt;
      onClearPendingPrompt();
      void sendQuestion(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const handleApplyProposal = async (msg: GuideMessage) => {
    if (!msg.proposedActions || msg.proposedActions.length === 0) return;
    const { updatedTrip, updatedPersonalChecklist, appliedSummaries } =
      applyTripPatchActions(trip, personalChecklist, msg.proposedActions);

    await onApplyUpdates(updatedTrip, updatedPersonalChecklist);
    await markGuideMessageApplied(trip.id, msg.id);
    setAppliedLocalNotices((prev) => ({
      ...prev,
      [msg.id]: appliedSummaries,
    }));
  };

  return (
    <div className="flex flex-col space-y-4">
      {/* Quick Prompt Chips */}
      <section className="rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-bold text-[#1B263B]">
          <Sparkles className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
          隨身 AI 領隊（已讀取目前行程與即時天氣）
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {QUICK_CHIPS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendQuestion(q)}
              className="rounded-full border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1B263B] hover:border-[#D95D39] hover:bg-[#F2EDE3] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Messages Feed */}
      <div className="space-y-3">
        {messages.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#D8D0C0] bg-white p-6 text-center text-xs leading-relaxed text-[#5B677D]">
            你可以問我：「今天帶長輩適合怎麼穿？」、「Day 2
            下雨怎麼改室內行程？」、「幫我查天神附近營業到半夜的拉麵」，
            若建議調整行程，我會直接給你一鍵套用卡片！
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            const hasActions =
              !isUser &&
              Array.isArray(msg.proposedActions) &&
              msg.proposedActions.length > 0;
            const appliedList = appliedLocalNotices[msg.id];

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-3xl px-4 py-3 text-sm leading-relaxed sm:max-w-[85%] ${
                    isUser
                      ? "bg-[#1B263B] text-white"
                      : "border border-[#E8E2D6] bg-white text-[#1B263B] shadow-xs"
                  }`}
                >
                  <div
                    className={`mb-1 text-[11px] font-bold ${
                      isUser ? "text-slate-300" : "text-[#D95D39]"
                    }`}
                  >
                    {isUser ? msg.authorName : "TripPilot AI 領隊"}
                  </div>
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Grounding Sources */}
                  {!isUser && msg.sources && msg.sources.length > 0 ? (
                    <div className="mt-3 border-t border-[#F2EDE3] pt-2">
                      <div className="text-[11px] font-bold text-[#5B677D]">
                        Google 搜尋查證來源：
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {msg.sources.map((src, idx) => (
                          <a
                            key={`${src.url}-${idx}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium text-[#1B263B] ring-1 ring-[#E8E2D6] hover:bg-[#F2EDE3]"
                          >
                            <span className="max-w-[160px] truncate">
                              {src.title}
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Interactive Proposal Patch Card */}
                  {hasActions ? (
                    <div className="mt-3 rounded-2xl border border-[#2A7B62]/30 bg-[#2A7B62]/8 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#2A7B62]">
                        <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                        領隊建議更新手冊（{msg.proposedActions!.length} 項）
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-[#1B263B]">
                        {msg.proposedActions!.map((act, i) => (
                          <li key={i}>• {act.label}</li>
                        ))}
                      </ul>

                      {msg.proposedActionsApplied ? (
                        <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#2A7B62] px-3 py-1.5 text-xs font-bold text-white">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          已套用至手冊
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleApplyProposal(msg)}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#2A7B62] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#226450]"
                        >
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                          一鍵套用以上修改
                        </button>
                      )}

                      {appliedList && appliedList.length > 0 ? (
                        <p className="mt-1.5 text-[11px] font-medium text-[#2A7B62]">
                          {appliedList.join("；")}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        )}

        {sending ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#E8E2D6] bg-white px-4 py-3 text-xs font-semibold text-[#5B677D]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D95D39]" aria-hidden="true" />
            AI 領隊正在查詢即時資訊並整理回覆...
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            {error}
          </div>
        ) : null}

        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(input);
        }}
        className="flex gap-2 rounded-3xl border border-[#E8E2D6] bg-white p-2 shadow-xs"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="問 AI 領隊：穿搭、雨備、美食或機場交通..."
          aria-label="向 AI 領隊提問"
          className="flex-1 bg-transparent px-3 py-2 text-sm text-[#1B263B] placeholder:text-[#8A94A6] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="送出提問"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#D95D39] text-white transition hover:bg-[#C24F2D] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
