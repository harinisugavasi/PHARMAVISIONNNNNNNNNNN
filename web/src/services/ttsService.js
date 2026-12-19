let currentAudio = null;
let stopRequested = false;

/**
 * Returns all browser voices, waiting async for them to load if needed.
 * Chrome loads voices asynchronously — must listen to onvoiceschanged.
 */
const getVoicesAsync = () => {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) {
      resolve([]);
      return;
    }
    const immediate = window.speechSynthesis.getVoices();
    if (immediate && immediate.length > 0) {
      resolve(immediate);
      return;
    }
    let settled = false;
    const handler = () => {
      if (!settled) {
        settled = true;
        resolve(window.speechSynthesis.getVoices() || []);
      }
    };
    window.speechSynthesis.onvoiceschanged = handler;
    setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(window.speechSynthesis.getVoices() || []);
      }
    }, 1500);
  });
};

/**
 * Strict voice matching: match on lang prefix or voice name.
 * e.g. "ta" -> matches "ta-IN", "ta_IN", or voice name with "tamil"
 */
const findVoiceForLang = (voices, langCode) => {
  if (!voices || voices.length === 0) return null;
  const code = langCode.toLowerCase().trim();

  if (code === "ta" || code === "tamil") {
    return voices.find((v) => {
      const l = (v.lang || "").toLowerCase();
      const n = (v.name || "").toLowerCase();
      return l.startsWith("ta") || n.includes("tamil") || n.includes("valluvar") || n.includes("pallavi");
    }) || null;
  }

  if (code === "te" || code === "telugu") {
    return voices.find((v) => {
      const l = (v.lang || "").toLowerCase();
      const n = (v.name || "").toLowerCase();
      return l.startsWith("te") || n.includes("telugu") || n.includes("mohan") || n.includes("shruti");
    }) || null;
  }

  if (code === "en" || code === "english") {
    return voices.find((v) => (v.lang || "").toLowerCase().startsWith("en")) || voices[0] || null;
  }

  return null;
};

/**
 * Play audio chunk via HTML5 Audio element through our Vite / backend proxy
 */
const playAudioChunk = (textChunk, langCode) => {
  return new Promise((resolve) => {
    if (stopRequested) {
      resolve();
      return;
    }

    const ttsUrl = `/api/tts?text=${encodeURIComponent(textChunk)}&lang=${encodeURIComponent(langCode)}`;
    const audio = new Audio(ttsUrl);

    currentAudio = audio;

    audio.onended = () => {
      currentAudio = null;
      resolve();
    };

    audio.onerror = (e) => {
      console.warn("[TTS] Proxy audio playback error:", e);
      currentAudio = null;
      resolve();
    };

    audio.play().catch((err) => {
      console.warn("[TTS] Audio play was prevented or failed:", err);
      currentAudio = null;
      resolve();
    });
  });
};

/**
 * Chunk text into sensible sentence or phrase chunks (max 180 chars) for smooth streaming
 */
const chunkText = (text, maxLen = 180) => {
  if (!text) return [];
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return [trimmed];

  const chunks = [];
  let start = 0;
  while (start < trimmed.length) {
    let end = start + maxLen;
    if (end < trimmed.length) {
      // Try to break at a sentence delimiter or space
      const punctIdx = Math.max(
        trimmed.lastIndexOf(".", end),
        trimmed.lastIndexOf(";", end),
        trimmed.lastIndexOf(",", end),
        trimmed.lastIndexOf(" ", end)
      );
      if (punctIdx > start) end = punctIdx + 1;
    }
    const chunk = trimmed.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    start = end;
  }
  return chunks;
};

/**
 * Main TTS function.
 * 1. Checks if a native OS voice exists for the requested language.
 * 2. If native voice exists (e.g. Windows 11 Tamil/Telugu pack installed or Mac/iOS), uses SpeechSynthesis.
 * 3. If NO native voice exists for ta/te, uses our high-fidelity TTS proxy endpoint without speaking numbers.
 * 4. For English, uses native SpeechSynthesis.
 *
 * @param {string} text - Text to speak
 * @param {string} langCode - "en" | "ta" | "te"
 */
export const speakText = async (text, langCode = "en") => {
  stopSpeaking();
  stopRequested = false;

  if (!text || !text.trim()) {
    console.warn("[TTS] Empty text provided, skipping.");
    return;
  }

  const normalizedLang = (langCode || "en").toLowerCase();

  // 1. Check for native browser / OS voice
  const voices = await getVoicesAsync();
  const nativeVoice = findVoiceForLang(voices, normalizedLang);

  if (nativeVoice && (normalizedLang === "en" || nativeVoice.lang.toLowerCase().startsWith(normalizedLang))) {
    console.info(`[TTS] Using native OS voice: ${nativeVoice.name} (${nativeVoice.lang})`);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = nativeVoice;
    utterance.lang = nativeVoice.lang;
    utterance.rate = 0.9;
    utterance.pitch = 1.0;

    await new Promise((resolve) => {
      utterance.onend = () => resolve();
      utterance.onerror = (e) => {
        console.warn("[TTS] SpeechSynthesis error:", e);
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
    return;
  }

  // 2. If English with no explicit voice, default browser SpeechSynthesis
  if (normalizedLang === "en") {
    console.info("[TTS] Using default English voice.");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    await new Promise((resolve) => {
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
    return;
  }

  // 3. For Tamil (ta) and Telugu (te) without native OS voice installed:
  // Use our dedicated backend TTS streaming proxy (Google Neural voice)
  // NEVER fallback to English SpeechSynthesis (which reads unicode numbers)
  console.info(`[TTS] No native ${normalizedLang} voice in OS. Using neural audio stream.`);
  const chunks = chunkText(text, 180);

  for (const chunk of chunks) {
    if (stopRequested) break;
    await playAudioChunk(chunk, normalizedLang);
  }
};

export const stopSpeaking = () => {
  stopRequested = true;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
};