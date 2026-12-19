import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { Settings, Globe, Bell, Volume2 } from "lucide-react";
import { requestNotificationPermission } from "@/services/notificationService";

export default function SettingsDialog({ open, onOpenChange }) {
  const { language, changeLanguage, t } = useLanguage();
  const { currentUser } = useAuth();

  const handleNotificationPermission = async () => {
    const granted = await requestNotificationPermission();
    if (granted) {
      alert("Notifications enabled successfully!");
    } else {
      alert("Notification permission denied. Please enable them in your browser settings.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-blue-600" />
            <DialogTitle>{t("settings.title")}</DialogTitle>
          </div>
          <DialogDescription>
            {t("settings.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Globe className="h-4 w-4 text-slate-500" />
              {t("settings.language")}
            </label>
            <div className="flex gap-2">
              {["en", "ta", "te"].map((lang) => (
                <Button
                  key={lang}
                  type="button"
                  variant={language === lang ? "default" : "outline"}
                  className={`flex-1 ${language === lang ? "bg-blue-600 text-white" : ""}`}
                  onClick={() => changeLanguage(lang)}
                >
                  {lang === "en" ? "English" : lang === "ta" ? "தமிழ்" : "తెలుగు"}
                </Button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {t("settings.languageDesc")}
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Bell className="h-4 w-4 text-slate-500" />
              Desktop Notifications
            </label>
            <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg flex items-center justify-between">
              <div className="text-xs text-slate-600 max-w-[200px]">
                Receive timely alerts for your scheduled medicine doses.
              </div>
              <Button size="sm" variant="outline" onClick={handleNotificationPermission}>
                Enable Alerts
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-slate-500" />
              Neural Text-to-Speech (TTS) Synthesis
            </label>
            <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs text-amber-800 space-y-2">
              <p className="font-semibold">Improve voice quality on Windows 11</p>
              <p>Install Tamil/Telugu language packs for native high-quality voices:</p>
              <ol className="list-decimal list-inside space-y-1 text-amber-700">
                <li>Open <strong>Windows Settings</strong></li>
                <li>Go to <strong>Time &amp; Language ? Language &amp; Region</strong></li>
                <li>Click <strong>Add a language</strong> ? search &quot;Tamil&quot; or &quot;Telugu&quot;</li>
                <li>Install with <strong>Text-to-speech</strong> option checked</li>
                <li>Restart Chrome after installation</li>
              </ol>
              <p className="text-amber-600 italic mt-1">Local neural synthesis or dedicated low-latency acoustic pipeline is utilized automatically.</p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="text-sm font-semibold text-slate-800">
              Account Info
            </label>
            <div className="text-xs text-slate-600 space-y-1">
              <p><span className="font-medium text-slate-500">Email:</span> {currentUser?.email}</p>
              <p><span className="font-medium text-slate-500">ID:</span> {currentUser?.uid}</p>
              <p><span className="font-medium text-slate-500">Version:</span> v-1.0.0</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>{t("settings.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
