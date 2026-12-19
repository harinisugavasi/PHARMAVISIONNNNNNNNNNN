import React, { useState, useRef, useEffect } from "react";
import ReactCrop, { centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
  Camera,
  Upload,
  Cpu,
  AlertCircle,
  RefreshCw,
  ScanLine,
  Crop,
  RotateCcw,
  RotateCw
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { extractMedicineFromImage, warmUpExtractApi } from "@/services/aiVisionService";
import {
  normalizeImageMime,
  validateMinimumDimensions,
  loadImageDimensionsFromUrl,
  exportCroppedImage,
  rotateImageUrl,
  MIN_CROP_DIMENSION_PX
} from "@/utils/imagePreprocess";

export default function ScanMedicineModal({ open, onOpenChange, onExtracted, onManualEntry }) {
  // Stage: "select" | "camera" | "crop" | "scanning"
  const [stage, setStage] = useState("select");
  const [sourceUrl, setSourceUrl] = useState(null);
  const [sourceMime, setSourceMime] = useState("image/jpeg");
  const [sourceFile, setSourceFile] = useState(null);

  const [crop, setCrop] = useState(undefined);
  const [cropDimensions, setCropDimensions] = useState(null);
  const [naturalDimensions, setNaturalDimensions] = useState(null);
  const [aspectPreset, setAspectPreset] = useState("free");
  const [isRotating, setIsRotating] = useState(false);
  const [processedPayload, setProcessedPayload] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [error, setError] = useState("");

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cropImgRef = useRef(null);
  const [cameraStream, setCameraStream] = useState(null);

  useEffect(() => {
    if (open) {
      warmUpExtractApi();
    } else {
      stopCamera();
      resetState();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (sourceUrl && sourceUrl.startsWith("blob:")) {
        URL.revokeObjectURL(sourceUrl);
      }
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [sourceUrl, previewUrl]);

  useEffect(() => {
    let timer;
    if (isScanning) {
      timer = setInterval(() => {
        setScanStep((prev) => (prev < 3 ? prev + 1 : prev));
      }, 900);
    }
    return () => clearInterval(timer);
  }, [isScanning]);

  const resetState = () => {
    setStage("select");
    setSourceUrl(null);
    setSourceMime("image/jpeg");
    setSourceFile(null);
    setCrop(undefined);
    setCropDimensions(null);
    setNaturalDimensions(null);
    setAspectPreset("free");
    setIsRotating(false);
    setProcessedPayload(null);
    setPreviewUrl(null);
    setIsScanning(false);
    setError("");
    setScanStep(0);
  };

  const startCamera = async () => {
    try {
      setError("");
      setStage("camera");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { min: 640, ideal: 1280 },
          height: { min: 512, ideal: 720 }
        }
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera access failed:", err);
      setError("Unable to access webcam. Please verify camera permissions or upload a JPEG/PNG image.");
      setStage("select");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
  };

  const enterCropStage = async (url, mime, file = null) => {
    try {
      const dims = await loadImageDimensionsFromUrl(url);
      validateMinimumDimensions(dims.width, dims.height, "Image");
      setSourceUrl(url);
      setSourceMime(mime);
      setSourceFile(file);
      setCrop(undefined);
      setCropDimensions(null);
      setNaturalDimensions(null);
      setAspectPreset("free");
      setError("");
      setStage("crop");
    } catch (err) {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      setError(err.message || "Selected image does not meet the minimum 512x512 px size.");
      setStage("select");
    }
  };

  const captureCameraFrame = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    stopCamera();
    await enterCropStage(dataUrl, "image/jpeg", null);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const normalizedMime = normalizeImageMime(file.type);
    if (!normalizedMime) {
      setError("Unsupported file format. Please upload a JPEG or PNG image.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    await enterCropStage(objectUrl, normalizedMime, file);
  };

  const getAspectValue = (preset, natDims = naturalDimensions) => {
    switch (preset) {
      case "original":
        return natDims?.width && natDims?.height ? natDims.width / natDims.height : undefined;
      case "1:1":
        return 1;
      case "4:3":
        return 4 / 3;
      case "16:9":
        return 16 / 9;
      case "free":
      default:
        return undefined;
    }
  };

  const computeNaturalCropDimensions = (nextCrop, img) => {
    if (!img || !nextCrop?.width || !nextCrop?.height) return null;
    const naturalW =
      nextCrop.unit === "%"
        ? Math.round((nextCrop.width / 100) * img.naturalWidth)
        : Math.round((nextCrop.width / img.width) * img.naturalWidth);
    const naturalH =
      nextCrop.unit === "%"
        ? Math.round((nextCrop.height / 100) * img.naturalHeight)
        : Math.round((nextCrop.height / img.height) * img.naturalHeight);
    return { width: naturalW, height: naturalH };
  };

  const handleCropImageLoad = (e) => {
    const img = e.currentTarget;
    const natDims = { width: img.naturalWidth, height: img.naturalHeight };
    setNaturalDimensions(natDims);

    if (crop?.width && crop?.height) {
      const dims = computeNaturalCropDimensions(crop, img);
      if (dims) setCropDimensions(dims);
      return;
    }

    const initialCrop = {
      unit: "%",
      x: 5,
      y: 5,
      width: 90,
      height: 90
    };
    setCrop(initialCrop);
    setCropDimensions({
      width: Math.round(img.naturalWidth * 0.9),
      height: Math.round(img.naturalHeight * 0.9)
    });
  };

  const updateCropMetrics = (pixelCrop, percentCrop) => {
    const nextCrop = percentCrop?.width && percentCrop?.height ? percentCrop : pixelCrop;
    setCrop(nextCrop);
    const dims = computeNaturalCropDimensions(nextCrop, cropImgRef.current);
    if (dims) {
      setCropDimensions(dims);
    }
  };

  const handleAspectChange = (preset) => {
    setAspectPreset(preset);
    const nextAspect = getAspectValue(preset);
    const img = cropImgRef.current;
    if (!img || !nextAspect) return;

    const nextCrop = centerCrop(
      makeAspectCrop({ unit: "%", width: 90 }, nextAspect, img.width, img.height),
      img.width,
      img.height
    );
    setCrop(nextCrop);
    const dims = computeNaturalCropDimensions(nextCrop, img);
    if (dims) setCropDimensions(dims);
  };

  const handleRotate = async (degrees) => {
    if (!sourceUrl || isRotating) return;
    try {
      setIsRotating(true);
      setError("");
      const rotated = await rotateImageUrl(sourceUrl, degrees, sourceMime);
      setSourceFile(null);
      setCrop(undefined);
      setCropDimensions(null);
      setAspectPreset("free");
      setSourceUrl(rotated.url);
    } catch (err) {
      console.error("Image rotation failed:", err);
      setError(err.message || "Failed to rotate image.");
    } finally {
      setIsRotating(false);
    }
  };

  const handleResetCrop = () => {
    setAspectPreset("free");
    const img = cropImgRef.current;
    const initialCrop = {
      unit: "%",
      x: 5,
      y: 5,
      width: 90,
      height: 90
    };
    setCrop(initialCrop);
    if (img) {
      setCropDimensions({
        width: Math.round(img.naturalWidth * 0.9),
        height: Math.round(img.naturalHeight * 0.9)
      });
    }
  };

  const handleConfirmCrop = async () => {
    try {
      setError("");
      const img = cropImgRef.current;
      if (!img || !crop?.width || !crop?.height) {
        setError("Please draw a crop box around the medicine label.");
        return;
      }

      const pixelCrop =
        crop.unit === "%"
          ? {
              x: (crop.x / 100) * img.width,
              y: (crop.y / 100) * img.height,
              width: (crop.width / 100) * img.width,
              height: (crop.height / 100) * img.height
            }
          : crop;

      const exported = await exportCroppedImage({
        imageEl: img,
        crop: pixelCrop,
        sourceMimeType: sourceMime,
        originalFile: sourceFile
      });

      const nextPreviewUrl = URL.createObjectURL(exported.blob);
      setPreviewUrl(nextPreviewUrl);
      setProcessedPayload(exported);
      setStage("scanning");
      await triggerScan(exported.blob, exported.filename);
    } catch (err) {
      console.error("Crop export failed:", err);
      setError(err.message || "Failed to process cropped image.");
    }
  };

  const triggerScan = async (imageBlob, filename) => {
    try {
      setIsScanning(true);
      setError("");
      setScanStep(0);

      const result = await extractMedicineFromImage(imageBlob, filename);
      if (onExtracted) {
        onExtracted(result);
      }
      onOpenChange(false);
    } catch (err) {
      console.error("Scan error:", err);
      setError(
        err.message || "Failed to extract medicine information. Please retry or enter details manually."
      );
    } finally {
      setIsScanning(false);
    }
  };

  const scanStepLabels = [
    "> Ingesting high-resolution tensor input...",
    "> Executing Vision Transformer (ViT) spatial feature extraction...",
    "> Running multimodal anomaly detection & semantic OCR parsing...",
    "> Synthesizing cross-lingual clinical summaries via neural inference..."
  ];

  const isCropBelowMin =
    cropDimensions &&
    (cropDimensions.width < MIN_CROP_DIMENSION_PX ||
      cropDimensions.height < MIN_CROP_DIMENSION_PX);

  const activeAspect = getAspectValue(aspectPreset);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={
          stage === "crop"
            ? "max-w-4xl w-[95vw] max-h-[94vh] overflow-y-auto p-6"
            : "max-w-2xl max-h-[92vh] overflow-y-auto p-6"
        }
      >
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Cpu className="h-4 w-4" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">
              Zero-Shot Vision Transformer (ViT) Pipeline
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            Powered by Deep Neural Networks &amp; Vision Transformers. Crop tightly around the medicine label (min 512&times;512 px) for fast, accurate OCR.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
            <div className="space-y-1">
              <p className="font-semibold text-red-900">Unable to Extract Medicine Details</p>
              <p className="text-red-700 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        <div className="space-y-4 py-2">
          {/* Action Tabs: Upload vs Camera */}
          {stage === "select" && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => document.getElementById("medicine-file-input").click()}
                className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 hover:border-blue-500 transition-all group cursor-pointer"
              >
                <div className="h-12 w-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <Upload className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-slate-900">Upload Package Image</span>
                <span className="text-xs text-slate-500 mt-1">JPEG or PNG (min 512&times;512 px)</span>
                <input
                  id="medicine-file-input"
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </button>

              <button
                type="button"
                onClick={startCamera}
                className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 hover:border-blue-500 transition-all group cursor-pointer"
              >
                <div className="h-12 w-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <Camera className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-slate-900">Use Live Camera</span>
                <span className="text-xs text-slate-500 mt-1">Captures JPEG &amp; opens crop</span>
              </button>
            </div>
          )}

          {/* Live Camera Viewport */}
          {stage === "camera" && (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center border border-slate-800 shadow-inner">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                <div className="absolute inset-8 border-2 border-blue-500/80 rounded-xl pointer-events-none flex flex-col justify-between p-3">
                  <div className="flex justify-between text-[11px] font-mono text-blue-400 font-semibold bg-black/40 px-2 py-0.5 rounded w-max backdrop-blur-xs">
                    Align medicine label inside frame
                  </div>
                  <div className="flex justify-end">
                    <ScanLine className="h-5 w-5 text-blue-400 animate-pulse" />
                  </div>
                </div>
              </div>

              <canvas ref={canvasRef} className="hidden" />

              <div className="flex items-center justify-between gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    stopCamera();
                    setStage("select");
                  }}
                  className="text-xs"
                >
                  Cancel Camera
                </Button>
                <Button
                  onClick={captureCameraFrame}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-6"
                >
                  <Crop className="h-4 w-4 mr-1.5" />
                  Capture &amp; Crop Label
                </Button>
              </div>
            </div>
          )}

          {/* Free-form Crop Stage */}
          {stage === "crop" && sourceUrl && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Drag handles to frame only the medicine label/strip (free-form)</span>
                {cropDimensions && (
                  <span
                    className={`font-mono font-medium ${
                      isCropBelowMin ? "text-red-600" : "text-slate-700"
                    }`}
                  >
                    {cropDimensions.width} &times; {cropDimensions.height} px
                  </span>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-900 p-4 flex items-center justify-center">
                <ReactCrop
                  crop={crop}
                  onChange={updateCropMetrics}
                  aspect={activeAspect}
                  keepSelection
                  ruleOfThirds
                  style={{ maxHeight: "58vh", maxWidth: "100%" }}
                >
                  <img
                    ref={cropImgRef}
                    src={sourceUrl}
                    alt="Crop medicine label"
                    onLoad={handleCropImageLoad}
                    style={{
                      maxHeight: "58vh",
                      maxWidth: "100%",
                      width: "auto",
                      height: "auto",
                      display: "block"
                    }}
                  />
                </ReactCrop>
              </div>

              {/* Mobile-parity Bottom Crop Controls: Aspect Ratio, Rotate, Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">Aspect:</span>
                  {[
                    { id: "free", label: "Free-form" },
                    { id: "original", label: "Original" },
                    { id: "1:1", label: "1:1" },
                    { id: "4:3", label: "4:3" },
                    { id: "16:9", label: "16:9" }
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAspectChange(preset.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        aspectPreset === preset.id
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleRotate(-90)}
                    disabled={isRotating}
                    className="h-7 px-2 text-[11px]"
                    title="Rotate Left 90°"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1" />
                    -90°
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleRotate(90)}
                    disabled={isRotating}
                    className="h-7 px-2 text-[11px]"
                    title="Rotate Right 90°"
                  >
                    <RotateCw className="h-3.5 w-3.5 mr-1" />
                    +90°
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetCrop}
                    className="h-7 px-2 text-[11px] text-slate-600 hover:text-slate-900"
                  >
                    Reset
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetState}
                  className="text-xs"
                >
                  Choose Another Image
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmCrop}
                  disabled={Boolean(isCropBelowMin)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-6"
                >
                  <Cpu className="h-4 w-4 mr-1.5" />
                  {isCropBelowMin
                    ? `Min ${MIN_CROP_DIMENSION_PX}x${MIN_CROP_DIMENSION_PX} px required`
                    : "Crop & Run ViT Inference"}
                </Button>
              </div>
            </div>
          )}

          {/* Image Preview & Scanning Overlay */}
          {stage === "scanning" && previewUrl && (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 max-h-64 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Scanned Package"
                  className="max-h-64 w-auto object-contain opacity-90"
                />

                {isScanning && (
                  <div className="absolute inset-0 bg-blue-950/40 backdrop-blur-[1px] flex flex-col items-center justify-center p-6 text-white text-center space-y-3">
                    <div className="h-10 w-10 rounded-full border-3 border-blue-400 border-t-transparent animate-spin mb-1" />
                    <p className="font-bold text-sm text-white font-mono tracking-wide">
                      {scanStepLabels[scanStep] || "> Running Deep Learning Inference..."}
                    </p>
                    <span className="text-xs text-blue-200 max-w-sm font-mono">
                      &gt; Executing spatial tensor OCR &amp; semantic anomaly verification
                    </span>
                  </div>
                )}
              </div>

              {!isScanning && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Prepared {processedPayload?.width}&times;{processedPayload?.height} px (
                    {((processedPayload?.blob?.size || 0) / 1024).toFixed(0)} KB)
                  </span>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setStage("crop");
                      }}
                      className="text-slate-700 hover:underline font-medium"
                    >
                      Adjust Crop
                    </button>
                    <button
                      type="button"
                      onClick={resetState}
                      className="text-blue-600 hover:underline font-medium flex items-center gap-1"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retake / Choose Another
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isScanning}
          >
            Cancel
          </Button>

          <div className="flex items-center gap-2">
            {error && !isScanning && onManualEntry && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onManualEntry();
                }}
                className="text-xs font-medium border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Add Manually
              </Button>
            )}

            {error && processedPayload && !isScanning && (
              <Button
                type="button"
                onClick={() => triggerScan(processedPayload.blob, processedPayload.filename)}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                Retry Inference
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
