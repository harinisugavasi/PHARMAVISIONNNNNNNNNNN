export const PROFILE_PIC_CACHE_KEY = "pv_cached_profile_pic";

function getDefaultStorage() {
  try {
    return typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function defaultBlobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to encode profile image."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Synchronously returns a cached data URL for the given uid + photoURL, or null.
 */
export function getCachedProfilePic(uid, photoURL, storage = getDefaultStorage()) {
  if (!uid || !photoURL || !storage) return null;
  try {
    const raw = storage.getItem(PROFILE_PIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.uid === uid &&
      parsed.photoURL === photoURL &&
      typeof parsed.dataUrl === "string" &&
      parsed.dataUrl.startsWith("data:image/")
    ) {
      return parsed.dataUrl;
    }
  } catch {
    // Ignore malformed cache entries
  }
  return null;
}

/**
 * Fetches and caches the user's profile picture in localStorage as a data URL.
 * Falls back to the original photoURL if network/CORS/storage prevents caching.
 */
export async function cacheProfilePic(
  uid,
  photoURL,
  {
    storage = getDefaultStorage(),
    fetchFn = typeof fetch !== "undefined" ? fetch : null,
    blobToDataUrl = defaultBlobToDataUrl
  } = {}
) {
  if (!uid || !photoURL) return photoURL || "";

  const cached = getCachedProfilePic(uid, photoURL, storage);
  if (cached) return cached;

  if (!fetchFn) return photoURL;

  try {
    const response = await fetchFn(photoURL, { mode: "cors" });
    if (!response.ok) return photoURL;
    const blob = await response.blob();
    const dataUrl = await blobToDataUrl(blob);
    if (!dataUrl.startsWith("data:image/")) return photoURL;

    if (storage) {
      try {
        storage.setItem(
          PROFILE_PIC_CACHE_KEY,
          JSON.stringify({ uid, photoURL, dataUrl })
        );
      } catch {
        // Ignore storage quota errors
      }
    }
    return dataUrl;
  } catch {
    return photoURL;
  }
}

/**
 * Clears the locally cached profile picture on logout.
 */
export function clearProfilePicCache(storage = getDefaultStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(PROFILE_PIC_CACHE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
