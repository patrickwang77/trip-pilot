import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isAdminEmail,
  isValidEmailAddress,
  normalizeEmail,
  parseAdminEmails,
} from "@/lib/access-control";
import {
  getAdminFirestore,
  isFirebaseAdminConfigured,
  requireAdminCaller,
} from "@/lib/firebase/admin";

export interface AllowlistEntry {
  email: string;
  role: "admin" | "member";
  note?: string;
  addedBy?: string;
  addedAt?: string;
  updatedAt?: string;
}

const AddAllowlistSchema = z.object({
  email: z.string().min(3),
  note: z.string().max(80).optional(),
});

const DeleteAllowlistSchema = z.object({
  email: z.string().min(3),
});

let demoAllowlist: AllowlistEntry[] = [
  {
    email: "demo@trippilot.local",
    role: "admin",
    note: "本機示範管理員",
    addedBy: "system",
    addedAt: new Date().toISOString(),
  },
];

export async function GET(request: Request) {
  const auth = await requireAdminCaller(request);
  if (auth.response) return auth.response;

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ entries: demoAllowlist, isDemo: true });
  }

  try {
    const db = getAdminFirestore();
    const snap = await db.collection("allowedUsers").get();
    const entriesMap = new Map<string, AllowlistEntry>();

    for (const doc of snap.docs) {
      const data = doc.data();
      const email = normalizeEmail(data.email || doc.id);
      entriesMap.set(email, {
        email,
        role: isAdminEmail(email) ? "admin" : "member",
        note: typeof data.note === "string" ? data.note : undefined,
        addedBy: typeof data.addedBy === "string" ? data.addedBy : undefined,
        addedAt: typeof data.addedAt === "string" ? data.addedAt : undefined,
        updatedAt:
          typeof data.updatedAt === "string" ? data.updatedAt : undefined,
      });
    }

    for (const adminEmail of parseAdminEmails(process.env.ADMIN_EMAILS)) {
      if (!entriesMap.has(adminEmail)) {
        entriesMap.set(adminEmail, {
          email: adminEmail,
          role: "admin",
          note: "系統管理員",
          addedBy: "system",
        });
      }
    }

    const entries = Array.from(entriesMap.values()).sort((a, b) => {
      if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
      return (b.addedAt || "").localeCompare(a.addedAt || "");
    });

    return NextResponse.json({ entries, isDemo: false });
  } catch (error) {
    console.error("[GET /api/admin/allowlist] Error:", error);
    return NextResponse.json(
      { error: "無法讀取白名單清單" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminCaller(request);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const parsed = AddAllowlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "請輸入正確的欄位" }, { status: 400 });
    }

    const email = normalizeEmail(parsed.data.email);
    if (!isValidEmailAddress(email)) {
      return NextResponse.json(
        { error: "Email 格式不正確（例如：friend@gmail.com）" },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const entry: AllowlistEntry = {
      email,
      role: isAdminEmail(email) ? "admin" : "member",
      note: parsed.data.note?.trim() || undefined,
      addedBy: auth.caller.email,
      addedAt: nowIso,
      updatedAt: nowIso,
    };

    if (!isFirebaseAdminConfigured()) {
      demoAllowlist = [
        entry,
        ...demoAllowlist.filter((e) => e.email !== email),
      ];
      return NextResponse.json({ entry, isDemo: true });
    }

    const db = getAdminFirestore();
    await db
      .collection("allowedUsers")
      .doc(email)
      .set(JSON.parse(JSON.stringify(entry)), { merge: true });

    return NextResponse.json({ entry, isDemo: false });
  } catch (error) {
    console.error("[POST /api/admin/allowlist] Error:", error);
    return NextResponse.json(
      { error: "新增白名單失敗，請稍後再試" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminCaller(request);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const parsed = DeleteAllowlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "缺少 Email 參數" }, { status: 400 });
    }

    const email = normalizeEmail(parsed.data.email);
    if (isAdminEmail(email) || email === "demo@trippilot.local") {
      return NextResponse.json(
        { error: "不可移除系統管理員帳號" },
        { status: 400 }
      );
    }

    if (!isFirebaseAdminConfigured()) {
      demoAllowlist = demoAllowlist.filter((e) => e.email !== email);
      return NextResponse.json({ ok: true, isDemo: true });
    }

    const db = getAdminFirestore();
    await db.collection("allowedUsers").doc(email).delete();
    return NextResponse.json({ ok: true, isDemo: false });
  } catch (error) {
    console.error("[DELETE /api/admin/allowlist] Error:", error);
    return NextResponse.json(
      { error: "移除白名單失敗，請稍後再試" },
      { status: 500 }
    );
  }
}
