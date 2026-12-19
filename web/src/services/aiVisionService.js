import { auth } from "@/lib/firebase";

const WARMUP_COOLDOWN_MS = 60 * 1000;
let lastWarmupAt = 0;

/**
 * Best-effort GET ping to wake the Vercel serverless /api/extract function before scanning.
 */
export const warmUpExtractApi = ({ force = false } = {}) => {
  const now = Date.now();
  if (!force && now - lastWarmupAt < WARMUP_COOLDOWN_MS) {
    return;
  }
  lastWarmupAt = now;

  fetch("/api/extract", {
    method: "GET",
    cache: "no-store"
  }).catch(() => {
    // Ignore transient network errors during background warmup
  });
};

export const extractMedicineFromImage = async (imageBlob, filename = "medicine-label.jpg") => {
  console.log("[API Proxy] Uploading preprocessed image for extraction...");
  try {
    const user = auth.currentUser;
    if (!user) {
      const authErr = new Error("Please sign in to scan medicine labels.");
      authErr.status = 401;
      authErr.code = "unauthorized";
      authErr.retryable = false;
      throw authErr;
    }

    const sendWithToken = async (forceRefresh = false) => {
      const idToken = await user.getIdToken(forceRefresh);
      const formData = new FormData();
      formData.append("image", imageBlob, filename);

      return fetch("/api/extract", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`
        },
        body: formData
      });
    };

    let response = await sendWithToken(false);
    if (response.status === 401) {
      response = await sendWithToken(true);
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const friendlyMessage =
        errData.error ||
        "AI extraction service is currently busy or unavailable. Please retry or add medicine details manually.";
      const err = new Error(friendlyMessage);
      err.status = response.status;
      err.code = errData.code;
      err.retryable = Boolean(errData.retryable ?? (response.status === 503 || response.status === 429));
      throw err;
    }

    const parsed = await response.json();
    console.log("[API Proxy] Extraction succeeded");
    return normalizeExtractedData(parsed);
  } catch (err) {
    console.warn("[API Proxy] Extraction failed:", err.message);
    if (err.status) {
      throw err;
    }
    const wrapped = new Error(
      "Unable to reach the extraction service right now. Please retry or add medicine details manually."
    );
    wrapped.retryable = true;
    throw wrapped;
  }
};

const normalizeExtractedData = (raw) => {
  let expiryDate = "";
  if (raw.expiry_date) {
    let expStr = String(raw.expiry_date).trim();
    if (expStr.length === 7 && expStr.includes("-")) {
      expStr += "-01";
    }
    expiryDate = expStr;
  }

  let usage = raw.general_usage;
  if (typeof usage === "string") {
    usage = {
      en: usage,
      te: usage,
      ta: usage
    };
  } else if (!usage || typeof usage !== "object") {
    usage = {
      en: "This medicine is used as prescribed by your doctor for therapeutic treatment.",
      te: "ఈ మందు మీ వైద్యుడు సూచించిన విధంగా చికిత్సా అవసరాల కోసం ఉపయోగించబడుతుంది.",
      ta: "இந்த மருந்தை உங்கள் மருத்துவர் பரிந்துரைத்தபடி சிகிச்சை தேவைகளுக்காக பயன்படுத்தவும்."
    };
  }

  return {
    brandName: raw.brand_name || "",
    genericName: raw.generic_name || "",
    strength: raw.strength || "",
    medicineForm: (raw.medicine_form || "tablet").toLowerCase(),
    manufacturer: raw.manufacturer || "",
    batchNumber: raw.batch_number || "",
    expiryDate: expiryDate,
    mrp: raw.mrp ? String(raw.mrp) : "",
    packSize: raw.pack_size || "",
    isPrescriptionRequired: Boolean(raw.is_prescription_required),
    generalUsage: usage,
    raw: raw
  };
};
