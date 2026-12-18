import { NextResponse } from "next/server";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { isAdminEmail, normalizeEmail } from "@/lib/access-control";

let adminApp: App | null = null;

function parseEnvJsonProjectId(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export function isFirebaseAdminConfigured(): boolean {
  // Never fall back to Demo Mode when running on Cloud Run / Firebase App Hosting
  if (process.env.K_SERVICE?.trim()) return true;
  if (
    process.env.FIREBASE_WEBAPP_CONFIG?.trim() ||
    process.env.FIREBASE_CONFIG?.trim()
  ) {
    return true;
  }
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
      (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
        process.env.GCLOUD_PROJECT?.trim())
  );
}

export function getFirebaseAdminApp(): App {
  if (adminApp) return adminApp;
  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
    return adminApp;
  }

  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    process.env.GCLOUD_PROJECT?.trim() ||
    parseEnvJsonProjectId(process.env.FIREBASE_WEBAPP_CONFIG) ||
    parseEnvJsonProjectId(process.env.FIREBASE_CONFIG) ||
    undefined;

  if (serviceAccountRaw) {
    const parsed = JSON.parse(serviceAccountRaw);
    adminApp = initializeApp({
      credential: cert(parsed),
      ...(projectId ? { projectId } : {}),
    });
  } else {
    // Uses Application Default Credentials (ADC) on Firebase App Hosting / Cloud Run
    adminApp = initializeApp(projectId ? { projectId } : {});
  }

  return adminApp;
}

export function getAdminFirestore() {
  return getFirestore(getFirebaseAdminApp());
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  name: string;
  role: "admin" | "allowlisted" | "denied";
  isAdmin: boolean;
  isAllowlisted: boolean;
  isDemo: boolean;
}

export async function verifyRequestAuth(
  request: Request
): Promise<VerifiedCaller | null> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  // When Firebase is not configured, permit Demo Mode locally
  if (!isFirebaseAdminConfigured()) {
    return {
      uid: "demo-user",
      email: "demo@trippilot.local",
      name: "旅人示範帳號",
      role: "admin",
      isAdmin: true,
      isAllowlisted: true,
      isDemo: true,
    };
  }

  if (!token) {
    return null;
  }

  try {
    const decoded = await getAuth(getFirebaseAdminApp()).verifyIdToken(token);
    const email = normalizeEmail(decoded.email || "");
    const name = decoded.name || email || "旅伴";

    if (!email || decoded.email_verified !== true) {
      return {
        uid: decoded.uid,
        email,
        name,
        role: "denied",
        isAdmin: false,
        isAllowlisted: false,
        isDemo: false,
      };
    }

    const db = getAdminFirestore();

    if (isAdminEmail(email)) {
      // Ensure admin also has an allowedUsers doc so Firestore rules `exists(...)` passes
      const docRef = db.collection("allowedUsers").doc(email);
      const snap = await docRef.get();
      if (!snap.exists || snap.data()?.role !== "admin") {
        const nowIso = new Date().toISOString();
        await docRef.set(
          {
            email,
            role: "admin",
            note: "系統管理員",
            addedBy: "system",
            addedAt: snap.exists ? snap.data()?.addedAt || nowIso : nowIso,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }

      return {
        uid: decoded.uid,
        email,
        name,
        role: "admin",
        isAdmin: true,
        isAllowlisted: true,
        isDemo: false,
      };
    }

    const allowedSnap = await db.collection("allowedUsers").doc(email).get();
    if (allowedSnap.exists) {
      return {
        uid: decoded.uid,
        email,
        name,
        role: "allowlisted",
        isAdmin: false,
        isAllowlisted: true,
        isDemo: false,
      };
    }

    return {
      uid: decoded.uid,
      email,
      name,
      role: "denied",
      isAdmin: false,
      isAllowlisted: false,
      isDemo: false,
    };
  } catch {
    return null;
  }
}

export async function requireAllowlistedCaller(
  request: Request
): Promise<
  | { caller: VerifiedCaller; response?: never }
  | { caller?: never; response: NextResponse }
> {
  const caller = await verifyRequestAuth(request);
  if (!caller) {
    return {
      response: NextResponse.json(
        { error: "請先登入 Google 帳號" },
        { status: 401 }
      ),
    };
  }
  if (!caller.isAllowlisted) {
    return {
      response: NextResponse.json(
        {
          error:
            "此為私人旅程手冊，您的帳號尚未加入白名單。請聯繫管理員將您的 Email 加入允許清單。",
        },
        { status: 403 }
      ),
    };
  }
  return { caller };
}

export async function requireAdminCaller(
  request: Request
): Promise<
  | { caller: VerifiedCaller; response?: never }
  | { caller?: never; response: NextResponse }
> {
  const caller = await verifyRequestAuth(request);
  if (!caller) {
    return {
      response: NextResponse.json(
        { error: "請先登入管理員 Google 帳號" },
        { status: 401 }
      ),
    };
  }
  if (!caller.isAdmin) {
    return {
      response: NextResponse.json(
        { error: "僅系統管理員可存取此功能" },
        { status: 403 }
      ),
    };
  }
  return { caller };
}
