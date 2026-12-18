"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  createFukuokaSamplePersonalChecklist,
  createFukuokaSampleTrip,
  FUKUOKA_SAMPLE_TRIP_ID,
} from "@/data/fukuoka-sample";
import {
  getFirebaseClient,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import { createId } from "@/lib/trip-utils";
import type { GuideMessage, PersonalChecklist, Trip } from "@/types/trip";

const DEMO_TRIPS_KEY = "trippilot_demo_trips_v1";
const DEMO_PERSONAL_KEY = "trippilot_demo_personal_v1";
const DEMO_MESSAGES_KEY = "trippilot_demo_messages_v1";
const DEMO_EVENT = "trippilot-demo-storage-change";

function emitDemoChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DEMO_EVENT));
  }
}

function readDemoTrips(): Trip[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DEMO_TRIPS_KEY);
    if (!raw) {
      const sample = createFukuokaSampleTrip();
      window.localStorage.setItem(DEMO_TRIPS_KEY, JSON.stringify([sample]));
      const personalMap: Record<string, PersonalChecklist> = {
        [sample.id]: createFukuokaSamplePersonalChecklist(),
      };
      window.localStorage.setItem(
        DEMO_PERSONAL_KEY,
        JSON.stringify(personalMap)
      );
      return [sample];
    }
    return JSON.parse(raw) as Trip[];
  } catch {
    return [createFukuokaSampleTrip()];
  }
}

function writeDemoTrips(trips: Trip[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_TRIPS_KEY, JSON.stringify(trips));
  emitDemoChange();
}

function readDemoPersonalMap(): Record<string, PersonalChecklist> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DEMO_PERSONAL_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PersonalChecklist>) : {};
  } catch {
    return {};
  }
}

function writeDemoPersonal(tripId: string, data: PersonalChecklist) {
  if (typeof window === "undefined") return;
  const map = readDemoPersonalMap();
  map[tripId] = data;
  window.localStorage.setItem(DEMO_PERSONAL_KEY, JSON.stringify(map));
  emitDemoChange();
}

function readDemoMessagesMap(): Record<string, GuideMessage[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DEMO_MESSAGES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GuideMessage[]>) : {};
  } catch {
    return {};
  }
}

function writeDemoMessages(tripId: string, messages: GuideMessage[]) {
  if (typeof window === "undefined") return;
  const map = readDemoMessagesMap();
  map[tripId] = messages;
  window.localStorage.setItem(DEMO_MESSAGES_KEY, JSON.stringify(map));
  emitDemoChange();
}

function stripTripForFirestore(trip: Trip): Record<string, unknown> {
  const { id: _id, ...rest } = trip;
  void _id;
  return JSON.parse(JSON.stringify(rest)) as Record<string, unknown>;
}

export function subscribeUserTrips(
  uid: string,
  onData: (trips: Trip[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured) {
    onData(readDemoTrips());
    const handler = () => onData(readDemoTrips());
    window.addEventListener(DEMO_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(DEMO_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }

  const { db } = getFirebaseClient();
  if (!db) return () => {};

  const q = query(
    collection(db, "trips"),
    where("memberIds", "array-contains", uid),
    orderBy("updatedAt", "desc")
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: Trip[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Trip, "id">),
        id: d.id,
      }));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeTrip(
  tripId: string,
  onData: (trip: Trip | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured) {
    const findIt = () =>
      readDemoTrips().find((t) => t.id === tripId) ?? null;
    onData(findIt());
    const handler = () => onData(findIt());
    window.addEventListener(DEMO_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(DEMO_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }

  const { db } = getFirebaseClient();
  if (!db) return () => {};

  return onSnapshot(
    doc(db, "trips", tripId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({ ...(snap.data() as Omit<Trip, "id">), id: snap.id });
    },
    (err) => onError?.(err)
  );
}

export function subscribePersonalChecklist(
  tripId: string,
  uid: string,
  onData: (checklist: PersonalChecklist) => void
): () => void {
  const fallbackEmpty = (): PersonalChecklist =>
    tripId === FUKUOKA_SAMPLE_TRIP_ID
      ? createFukuokaSamplePersonalChecklist()
      : { preTrip: [], returnTrip: [], updatedAt: new Date().toISOString() };

  if (!isFirebaseConfigured) {
    const getOne = () => readDemoPersonalMap()[tripId] ?? fallbackEmpty();
    onData(getOne());
    const handler = () => onData(getOne());
    window.addEventListener(DEMO_EVENT, handler);
    return () => window.removeEventListener(DEMO_EVENT, handler);
  }

  const { db } = getFirebaseClient();
  if (!db) return () => {};

  return onSnapshot(
    doc(db, "trips", tripId, "personalChecklists", uid),
    (snap) => {
      if (!snap.exists()) {
        onData({ preTrip: [], returnTrip: [], updatedAt: new Date().toISOString() });
        return;
      }
      const data = snap.data();
      onData({
        preTrip: Array.isArray(data.preTrip) ? data.preTrip : [],
        returnTrip: Array.isArray(data.returnTrip) ? data.returnTrip : [],
        updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString(),
      });
    }
  );
}

export function subscribeGuideMessages(
  tripId: string,
  onData: (messages: GuideMessage[]) => void
): () => void {
  if (!isFirebaseConfigured) {
    const getOne = () => readDemoMessagesMap()[tripId] ?? [];
    onData(getOne());
    const handler = () => onData(getOne());
    window.addEventListener(DEMO_EVENT, handler);
    return () => window.removeEventListener(DEMO_EVENT, handler);
  }

  const { db } = getFirebaseClient();
  if (!db) return () => {};

  const q = query(
    collection(db, "trips", tripId, "guideMessages"),
    orderBy("createdAt", "asc")
  );

  return onSnapshot(q, (snap) => {
    const msgs: GuideMessage[] = snap.docs.map((d) => ({
      ...(d.data() as Omit<GuideMessage, "id">),
      id: d.id,
    }));
    onData(msgs);
  });
}

export async function saveNewTrip(
  trip: Trip,
  personalChecklist: PersonalChecklist,
  idToken?: string | null
): Promise<string> {
  if (!isFirebaseConfigured) {
    const trips = readDemoTrips().filter((t) => t.id !== trip.id);
    writeDemoTrips([trip, ...trips]);
    writeDemoPersonal(trip.id, personalChecklist);
    return trip.id;
  }

  const { db } = getFirebaseClient();
  if (!db) throw new Error("Firestore 尚未初始化");

  await setDoc(doc(db, "trips", trip.id), stripTripForFirestore(trip));
  await setDoc(
    doc(db, "trips", trip.id, "personalChecklists", trip.ownerId),
    {
      uid: trip.ownerId,
      preTrip: personalChecklist.preTrip,
      returnTrip: personalChecklist.returnTrip,
      createdAt: trip.createdAt,
      updatedAt: trip.updatedAt,
    }
  );

  // Register invite code server-side via API so invite lookup stays hidden from clients
  if (idToken) {
    await fetch("/api/trips/register-invite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        tripId: trip.id,
        inviteCode: trip.inviteCode,
        tripTitle: trip.title,
        destination: trip.destination,
      }),
    }).catch(() => undefined);
  }

  return trip.id;
}

export async function updateTrip(trip: Trip): Promise<void> {
  const stamped: Trip = {
    ...trip,
    updatedAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured) {
    const trips = readDemoTrips();
    const idx = trips.findIndex((t) => t.id === stamped.id);
    if (idx !== -1) {
      trips[idx] = stamped;
    } else {
      trips.unshift(stamped);
    }
    writeDemoTrips(trips);
    return;
  }

  const { db } = getFirebaseClient();
  if (!db) throw new Error("Firestore 尚未初始化");

  await setDoc(doc(db, "trips", stamped.id), stripTripForFirestore(stamped));
}

export async function deleteTrip(tripId: string): Promise<void> {
  if (!isFirebaseConfigured) {
    writeDemoTrips(readDemoTrips().filter((t) => t.id !== tripId));
    return;
  }

  const { db } = getFirebaseClient();
  if (!db) throw new Error("Firestore 尚未初始化");
  await deleteDoc(doc(db, "trips", tripId));
}

export async function savePersonalChecklist(
  tripId: string,
  uid: string,
  checklist: PersonalChecklist
): Promise<void> {
  const updated: PersonalChecklist = {
    ...checklist,
    updatedAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured) {
    writeDemoPersonal(tripId, updated);
    return;
  }

  const { db } = getFirebaseClient();
  if (!db) throw new Error("Firestore 尚未初始化");

  await setDoc(
    doc(db, "trips", tripId, "personalChecklists", uid),
    {
      uid,
      preTrip: updated.preTrip,
      returnTrip: updated.returnTrip,
      updatedAt: updated.updatedAt,
    },
    { merge: true }
  );
}

export async function addGuideMessage(
  tripId: string,
  message: Omit<GuideMessage, "id">
): Promise<string> {
  if (!isFirebaseConfigured) {
    const id = createId("msg");
    const list = readDemoMessagesMap()[tripId] ?? [];
    writeDemoMessages(tripId, [...list, { ...message, id }]);
    return id;
  }

  const { db } = getFirebaseClient();
  if (!db) throw new Error("Firestore 尚未初始化");

  const payload = JSON.parse(JSON.stringify(message)) as Record<string, unknown>;
  const ref = await addDoc(
    collection(db, "trips", tripId, "guideMessages"),
    payload
  );
  return ref.id;
}

export async function markGuideMessageApplied(
  tripId: string,
  messageId: string
): Promise<void> {
  if (!isFirebaseConfigured) {
    const list = readDemoMessagesMap()[tripId] ?? [];
    writeDemoMessages(
      tripId,
      list.map((m) =>
        m.id === messageId ? { ...m, proposedActionsApplied: true } : m
      )
    );
    return;
  }

  const { db } = getFirebaseClient();
  if (!db) throw new Error("Firestore 尚未初始化");

  await updateDoc(doc(db, "trips", tripId, "guideMessages", messageId), {
    proposedActionsApplied: true,
    updatedAt: new Date().toISOString(),
  });
}

export async function seedFukuokaSampleTrip(
  ownerUid: string,
  ownerName: string,
  idToken?: string | null
): Promise<string> {
  const sample = createFukuokaSampleTrip(ownerUid, ownerName);
  const personal = createFukuokaSamplePersonalChecklist();
  if (isFirebaseConfigured) {
    sample.id = createId("fuk");
  }
  return saveNewTrip(sample, personal, idToken);
}
