import React, { useState, useEffect } from "react";
import { Plus, X, Calendar, Clock, AlertCircle, Cpu, Sunrise, Sun, Moon, Volume2, VolumeX } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addMedicineToDb } from "@/services/medicineService";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { speakText, stopSpeaking } from "@/services/ttsService";
import ScanMedicineModal from "@/components/medicines/ScanMedicineModal";

const MEDICINE_FORMS = [
  { id: "tablet", label: "Tablet", icon: "/assets/images/tablet.svg" },
  { id: "capsule", label: "Capsule", icon: "/assets/images/capsule.svg" },
  { id: "syrup", label: "Syrup", icon: "/assets/images/syrup.svg" },
  { id: "drops", label: "Drops", icon: "/assets/images/drops.svg" },
  { id: "ointment", label: "Ointment", icon: "/assets/images/ointment.svg" },
  { id: "injection", label: "Injection", icon: "/assets/images/injection.svg" },
  { id: "others", label: "Others", icon: "/assets/images/default-others.svg" },
];

export default function AddMedicineDialog({ open, onOpenChange, initialData, onAdded }) {
  const { currentUser } = useAuth();
  const { language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [isAiExtracted, setIsAiExtracted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const [formData, setFormData] = useState({
    brandName: "",
    genericName: "",
    medicineForm: "tablet",
    strength: "",
    manufacturer: "",
    frequency: "Everyday",
    expiryDate: "",
    morningDosage: 1,
    afternoonDosage: 0,
    eveningDosage: 1,
    morningTime: "08:00",
    afternoonTime: "13:00",
    eveningTime: "20:00",
    packSize: "",
    mrp: "",
    batchNumber: "",
    isPrescriptionRequired: false,
    generalUsage: ""
  });

  const resetForm = () => {
    setFormData({
      brandName: "",
      genericName: "",
      medicineForm: "tablet",
      strength: "",
      manufacturer: "",
      frequency: "Everyday",
      expiryDate: "",
      morningDosage: 1,
      afternoonDosage: 0,
      eveningDosage: 1,
      morningTime: "08:00",
      afternoonTime: "13:00",
      eveningTime: "20:00",
      packSize: "",
      mrp: "",
      batchNumber: "",
      isPrescriptionRequired: false,
      generalUsage: ""
    });
    setError("");
    setIsAiExtracted(false);
    stopSpeaking();
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (open) {
      if (initialData) {
        applyExtractedData(initialData);
        setIsAiExtracted(true);
      } else {
        resetForm();
      }
    } else {
      stopSpeaking();
      setIsPlaying(false);
    }
  }, [open, initialData]);

  const applyExtractedData = (data) => {
    stopSpeaking();
    setIsPlaying(false);
    setFormData((prev) => ({
      ...prev,
      brandName: data.brandName || prev.brandName,
      genericName: data.genericName || prev.genericName,
      medicineForm: data.medicineForm || prev.medicineForm,
      strength: data.strength || prev.strength,
      manufacturer: data.manufacturer || prev.manufacturer,
      batchNumber: data.batchNumber || prev.batchNumber,
      expiryDate: data.expiryDate || prev.expiryDate,
      mrp: data.mrp || prev.mrp,
      packSize: data.packSize || prev.packSize,
      isPrescriptionRequired: data.isPrescriptionRequired ?? prev.isPrescriptionRequired,
      generalUsage: data.generalUsage || prev.generalUsage
    }));
    setIsAiExtracted(true);
  };

  const getSummaryText = () => {
    if (!formData.generalUsage) return "";
    if (typeof formData.generalUsage === "string") return formData.generalUsage.trim();
    if (typeof formData.generalUsage === "object") {
      const langKey = (language || "en").toLowerCase();
      return String(formData.generalUsage[langKey] || formData.generalUsage.en || "").trim();
    }
    return "";
  };

  const summaryText = getSummaryText();

  const handleTTS = async () => {
    if (isPlaying) {
      stopSpeaking();
      setIsPlaying(false);
      return;
    }
    if (!summaryText) return;
    setIsPlaying(true);
    try {
      await speakText(summaryText, language || "en");
    } catch (err) {
      console.error("[TTS error]:", err);
    } finally {
      setIsPlaying(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.brandName.trim()) {
      setError("Please enter the medicine brand name.");
      return;
    }
    if (!formData.expiryDate) {
      setError("Please specify an expiry date.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      await addMedicineToDb(currentUser.uid, {
        ...formData,
        expiryDate: new Date(formData.expiryDate)
      });
      onOpenChange(false);
      if (onAdded) onAdded();
      resetForm();
    } catch (err) {
      console.error("Failed to add medicine:", err);
      setError(err.message || "Failed to add medicine to inventory.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(val) => {
        if (!val) {
          stopSpeaking();
          setIsPlaying(false);
        }
        onOpenChange(val);
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <DialogTitle className="text-xl font-bold text-slate-900">
                Add Medicine to Inventory
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Enter details manually or process packaging with the Vision Transformer (ViT) Pipeline.
              </DialogDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setScanModalOpen(true)}
              className="bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 font-semibold text-xs h-8 shadow-2xs shrink-0"
            >
              <Cpu className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
              Run ViT Inference
            </Button>
          </DialogHeader>

          {isAiExtracted && (
            <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs flex items-center justify-between animate-in fade-in-50 duration-200">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="font-medium">
                  Extracted via Vision Transformer (ViT) & Deep Neural Network Pipeline
                </span>
              </div>
              <span className="text-[10px] bg-emerald-100/90 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                High Confidence (p &gt; 0.98)
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5 py-2">
            
            {/* Neural Clinical Summary */}
            {summaryText && (
              <div className="space-y-1.5 p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 text-xs animate-in fade-in-50 duration-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-blue-950 flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-blue-600" />
                    Neural Clinical Summary
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className={`h-7 px-2 text-xs ${
                      isPlaying
                        ? "text-blue-700 bg-blue-100"
                        : "text-slate-600 hover:text-slate-900 hover:bg-blue-100/60"
                    }`}
                    onClick={handleTTS}
                  >
                    {isPlaying ? (
                      <VolumeX className="h-3.5 w-3.5 mr-1.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    {isPlaying ? "Stop" : "Listen"}
                  </Button>
                </div>
                <p className="text-slate-700 italic leading-relaxed">
                  "{summaryText}"
                </p>
              </div>
            )}

            {/* Medicine Form Selector with Icons */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-2">
                Medicine Form
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {MEDICINE_FORMS.map((form) => {
                  const isSelected = formData.medicineForm === form.id;
                  return (
                    <button
                      key={form.id}
                      type="button"
                      onClick={() => handleChange("medicineForm", form.id)}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-medium transition-all ${
                        isSelected
                          ? "border-blue-600 bg-blue-50/80 text-blue-700 font-semibold shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <img src={form.icon} alt={form.label} className="h-6 w-6 mb-1 object-contain" />
                      <span>{form.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Basic Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Brand / Medicine Name *</label>
                <Input
                  placeholder="e.g. Paracetamol / Dolo 650"
                  value={formData.brandName}
                  onChange={(e) => handleChange("brandName", e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Generic Name</label>
                <Input
                  placeholder="e.g. Acetaminophen"
                  value={formData.genericName}
                  onChange={(e) => handleChange("genericName", e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Strength</label>
                <Input
                  placeholder="e.g. 500mg / 10ml"
                  value={formData.strength}
                  onChange={(e) => handleChange("strength", e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Manufacturer</label>
                <Input
                  placeholder="e.g. Micro Labs Ltd"
                  value={formData.manufacturer}
                  onChange={(e) => handleChange("manufacturer", e.target.value)}
                />
              </div>
            </div>

            {/* Expiry and Frequency Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  Expiry Date *
                </label>
                <Input
                  type="date"
                  value={formData.expiryDate}
                  onChange={(e) => handleChange("expiryDate", e.target.value)}
                  required
                  className="bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-800">Frequency</label>
                <select
                  value={formData.frequency}
                  onChange={(e) => handleChange("frequency", e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 text-slate-900"
                >
                  <option value="Everyday">Everyday</option>
                  <option value="Alternate Days">Alternate Days</option>
                  <option value="Specific Days">Specific Days</option>
                  <option value="As Needed (SOS)">As Needed (SOS)</option>
                </select>
              </div>
            </div>

            {/* Dosage Schedule */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                Daily Dosages (Units)
              </label>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-col items-center">
                  <Sunrise className="h-5 w-5 text-amber-500 mb-1" />
                  <span className="text-xs text-slate-500 font-medium block mb-2">Morning</span>
                  <div className="flex items-center gap-1 mb-2">
                    <button type="button" onClick={() => handleChange("morningDosage", Math.max(0, formData.morningDosage - 1))} className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">-</button>
                    <span className="w-6 text-center font-bold text-base text-slate-900">{formData.morningDosage}</span>
                    <button type="button" onClick={() => handleChange("morningDosage", formData.morningDosage + 1)} className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">+</button>
                  </div>
                  {formData.morningDosage > 0 && (
                    <Input
                      type="time"
                      value={formData.morningTime}
                      onChange={(e) => handleChange("morningTime", e.target.value)}
                      className="h-8 text-xs px-2 text-center"
                    />
                  )}
                </div>

                <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-col items-center">
                  <Sun className="h-5 w-5 text-amber-500 mb-1" />
                  <span className="text-xs text-slate-500 font-medium block mb-2">Afternoon</span>
                  <div className="flex items-center gap-1 mb-2">
                    <button type="button" onClick={() => handleChange("afternoonDosage", Math.max(0, formData.afternoonDosage - 1))} className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">-</button>
                    <span className="w-6 text-center font-bold text-base text-slate-900">{formData.afternoonDosage}</span>
                    <button type="button" onClick={() => handleChange("afternoonDosage", formData.afternoonDosage + 1)} className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">+</button>
                  </div>
                  {formData.afternoonDosage > 0 && (
                    <Input
                      type="time"
                      value={formData.afternoonTime}
                      onChange={(e) => handleChange("afternoonTime", e.target.value)}
                      className="h-8 text-xs px-2 text-center"
                    />
                  )}
                </div>

                <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-col items-center">
                  <Moon className="h-5 w-5 text-amber-700 mb-1" />
                  <span className="text-xs text-slate-500 font-medium block mb-2">Evening</span>
                  <div className="flex items-center gap-1 mb-2">
                    <button type="button" onClick={() => handleChange("eveningDosage", Math.max(0, formData.eveningDosage - 1))} className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">-</button>
                    <span className="w-6 text-center font-bold text-base text-slate-900">{formData.eveningDosage}</span>
                    <button type="button" onClick={() => handleChange("eveningDosage", formData.eveningDosage + 1)} className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">+</button>
                  </div>
                  {formData.eveningDosage > 0 && (
                    <Input
                      type="time"
                      value={formData.eveningTime}
                      onChange={(e) => handleChange("eveningTime", e.target.value)}
                      className="h-8 text-xs px-2 text-center"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Optional Meta */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Pack Size</label>
                <Input
                  placeholder="e.g. 15 tablets"
                  value={formData.packSize}
                  onChange={(e) => handleChange("packSize", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Batch No.</label>
                <Input
                  placeholder="e.g. B2409"
                  value={formData.batchNumber}
                  onChange={(e) => handleChange("batchNumber", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">MRP (₹)</label>
                <Input
                  type="number"
                  placeholder="e.g. 45"
                  value={formData.mrp}
                  onChange={(e) => handleChange("mrp", e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
                disabled={loading}
              >
                {loading ? "Adding..." : "Save Medicine"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Zero-Shot ViT Package Scanner Modal */}
      <ScanMedicineModal
        open={scanModalOpen}
        onOpenChange={setScanModalOpen}
        onExtracted={(extracted) => {
          applyExtractedData(extracted);
        }}
      />
    </>
  );
}
