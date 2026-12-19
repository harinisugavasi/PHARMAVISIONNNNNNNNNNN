import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  query,
  where,
  or,
  onSnapshot,
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { MedicineModel } from "@/models/MedicineModel";

export const getMedicineFormIcon = (form) => {
  switch ((form || "").toLowerCase()) {
    case "tablet":
      return "/assets/images/tablet.svg";
    case "capsule":
      return "/assets/images/capsule.svg";
    case "syrup":
      return "/assets/images/syrup.svg";
    case "injection":
      return "/assets/images/injection.svg";
    case "ointment":
      return "/assets/images/ointment.svg";
    case "drops":
      return "/assets/images/drops.svg";
    default:
      return "/assets/images/default-others.svg";
  }
};

export const parseFirebaseDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val.toDate === "function") return val.toDate();
  if (val.seconds) return new Date(val.seconds * 1000);
  const parsed = new Date(val);
  return isNaN(parsed.getTime()) ? null : parsed;
};

export const getExpiryStatus = (expiryDate) => {
  const date = parseFirebaseDate(expiryDate);
  if (!date) return { label: "No Expiry", variant: "secondary", code: "unknown" };

  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  if (date <= now) {
    return { label: "Expired", variant: "destructive", code: "expired", date };
  } else if (date <= thirtyDays) {
    const daysLeft = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
    return { label: `Expiring Soon (${daysLeft}d)`, variant: "warning", code: "expiring", date };
  }
  return { label: "Valid", variant: "success", code: "valid", date };
};

export const subscribeToMedicines = (userId, onData, onError) => {
  if (!userId) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, "medicines"),
    or(
      where("userId", "==", userId),
      where("user_id", "==", userId)
    )
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => {
        return new MedicineModel(docSnap.data(), docSnap.id);
      });
      // Sort in memory by createdAt descending
      list.sort((a, b) => {
        const timeA = a.createdAt ? a.createdAt.getTime() : 0;
        const timeB = b.createdAt ? b.createdAt.getTime() : 0;
        return timeB - timeA;
      });
      onData(list);
    },
    (err) => {
      console.error("Error subscribing to medicines:", err);
      if (onError) onError(err);
    }
  );
};

export const addMedicineToDb = async (userId, data) => {
  if (!userId) throw new Error("User must be logged in");

  const expiryTimestamp = data.expiryDate instanceof Date
    ? Timestamp.fromDate(data.expiryDate)
    : Timestamp.fromDate(new Date(data.expiryDate));

  const fromDateTimestamp = data.fromDate instanceof Date
    ? Timestamp.fromDate(data.fromDate)
    : Timestamp.fromDate(new Date(data.fromDate || new Date()));

  const toDateTimestamp = data.toDate
    ? (data.toDate instanceof Date ? Timestamp.fromDate(data.toDate) : Timestamp.fromDate(new Date(data.toDate)))
    : null;

  const payload = {
    userId,
    brandName: data.brandName?.trim() || "Unnamed Medicine",
    genericName: data.genericName?.trim() || "",
    strength: data.strength?.trim() || "",
    medicineForm: (data.medicineForm || "tablet").toLowerCase(),
    frequency: data.frequency || "Everyday",
    fromDate: fromDateTimestamp,
    toDate: toDateTimestamp,
    expiryDate: expiryTimestamp,
    isStandardReminder: data.isStandardReminder ?? true,
    dosages: {
      morning: Number(data.morningDosage ?? data.dosages?.morning ?? 0),
      afternoon: Number(data.afternoonDosage ?? data.dosages?.afternoon ?? 0),
      evening: Number(data.eveningDosage ?? data.dosages?.evening ?? 0),
      morningTime: data.morningTime || data.dosages?.morningTime || "08:00 AM",
      afternoonTime: data.afternoonTime || data.dosages?.afternoonTime || "01:00 PM",
      eveningTime: data.eveningTime || data.dosages?.eveningTime || "08:00 PM"
    },
    manufacturer: data.manufacturer?.trim() || "",
    batchNumber: data.batchNumber?.trim() || "",
    mrp: data.mrp ? Number(data.mrp) : null,
    packSize: data.packSize?.trim() || "",
    isPrescriptionRequired: Boolean(data.isPrescriptionRequired),
    generalUsage: data.generalUsage || "",
    createdAt: serverTimestamp()
  };

  const ref = await addDoc(collection(db, "medicines"), payload);
  return ref.id;
};

export const updateMedicineInDb = async (id, data) => {
  const docRef = doc(db, "medicines", id);
  const payload = { ...data };

  if (payload.expiryDate && payload.expiryDate instanceof Date) {
    payload.expiryDate = Timestamp.fromDate(payload.expiryDate);
  }
  if (payload.fromDate && payload.fromDate instanceof Date) {
    payload.fromDate = Timestamp.fromDate(payload.fromDate);
  }
  if (payload.toDate && payload.toDate instanceof Date) {
    payload.toDate = Timestamp.fromDate(payload.toDate);
  }

  await updateDoc(docRef, payload);
};

export const deleteMedicineFromDb = async (id) => {
  const docRef = doc(db, "medicines", id);
  await deleteDoc(docRef);
};

export const getMedicineById = async (id) => {
  const docRef = doc(db, "medicines", id);
  const snapshot = await getDoc(docRef);
  if (!snapshot.exists()) return null;
  return new MedicineModel(snapshot.data(), snapshot.id);
};
