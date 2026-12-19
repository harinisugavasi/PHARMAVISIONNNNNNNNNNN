import test from "node:test";
import assert from "node:assert/strict";
import {
  PROFILE_PIC_CACHE_KEY,
  getCachedProfilePic,
  cacheProfilePic,
  clearProfilePicCache
} from "../src/services/profileCacheService.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

test("cacheProfilePic stores data URL in storage, serves cached hit, and clears on logout", async () => {
  const storage = createMemoryStorage();
  let fetchCalls = 0;

  const mockFetch = async () => {
    fetchCalls++;
    return {
      ok: true,
      async blob() {
        return { type: "image/png" };
      }
    };
  };

  const mockBlobToDataUrl = async () => "data:image/png;base64,AAAA";

  assert.equal(getCachedProfilePic("u1", "https://example.com/a.png", storage), null);

  const first = await cacheProfilePic("u1", "https://example.com/a.png", {
    storage,
    fetchFn: mockFetch,
    blobToDataUrl: mockBlobToDataUrl
  });
  assert.equal(first, "data:image/png;base64,AAAA");
  assert.equal(fetchCalls, 1);

  // Subsequent lookup hits storage without fetching again
  const cached = getCachedProfilePic("u1", "https://example.com/a.png", storage);
  assert.equal(cached, "data:image/png;base64,AAAA");

  const second = await cacheProfilePic("u1", "https://example.com/a.png", {
    storage,
    fetchFn: mockFetch,
    blobToDataUrl: mockBlobToDataUrl
  });
  assert.equal(second, "data:image/png;base64,AAAA");
  assert.equal(fetchCalls, 1);

  // Mismatched uid or photoURL misses cache
  assert.equal(getCachedProfilePic("u2", "https://example.com/a.png", storage), null);
  assert.equal(getCachedProfilePic("u1", "https://example.com/b.png", storage), null);

  // Logout clears storage entry
  clearProfilePicCache(storage);
  assert.equal(storage.getItem(PROFILE_PIC_CACHE_KEY), null);
  assert.equal(getCachedProfilePic("u1", "https://example.com/a.png", storage), null);
});
