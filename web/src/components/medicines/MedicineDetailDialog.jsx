import React, { useState, useEffect } from "react";
import { 
  Pill, 
  Calendar, 
  Clock, 
  Trash2, 
  Building2, 
  ShieldCheck, 
  AlertTriangle, 
  FileText, 
  Layers, 
  Tag,
  Volume2,
  VolumeX,
  Sunrise,
  Sun,
  Moon,
  Bell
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
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  getMedicineFormIcon, 
  getExpiryStatus, 
  parseFirebaseDate, 
  deleteMedicineFromDb 
} from "@/services/medicineService";
import { useLanguage } from "@/context/LanguageContext";
import { speakText, stopSpeaking } from "@/services/ttsService";
import { scheduleOneTimeReminder } from "@/services/notificationService";

export default function MedicineDetailDialog({ medicine, open, onOpenChange, onDeleted }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { language } = useLanguage();
  const [activeTab, setActiveTab] = useState(language || "en");
  const [isPlaying, setIsPlaying] = useState(false);
  const [reminderTime, setReminderTime] = useState("");

  const handleSetReminder = () => {
    if (!reminderTime) return;
    const success = scheduleOneTimeReminder(medicine, reminderTime);
    if (success) {
      alert("Reminder set successfully for " + new Date(reminderTime).toLocaleString());
      setReminderTime("");
    }
  };

  useEffect(() => {
    if (open) {
      setActiveTab(language || "en");
    } else {
      stopSpeaking();
      setIsPlaying(false);
    }
  }, [open, language]);

  useEffect(() => {
    // Sync tab when system language changes
    if (language) setActiveTab(language);
  }, [language]);

  if (!medicine) return null;

  const expiry = getExpiryStatus(medicine.expiryDate);
  const expiryDateFormatted = expiry.date
    ? expiry.date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    : "N/A";

  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      await deleteMedicineFromDb(medicine.id);
      setIsDeleting(false);
      setConfirmDelete(false);
      onOpenChange(false);
      if (onDeleted) onDeleted(medicine.id);
    } catch (err) {
      console.error("Failed to delete medicine:", err);
      setIsDeleting(false);
    }
  };

  const formIcon = getMedicineFormIcon(medicine.medicineForm);
  const dosages = medicine.dosages || {};

  const handleTTS = async () => {
    if (isPlaying) {
      stopSpeaking();
      setIsPlaying(false);
      return;
    }

    // Use safe localized lookup (handles key variants from mobile/web)
    const textToSpeak = medicine.getLocalizedUsage
      ? medicine.getLocalizedUsage(activeTab)
      : (typeof medicine.generalUsage === "object"
          ? (medicine.generalUsage[activeTab] || medicine.generalUsage.en)
          : medicine.generalUsage);
    
    if (textToSpeak && textToSpeak !== "Not available" && !textToSpeak.startsWith("Not available")) {
      setIsPlaying(true);
      try {
        await speakText(textToSpeak, activeTab);
      } catch (err) {
        console.error("[TTS error]:", err);
      } finally {
        setIsPlaying(false);
      }
    }
  };

  const getUsageText = (lang) => {
    if (!medicine.generalUsage) return "Not available";
    if (medicine.getLocalizedUsage) {
      const t = medicine.getLocalizedUsage(lang);
      return (t && t !== "N/A") ? t : "Not available in this language";
    }
    if (typeof medicine.generalUsage === "string") return medicine.generalUsage;
    return medicine.generalUsage[lang] || medicine.generalUsage.en || "Not available";
  };

  return (
    <Dialog open={open} onOpenChange={(val) => {
      if (!val) {
        stopSpeaking();
        setIsPlaying(false);
      }
      onOpenChange(val);
    }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3.5">
            <div className="h-12 w-12 rounded-xl bg-slate-100 p-2 border border-slate-200 shrink-0 flex items-center justify-center">
              <img src={formIcon} alt={medicine.medicineForm || "medicine"} className="h-8 w-8 object-contain" />
            </div>
            <div className="space-y-1 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <DialogTitle className="text-xl font-bold text-slate-900">
                    {medicine.brandName || "Unnamed Medicine"}
                  </DialogTitle>
                  {medicine.isPrescriptionRequired && (
                    <Badge variant="destructive" className="mt-1 text-[10px] bg-red-100 text-red-700 border-red-200 hover:bg-red-100">
                      Rx Schedule H
                    </Badge>
                  )}
                </div>
                <Badge variant={expiry.variant}>{expiry.label}</Badge>
              </div>
              <p className="text-sm text-slate-500 font-medium">
                {medicine.genericName ? `${medicine.genericName}   ` : ""}
                <span className="capitalize">{medicine.medicineForm || "Tablet"}</span>
                {medicine.strength ? ` (${medicine.strength})` : ""}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-2">
          
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold flex items-center gap-1.5 mb-1">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                Expiry Date
              </span>
              <p className="text-sm font-bold text-slate-900">{expiryDateFormatted}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold flex items-center gap-1.5 mb-1">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                Frequency
              </span>
              <p className="text-sm font-bold text-slate-900">{medicine.frequency || "Everyday"}</p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Prescribed Dosage Timings
            </h4>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 bg-white text-center flex flex-col items-center">
                <Sunrise className="h-5 w-5 text-amber-500 mb-1" />
                <p className="text-xs text-slate-500 font-medium">Morning</p>
                <p className="text-xl font-bold text-slate-900 my-0.5">{dosages.morning || 0}</p>
                <span className="text-[11px] text-slate-400 font-medium">{medicine.formattedMorningTime || "08:00 AM"}</span>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 bg-white text-center flex flex-col items-center">
                <Sun className="h-5 w-5 text-amber-500 mb-1" />
                <p className="text-xs text-slate-500 font-medium">Afternoon</p>
                <p className="text-xl font-bold text-slate-900 my-0.5">{dosages.afternoon || 0}</p>
                <span className="text-[11px] text-slate-400 font-medium">{medicine.formattedAfternoonTime || "01:00 PM"}</span>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 bg-white text-center flex flex-col items-center">
                <Moon className="h-5 w-5 text-amber-700 mb-1" />
                <p className="text-xs text-slate-500 font-medium">Evening</p>
                <p className="text-xl font-bold text-slate-900 my-0.5">{dosages.evening || 0}</p>
                <span className="text-[11px] text-slate-400 font-medium">{medicine.formattedEveningTime || "08:00 PM"}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 p-4 bg-white text-xs">
            <h4 className="font-bold text-slate-900 mb-2">Manufacturing & Packaging</h4>
            <div className="grid grid-cols-2 gap-y-2.5 text-slate-700">
              <div>
                <span className="text-slate-400 block">Manufacturer:</span>
                <span className="font-semibold text-slate-900">{medicine.manufacturer || "Not specified"}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Batch Number:</span>
                <span className="font-semibold text-slate-900">{medicine.batchNumber || "N/A"}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Pack Size:</span>
                <span className="font-semibold text-slate-900">{medicine.packSize || "N/A"}</span>
              </div>
              <div>
                <span className="text-slate-400 block">MRP:</span>
                <span className="font-semibold text-slate-900">{medicine.mrp ? `?${medicine.mrp}` : "N/A"}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-blue-100 p-4 bg-blue-50/50 text-xs">
            <h4 className="font-bold text-blue-900 mb-1 flex items-center gap-1.5">
              <Bell className="h-4 w-4 text-blue-600" />
              Set One-Time Browser Reminder
            </h4>
            <p className="text-slate-600 mb-2">This will trigger a desktop notification only once at the selected time (requires the browser tab to be open).</p>
            <div className="flex gap-2 items-center">
              <Input 
                type="datetime-local" 
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="bg-white flex-1 h-9"
              />
              <Button 
                onClick={handleSetReminder} 
                disabled={!reminderTime}
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white h-9"
              >
                Set
              </Button>
            </div>
          </div>

          {medicine.generalUsage && (
            <div className="rounded-xl border border-blue-100 overflow-hidden">
              <div className="bg-blue-50 border-b border-blue-100 p-2 flex items-center justify-between">
                <div className="flex space-x-1">
                  {["en", "ta", "te"].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setActiveTab(lang);
                        if (isPlaying) {
                          stopSpeaking();
                          setIsPlaying(false);
                        }
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        activeTab === lang 
                          ? "bg-white text-blue-700 shadow-sm border border-blue-200" 
                          : "text-slate-500 hover:text-slate-700 hover:bg-blue-100/50"
                      }`}
                    >
                      {lang === "en" ? "English" : lang === "ta" ? "தமிழ்" : "తెలుగు"}
                    </button>
                  ))}
                </div>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className={`h-7 px-2 text-xs ${isPlaying ? 'text-blue-600 bg-blue-100' : 'text-slate-500 hover:text-slate-700'}`}
                  onClick={handleTTS}
                >
                  {isPlaying ? <VolumeX className="h-3.5 w-3.5 mr-1.5" /> : <Volume2 className="h-3.5 w-3.5 mr-1.5" />}
                  {isPlaying ? "Stop" : "Listen"}
                </Button>
              </div>
              <div className="p-4 bg-white text-xs text-slate-600 leading-relaxed min-h-[80px]">
                {getUsageText(activeTab)}
              </div>
            </div>
          )}

        </div>

        <DialogFooter className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          {confirmDelete ? (
            <div className="flex items-center gap-2 w-full justify-between bg-red-50 p-2 rounded-lg border border-red-200">
              <span className="text-xs font-semibold text-red-700">Delete this medicine?</span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-7 text-xs bg-red-600 hover:bg-red-700"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Confirm Delete"}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                className="text-red-600 hover:bg-red-50 hover:text-red-700 text-xs"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                Delete Medicine
              </Button>
              <Button
                type="button"
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}