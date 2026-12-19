import { getMedicineFormIcon, parseFirebaseDate } from "@/services/medicineService";

export class MedicineModel {
  constructor(data = {}, id = "") {
    this.id = id || data.id || "";
    this.userId = data.userId || data.user_id || "";
    this.brandName = data.brandName || data.brand_name || data.name || "Unnamed Medicine";
    this.genericName = data.genericName || data.generic_name || "";
    this.strength = data.strength || data.dosage_strength || "";
    this.medicineForm = (data.medicineForm || data.medicine_form || data.form || "tablet").toLowerCase();
    this.frequency = data.frequency || "Everyday";
    
    // Dates
    this.fromDate = parseFirebaseDate(data.fromDate || data.from_date || data.startDate || new Date());
    this.toDate = parseFirebaseDate(data.toDate || data.to_date || data.endDate);
    this.expiryDate = parseFirebaseDate(data.expiryDate || data.expiry_date || data.expiry);
    
    // Reminders & Dosages
    this.isStandardReminder = Boolean(data.isStandardReminder ?? data.is_standard_reminder ?? true);
    
    const rawDosages = data.dosages || data.dosage || {};
    this.dosages = {
      morning: Number(rawDosages.morning ?? data.morningDosage ?? data.morning_dosage ?? 0),
      afternoon: Number(rawDosages.afternoon ?? data.afternoonDosage ?? data.afternoon_dosage ?? 0),
      evening: Number(rawDosages.evening ?? data.eveningDosage ?? data.evening_dosage ?? 0),
      morningTime: rawDosages.morningTime || rawDosages.morning_time || data.morningTime || "08:00",
      afternoonTime: rawDosages.afternoonTime || rawDosages.afternoon_time || data.afternoonTime || "13:00",
      eveningTime: rawDosages.eveningTime || rawDosages.evening_time || data.eveningTime || "20:00",
    };

    // Product Metadata
    this.manufacturer = data.manufacturer || "";
    this.batchNumber = data.batchNumber || data.batch_number || "";
    this.mrp = data.mrp ? Number(data.mrp) : null;
    this.packSize = data.packSize || data.pack_size || "";
    this.isPrescriptionRequired = Boolean(data.isPrescriptionRequired ?? data.is_prescription_required ?? false);
    
    // Usage (multilingual map or text)
    this.generalUsage = data.generalUsage || data.general_usage || "";
    
    // Timestamps
    this.createdAt = parseFirebaseDate(data.createdAt || data.created_at);
  }

  _formatTime12h(time24) {
    if (!time24) return "";
    // time24 is typically "HH:MM"
    const [h, m] = time24.split(":");
    let hours = parseInt(h, 10);
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    return `${hours.toString().padStart(2, '0')}:${m} ${ampm}`;
  }

  get formattedMorningTime() { return this._formatTime12h(this.dosages.morningTime); }
  get formattedAfternoonTime() { return this._formatTime12h(this.dosages.afternoonTime); }
  get formattedEveningTime() { return this._formatTime12h(this.dosages.eveningTime); }

  get formIcon() {
    return getMedicineFormIcon(this.medicineForm);
  }

  get formattedExpiryDate() {
    if (!this.expiryDate) return "N/A";
    return this.expiryDate.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  get expiryStatus() {
    if (!this.expiryDate) {
      return { label: "No Expiry", variant: "secondary", code: "unknown", daysLeft: null };
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const expiry = new Date(this.expiryDate.getFullYear(), this.expiryDate.getMonth(), this.expiryDate.getDate());
    
    const diffTime = expiry - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { label: "Expired", variant: "destructive", code: "expired", daysLeft: diffDays, date: this.expiryDate };
    } else if (diffDays <= 30) {
      return { 
        label: diffDays === 0 ? "Expires Today" : `Expiring Soon (${diffDays}d)`, 
        variant: "warning", 
        code: "expiring", 
        daysLeft: diffDays,
        date: this.expiryDate 
      };
    }
    return { label: "Valid", variant: "success", code: "valid", daysLeft: diffDays, date: this.expiryDate };
  }

  // Exact mobile logic to determine if medicine is active on a given target calendar date
  isActiveOnDate(targetDate = new Date()) {
    if (!this.fromDate || !this.expiryDate) return true;

    const target = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    const from = new Date(this.fromDate.getFullYear(), this.fromDate.getMonth(), this.fromDate.getDate());

    if (target < from) return false;

    if (this.toDate) {
      const to = new Date(this.toDate.getFullYear(), this.toDate.getMonth(), this.toDate.getDate());
      if (target > to) return false;
    } else {
      const expiry = new Date(this.expiryDate.getFullYear(), this.expiryDate.getMonth(), this.expiryDate.getDate());
      if (target > expiry) return false;
    }

    const freq = (this.frequency || "Everyday").toLowerCase();
    if (freq.includes("alternate") || freq.includes("2 days")) {
      const diffDays = Math.floor((target - from) / (1000 * 60 * 60 * 24));
      if (diffDays % 2 !== 0) return false;
    }

    return true;
  }

  getLocalizedUsage(lang = "en") {
    if (!this.generalUsage) return "Not available";
    if (typeof this.generalUsage === "string") return this.generalUsage;
    if (typeof this.generalUsage === "object") {
      const normalizedLang = String(lang || "en").toLowerCase().trim();
      
      // Tamil resolution
      if (normalizedLang === "ta" || normalizedLang === "tamil" || normalizedLang === "தமிழ்") {
        return this.generalUsage.ta || this.generalUsage.tamil || this.generalUsage.Tamil || this.generalUsage["தமிழ்"] || this.generalUsage.en || "Not available in Tamil";
      }
      
      // Telugu resolution
      if (normalizedLang === "te" || normalizedLang === "telugu" || normalizedLang === "తెలుగు") {
        return this.generalUsage.te || this.generalUsage.telugu || this.generalUsage.Telugu || this.generalUsage["తెలుగు"] || this.generalUsage.en || "Not available in Telugu";
      }
      
      // English / Default resolution
      return this.generalUsage.en || this.generalUsage.english || this.generalUsage.English || this.generalUsage[lang] || Object.values(this.generalUsage)[0] || "Not available";
    }
    return "Not available";
  }
}
