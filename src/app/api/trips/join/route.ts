import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import {
  getAdminFirestore,
  isFirebaseAdminConfigured,
  requireAllowlistedCaller,
} from "@/lib/firebase/admin";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "目前為單機 Demo 模式（尚未連接 Firebase 專案），跨裝置旅伴邀請需先設定 Firebase Web SDK 環境變數。",
      },
      { status: 400 }
    );
  }

  const auth = await requireAllowlistedCaller(request);
  if (auth.response) return auth.response;
  const caller = auth.caller;

  try {
    const body = (await request.json()) as {
      inviteCode?: string;
      photoURL?: string;
    };
    const inviteCode = (body.inviteCode || "").trim().toUpperCase();
    if (!inviteCode || inviteCode.length < 4) {
      return NextResponse.json({ error: "請輸入有效的旅程邀請碼" }, { status: 400 });
    }

    const db = getAdminFirestore();
    const inviteDoc = await db.collection("tripInvites").doc(inviteCode).get();

    let tripId: string | null = null;
    if (inviteDoc.exists) {
      tripId = inviteDoc.data()?.tripId ?? null;
    } else {
      // Fallback lookup on trips by inviteCode
      const fallback = await db
        .collection("trips")
        .where("inviteCode", "==", inviteCode)
        .limit(1)
        .get();
      if (!fallback.empty) {
        tripId = fallback.docs[0].id;
      }
    }

    if (!tripId) {
      return NextResponse.json(
        { error: "找不到對應的旅程，請確認邀請碼是否正確" },
        { status: 404 }
      );
    }

    const tripRef = db.collection("trips").doc(tripId);
    const tripSnap = await tripRef.get();
    if (!tripSnap.exists) {
      return NextResponse.json({ error: "旅程已不存在" }, { status: 404 });
    }

    const tripData = tripSnap.data() || {};
    const memberIds: string[] = Array.isArray(tripData.memberIds)
      ? tripData.memberIds
      : [];

    if (!memberIds.includes(caller.uid)) {
      if (memberIds.length >= 20) {
        return NextResponse.json(
          { error: "這趟旅程的旅伴人數已達上限（20人）" },
          { status: 400 }
        );
      }

      await tripRef.update({
        memberIds: FieldValue.arrayUnion(caller.uid),
        [`members.${caller.uid}`]: {
          displayName: caller.name,
          ...(body.photoURL ? { photoURL: body.photoURL } : {}),
          role: "companion",
          joinedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({ tripId });
  } catch (error) {
    console.error("[/api/trips/join] Error:", error);
    return NextResponse.json(
      { error: "加入旅程失敗，請稍後再試" },
      { status: 500 }
    );
  }
}
