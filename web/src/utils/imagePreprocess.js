export const SUPPORTED_IMAGE_MIMES = ["image/jpeg", "image/png"];
export const MIN_CROP_DIMENSION_PX = 512;
export const MAX_LONGEST_EDGE_PX = 2048;
export const COMPRESSION_THRESHOLD_BYTES = 1024 * 1024; // 1 MB
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel 4.5 MB safety margin)
export const JPEG_QUALITY = 0.9;

export function normalizeImageMime(mimeType) {
  const lower = String(mimeType || "").toLowerCase().trim();
  if (lower === "image/jpg" || lower === "image/jpeg") return "image/jpeg";
  if (lower === "image/png") return "image/png";
  return null;
}

export function validateMinimumDimensions(width, height, label = "Image") {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error(`${label} has invalid pixel dimensions.`);
  }
  if (width < MIN_CROP_DIMENSION_PX || height < MIN_CROP_DIMENSION_PX) {
    throw new Error(
      `${label} is too small (${Math.round(width)}x${Math.round(height)} px). Minimum required size is ${MIN_CROP_DIMENSION_PX}x${MIN_CROP_DIMENSION_PX} px.`
    );
  }
}

export function computeExportDimensions(width, height) {
  const longest = Math.max(width, height);
  if (longest <= MAX_LONGEST_EDGE_PX) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = MAX_LONGEST_EDGE_PX / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

export function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode cropped image."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export function loadImageDimensionsFromUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Failed to read image dimensions."));
    img.src = dataUrl;
  });
}

/**
 * Rotates an image URL by 90-degree increments and returns a new Blob URL + dimensions.
 */
export async function rotateImageUrl(imageUrl, degrees, mimeType = "image/jpeg") {
  const normalizedMime = normalizeImageMime(mimeType) || "image/jpeg";
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Failed to load image for rotation."));
    el.src = imageUrl;
  });

  const normalizedDeg = ((degrees % 360) + 360) % 360;
  const swapAxes = normalizedDeg === 90 || normalizedDeg === 270;
  const width = swapAxes ? img.naturalHeight : img.naturalWidth;
  const height = swapAxes ? img.naturalWidth : img.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (normalizedMime === "image/jpeg") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
  }

  ctx.translate(width / 2, height / 2);
  ctx.rotate((normalizedDeg * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  const quality = normalizedMime === "image/jpeg" ? 0.96 : undefined;
  const blob = await canvasToBlob(canvas, normalizedMime, quality);
  return {
    url: URL.createObjectURL(blob),
    width,
    height,
    mimeType: normalizedMime
  };
}

/**
 * Exports a free-form crop from an <img> element using natural pixel coordinates:
 * - Enforces >= 512x512 px cropped dimensions
 * - Caps longest edge at 2048 px (never upscales)
 * - Sends < 1 MB directly; compresses >= 1 MB at 90% JPEG quality
 * - Composites transparent PNGs onto solid #FFFFFF before JPEG conversion
 * - Rejects outputs still exceeding 4 MB
 */
export async function exportCroppedImage({
  imageEl,
  crop,
  sourceMimeType,
  originalFile = null
}) {
  const normalizedMime = normalizeImageMime(sourceMimeType);
  if (!normalizedMime) {
    throw new Error("Unsupported image format. Only JPEG and PNG images are supported.");
  }

  if (!imageEl || !crop || !crop.width || !crop.height) {
    throw new Error("Please select a crop region around the medicine label.");
  }

  const scaleX = imageEl.naturalWidth / imageEl.width;
  const scaleY = imageEl.naturalHeight / imageEl.height;

  const cropX = Math.max(0, Math.round(crop.x * scaleX));
  const cropY = Math.max(0, Math.round(crop.y * scaleY));
  const cropW = Math.min(imageEl.naturalWidth - cropX, Math.round(crop.width * scaleX));
  const cropH = Math.min(imageEl.naturalHeight - cropY, Math.round(crop.height * scaleY));

  validateMinimumDimensions(cropW, cropH, "Cropped region");

  const target = computeExportDimensions(cropW, cropH);
  const isFullUnmodifiedFrame =
    originalFile &&
    cropX === 0 &&
    cropY === 0 &&
    cropW === imageEl.naturalWidth &&
    cropH === imageEl.naturalHeight &&
    target.width === cropW &&
    target.height === cropH &&
    originalFile.size < COMPRESSION_THRESHOLD_BYTES;

  if (isFullUnmodifiedFrame) {
    return {
      blob: originalFile,
      mimeType: normalizedMime,
      filename: normalizedMime === "image/png" ? "medicine-label.png" : "medicine-label.jpg",
      width: target.width,
      height: target.height
    };
  }

  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (normalizedMime === "image/jpeg") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, target.width, target.height);
  }

  ctx.drawImage(
    imageEl,
    cropX,
    cropY,
    cropW,
    cropH,
    0,
    0,
    target.width,
    target.height
  );

  let finalBlob;
  let finalMime = normalizedMime;

  if (normalizedMime === "image/png") {
    const pngBlob = await canvasToBlob(canvas, "image/png");
    if (pngBlob.size < COMPRESSION_THRESHOLD_BYTES) {
      finalBlob = pngBlob;
    } else {
      // Paint solid white (#FFFFFF) behind transparent PNG before 90% JPEG compression
      const whiteCanvas = document.createElement("canvas");
      whiteCanvas.width = target.width;
      whiteCanvas.height = target.height;
      const wCtx = whiteCanvas.getContext("2d");
      wCtx.fillStyle = "#FFFFFF";
      wCtx.fillRect(0, 0, target.width, target.height);
      wCtx.drawImage(canvas, 0, 0);

      finalBlob = await canvasToBlob(whiteCanvas, "image/jpeg", JPEG_QUALITY);
      finalMime = "image/jpeg";
    }
  } else {
    const highJpeg = await canvasToBlob(canvas, "image/jpeg", 0.96);
    if (highJpeg.size < COMPRESSION_THRESHOLD_BYTES) {
      finalBlob = highJpeg;
    } else {
      finalBlob = await canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY);
    }
  }

  if (finalBlob.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      "Processed image still exceeds 4 MB. Please crop tighter around the medicine label or take/upload a new photo."
    );
  }

  return {
    blob: finalBlob,
    mimeType: finalMime,
    filename: finalMime === "image/png" ? "medicine-label.png" : "medicine-label.jpg",
    width: target.width,
    height: target.height
  };
}
