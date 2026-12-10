import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { getFirebaseDb } from "./config";
import {
  estimateDocSizeBytes,
  FIRESTORE_SAFE_LIMIT_BYTES,
  withFirebaseRetry,
} from "./retry";
import { DesignData, DesignRecord, PlotUnit } from "../types";

const COLLECTION_NAME = "designs";

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function toIsoString(ts: unknown): string {
  if (ts instanceof Timestamp) return ts.toDate().toISOString();
  if (
    ts &&
    typeof ts === "object" &&
    "toDate" in ts &&
    typeof (ts as { toDate: () => Date }).toDate === "function"
  ) {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof ts === "string") return ts;
  return new Date().toISOString();
}

function mapDocToDesign(id: string, raw: Record<string, unknown>): DesignRecord {
  return {
    id,
    userId: String(raw.userId || ""),
    name: String(raw.name || "Untitled"),
    plotLength: Number(raw.plotLength) || 40,
    plotWidth: Number(raw.plotWidth) || 30,
    unit: (raw.unit as PlotUnit) || "feet",
    floors: Number(raw.floors) || 1,
    floorHeight: Number(raw.floorHeight) || 10,
    wallThickness: Number(raw.wallThickness) || 5,
    futureFoundation: Boolean(raw.futureFoundation),
    data: (raw.data as DesignData) || { floors: [] },
    shareEnabled: Boolean(raw.shareEnabled),
    shareSlug: (raw.shareSlug as string | null) ?? null,
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt),
  };
}

export async function listUserDesigns(
  userId: string,
  onRetry?: () => void
): Promise<DesignRecord[]> {
  const db = getFirebaseDb();
  const snap = await withFirebaseRetry(
    async () => {
      // Query ONLY by userId (single-field index) and sort client-side (no composite index needed)
      const q = query(
        collection(db, COLLECTION_NAME),
        where("userId", "==", userId)
      );
      return await getDocs(q);
    },
    { retries: 2, onRetry }
  );

  const items: DesignRecord[] = [];
  snap.forEach((docSnap) => {
    items.push(
      mapDocToDesign(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
  });

  items.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return items;
}

export async function getDesignById(
  id: string,
  onRetry?: () => void
): Promise<DesignRecord | null> {
  const db = getFirebaseDb();
  const snap = await withFirebaseRetry(
    async () => await getDoc(doc(db, COLLECTION_NAME, id)),
    { retries: 2, onRetry }
  );
  if (!snap.exists()) return null;
  return mapDocToDesign(snap.id, snap.data() as Record<string, unknown>);
}

export async function getSharedDesign(
  slugOrId: string,
  onRetry?: () => void
): Promise<DesignRecord | null> {
  const db = getFirebaseDb();
  // Direct document read by ID (zero composite index needed)
  const snap = await withFirebaseRetry(
    async () => await getDoc(doc(db, COLLECTION_NAME, slugOrId)),
    { retries: 2, onRetry }
  );
  if (snap.exists()) {
    const rec = mapDocToDesign(snap.id, snap.data() as Record<string, unknown>);
    if (rec.shareEnabled) return rec;
  }
  return null;
}

export interface CreateDesignInput {
  userId: string;
  name: string;
  plotLength: number;
  plotWidth: number;
  unit: PlotUnit;
  floors: number;
  floorHeight: number;
  wallThickness: number;
  futureFoundation: boolean;
  data: DesignData;
}

export async function createDesign(
  input: CreateDesignInput,
  onRetry?: () => void
): Promise<DesignRecord> {
  const db = getFirebaseDb();
  const cleanData = stripUndefinedDeep(input.data);
  const payload = {
    userId: input.userId,
    name: input.name.slice(0, 150),
    plotLength: input.plotLength,
    plotWidth: input.plotWidth,
    unit: input.unit,
    floors: Math.max(1, Math.min(15, Math.round(input.floors))),
    floorHeight: input.floorHeight,
    wallThickness: input.wallThickness,
    futureFoundation: input.futureFoundation,
    data: cleanData,
    shareEnabled: false,
    shareSlug: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const bytes = estimateDocSizeBytes(payload);
  if (bytes > FIRESTORE_SAFE_LIMIT_BYTES) {
    throw new Error("Design size is close to Firestore's 1 MB limit.");
  }

  const docRef = await withFirebaseRetry(
    async () => await addDoc(collection(db, COLLECTION_NAME), payload),
    { retries: 2, onRetry }
  );

  const nowIso = new Date().toISOString();
  return {
    id: docRef.id,
    userId: input.userId,
    name: payload.name,
    plotLength: payload.plotLength,
    plotWidth: payload.plotWidth,
    unit: payload.unit,
    floors: payload.floors,
    floorHeight: payload.floorHeight,
    wallThickness: payload.wallThickness,
    futureFoundation: payload.futureFoundation,
    data: cleanData,
    shareEnabled: false,
    shareSlug: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateDesign(
  id: string,
  patch: Partial<{
    name: string;
    floors: number;
    data: DesignData;
    shareEnabled: boolean;
    shareSlug: string | null;
  }>,
  onRetry?: () => void
): Promise<{ sizeBytes: number; nearLimit: boolean }> {
  const db = getFirebaseDb();
  const cleanPatch = stripUndefinedDeep(patch);
  const bytes = estimateDocSizeBytes(cleanPatch);

  if (bytes > 980_000) {
    throw new Error("Design exceeds Firestore 1 MB document limit.");
  }

  await withFirebaseRetry(
    async () => {
      await updateDoc(doc(db, COLLECTION_NAME, id), {
        ...cleanPatch,
        updatedAt: serverTimestamp(),
      });
    },
    { retries: 2, onRetry }
  );

  return {
    sizeBytes: bytes,
    nearLimit: bytes > FIRESTORE_SAFE_LIMIT_BYTES,
  };
}

export async function deleteDesign(
  id: string,
  onRetry?: () => void
): Promise<void> {
  const db = getFirebaseDb();
  await withFirebaseRetry(
    async () => await deleteDoc(doc(db, COLLECTION_NAME, id)),
    { retries: 2, onRetry }
  );
}
