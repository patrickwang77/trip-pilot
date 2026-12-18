import { NextResponse } from "next/server";
import { requireAllowlistedCaller } from "@/lib/firebase/admin";
import {
  isGeminiConfigured,
  runStructuredInteraction,
  type InteractionContentBlock,
} from "@/lib/gemini";
import {
  TRIP_INGEST_JSON_SCHEMA,
  TripIngestSchema,
} from "@/lib/schemas";
import {
  addDaysToDateString,
  createId,
  generateInviteCode,
  getLocalDateString,
} from "@/lib/trip-utils";
import { geocodeDestination } from "@/lib/weather";
import type { PersonalChecklist, Trip } from "@/types/trip";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export async function POST(request: Request) {
  const auth = await requireAllowlistedCaller(request);
  if (auth.response) return auth.response;
  const caller = auth.caller;

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "尚未設定 GEMINI_API_KEY。請在專案根目錄的 .env.local 填入 GEMINI_API_KEY 後重新啟動伺服器即可使用 AI 規劃與消化功能。",
      },
      { status: 503 }
    );
  }

  try {
    let mode = "destination";
    let destination = "";
    let startDate = getLocalDateString();
    let endDate = addDaysToDateString(startDate, 3);
    let preferences = "";
    let rawText = "";
    const contentBlocks: InteractionContentBlock[] = [];

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      mode = String(formData.get("mode") || "digest");
      destination = String(formData.get("destination") || "").trim();
      startDate = String(formData.get("startDate") || startDate).trim();
      endDate = String(formData.get("endDate") || endDate).trim();
      preferences = String(formData.get("preferences") || "").trim();
      rawText = String(formData.get("rawText") || "").trim();

      const files = formData.getAll("files");
      for (const entry of files) {
        if (!(entry instanceof File) || entry.size === 0) continue;
        if (entry.size > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: `檔案 ${entry.name} 超過 10MB 上限，請壓縮後再上傳` },
            { status: 400 }
          );
        }

        const buffer = Buffer.from(await entry.arrayBuffer());
        const base64 = buffer.toString("base64");
        const mime = entry.type || "application/octet-stream";

        if (mime === "application/pdf") {
          contentBlocks.push({
            type: "document",
            data: base64,
            mime_type: "application/pdf",
          });
        } else if (ALLOWED_IMAGE_MIME.has(mime)) {
          contentBlocks.push({
            type: "image",
            data: base64,
            mime_type: mime as "image/png" | "image/jpeg" | "image/webp" | "image/gif",
          });
        } else {
          return NextResponse.json(
            { error: `不支援的檔案格式：${entry.name}（僅支援 PDF 與 PNG/JPG/WEBP 截圖）` },
            { status: 400 }
          );
        }
      }
    } else {
      const body = (await request.json()) as {
        mode?: string;
        destination?: string;
        startDate?: string;
        endDate?: string;
        preferences?: string;
        rawText?: string;
      };
      mode = body.mode || "destination";
      destination = (body.destination || "").trim();
      startDate = (body.startDate || startDate).trim();
      endDate = (body.endDate || endDate).trim();
      preferences = (body.preferences || "").trim();
      rawText = (body.rawText || "").trim();
    }

    if (mode === "destination" && !destination) {
      return NextResponse.json(
        { error: "請填寫旅遊目的地（例如：日本福岡、韓國釜山）" },
        { status: 400 }
      );
    }

    if (mode === "digest" && !rawText && contentBlocks.length === 0) {
      return NextResponse.json(
        { error: "請貼上行程/機票/訂房文字，或上傳行程 PDF / 截圖" },
        { status: 400 }
      );
    }

    const promptText =
      mode === "destination"
        ? [
            `請擔任專業的隨身 AI 旅遊規劃師與領隊，為旅客從零規劃一趟完整、不繞路且實用的自由行手冊。`,
            `目的地：${destination}`,
            `出發日期：${startDate}，回程日期：${endDate}`,
            preferences ? `旅客偏好與備註：${preferences}` : "",
            `請透過搜尋確認當地熱門餐廳、必買伴手禮與交通接駁細節（避免推薦已歇業店家），並為戶外景點附上「rainAlternative（雨天備案）」，同時補齊團體/個人行前與回程清單、退稅與液體/行動電源安檢注意事項。`,
          ]
            .filter(Boolean)
            .join("\n")
        : [
            `請擔任專業的 AI 旅遊消化整理領隊，完整讀取以下使用者提供的行程文字、訂票資訊及附加 PDF/圖片截圖，將散亂資訊消化整理成結構化隨身手冊。`,
            destination ? `參考目的地：${destination}` : "",
            startDate && endDate ? `參考日期範圍（若附件另有明確日期以附件為主）：${startDate} ~ ${endDate}` : "",
            preferences ? `補充需求：${preferences}` : "",
            rawText ? `\n--- 使用者貼上的行程與資訊 ---\n${rawText}` : "",
            `\n整理原則：`,
            `1. 忠實保留使用者提供的航班號、時間、飯店與指定景點；缺漏的交通接駁細節或雨天備案請主動補全。`,
            `2. 整理至少 4-6 家當地美食名單與 4-5 項必買伴手禮（標註購買地點與攜帶/肉品海關提醒）。`,
            `3. 區分「sharedPreTripChecklist / sharedReturnChecklist（團體共用）」與「personalPreTripChecklist / personalReturnChecklist（個人證件/藥品/網路/行動電源）」。`,
            `4. 全部使用繁體中文（台灣用語）輸出 JSON。`,
          ]
            .filter(Boolean)
            .join("\n");

    const inputPayload =
      contentBlocks.length > 0
        ? [{ type: "text" as const, text: promptText }, ...contentBlocks]
        : promptText;

    const { data: rawResult } = await runStructuredInteraction({
      systemInstruction:
        "You are TripPilot AI, an expert Traditional Chinese travel planner and tour leader. Always output valid JSON matching the schema. Use Google Search to verify real places, transit connections, and food/souvenir recommendations.",
      input: inputPayload,
      schema: TRIP_INGEST_JSON_SCHEMA,
      useSearch: true,
      parse: (obj) => TripIngestSchema.parse(obj),
    });

    // Ensure coordinates exist via Open-Meteo Geocoding if missing or invalid
    let coords = rawResult.coordinates;
    if (
      !coords ||
      !Number.isFinite(coords.lat) ||
      !Number.isFinite(coords.lng) ||
      (coords.lat === 0 && coords.lng === 0)
    ) {
      const geo = await geocodeDestination(rawResult.destination || destination);
      coords = geo
        ? { lat: geo.lat, lng: geo.lng, timezone: geo.timezone }
        : { lat: 33.5902, lng: 130.4017, timezone: "Asia/Tokyo" };
    }

    const nowIso = new Date().toISOString();
    const tripId = createId("trip");

    const trip: Trip = {
      id: tripId,
      title: rawResult.title,
      destination: rawResult.destination,
      coordinates: coords,
      startDate: rawResult.startDate,
      endDate: rawResult.endDate,
      ownerId: caller.uid,
      memberIds: [caller.uid],
      members: {
        [caller.uid]: {
          displayName: caller.name,
          role: "owner",
          joinedAt: nowIso,
        },
      },
      inviteCode: generateInviteCode(),
      flights: rawResult.flights.map((f) => ({
        ...f,
        id: createId("flt"),
        date: f.date || (f.direction === "outbound" ? rawResult.startDate : rawResult.endDate),
      })),
      days: rawResult.days.map((day, idx) => ({
        dayNumber: day.dayNumber || idx + 1,
        date:
          day.date || addDaysToDateString(rawResult.startDate, (day.dayNumber || idx + 1) - 1),
        title: day.title,
        areaSummary: day.areaSummary,
        items: day.items.map((item) => ({
          ...item,
          id: createId("item"),
          completed: false,
        })),
      })),
      foodList: rawResult.foodList.map((f) => ({
        ...f,
        id: createId("food"),
        checked: false,
      })),
      souvenirList: rawResult.souvenirList.map((s) => ({
        ...s,
        id: createId("souv"),
        checked: false,
      })),
      sharedChecklists: {
        preTrip: rawResult.sharedPreTripChecklist.map((c) => ({
          ...c,
          id: createId("chk"),
          checked: false,
        })),
        returnTrip: rawResult.sharedReturnChecklist.map((c) => ({
          ...c,
          id: createId("chk"),
          checked: false,
        })),
      },
      returnNotices: rawResult.returnNotices,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const personalChecklist: PersonalChecklist = {
      preTrip: rawResult.personalPreTripChecklist.map((c) => ({
        ...c,
        id: createId("pchk"),
        checked: false,
      })),
      returnTrip: rawResult.personalReturnChecklist.map((c) => ({
        ...c,
        id: createId("pchk"),
        checked: false,
      })),
      updatedAt: nowIso,
    };

    return NextResponse.json({ trip, personalChecklist });
  } catch (error) {
    console.error("[/api/ai/ingest-trip] Error:", error);
    return NextResponse.json(
      { error: "AI 行程解析失敗，請確認內容格式或稍後再試" },
      { status: 500 }
    );
  }
}
