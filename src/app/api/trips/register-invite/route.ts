import { NextResponse } from "next/server";
import {
  getAdminFirestore,
  isFirebaseAdminConfigured,
  requireAllowlistedCaller,
} from "@/lib/firebase/admin";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: true, mode: "demo" });
  }

  const auth = await requireAllowlistedCaller(request);
  if (auth.response) return auth.response;
  const caller = auth.caller;

  try {
    const body = (await request.json()) as {
      tripId?: string;
      inviteCode?: string;
      tripTitle?: string;
      destination?: string;
    };

    const tripId = body.tripId?.trim();
    const inviteCode = body.inviteCode?.trim().toUpperCase();
    if (!tripId || !inviteCode) {
      return NextResponse.json({ error: "缺少旅程 ID 或邀請碼" }, { status: 400 });
    }

    const db = getAdminFirestore();
    const tripSnap = await db.collection("trips").doc(tripId).get();
    if (!tripSnap.exists) {
      return NextResponse.json({ error: "找不到旅程" }, { status: 404 });
    }
    const tripData = tripSnap.data();
    if (tripData?.ownerId !== caller.uid) {
      return NextResponse.json({ error: "僅建立者可註冊邀請碼" }, { status: 403 });
    }

    await db.collection("tripInvites").doc(inviteCode).set({
      tripId,
      tripTitle: body.tripTitle || tripData?.title || "",
      destination: body.destination || tripData?.destination || "",
      createdBy: caller.uid,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[/api/trips/register-invite] Error:", error);
    return NextResponse.json({ error: "邀請碼註冊失敗" }, { status: 500 });
  }
}
