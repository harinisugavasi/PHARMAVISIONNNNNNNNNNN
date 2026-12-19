export const requestNotificationPermission = async () => {
  if (!("Notification" in window)) {
    console.warn("This browser does not support desktop notification");
    return false;
  }

  if (Notification.permission === "granted") {
    return true;
  }

  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }

  return false;
};

export const scheduleReminders = (medicines) => {
  // Clear existing timeouts if we wanted to be robust, 
  // but for a simple web app we can just rely on setting daily timeouts or using service workers.
  // Since we are in the browser context (not a service worker), we'll do a basic check every minute
  
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }

  // Simplified reminder check interval (runs every minute in the browser)
  if (window.reminderInterval) {
    clearInterval(window.reminderInterval);
  }

  window.reminderInterval = setInterval(() => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    // Helper to parse "08:00" (24h) or "08:00 AM" (12h) to { hour: 8, minute: 0 }
    const parseTime = (timeStr) => {
      if (!timeStr) return null;
      
      // Try 12-hour format first "08:00 AM"
      const match12 = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (match12) {
        let h = parseInt(match12[1], 10);
        const m = parseInt(match12[2], 10);
        const period = match12[3].toUpperCase();
        if (period === "PM" && h !== 12) h += 12;
        if (period === "AM" && h === 12) h = 0;
        return { hour: h, minute: m };
      }
      
      // Try 24-hour format "13:00"
      const match24 = timeStr.match(/^(\d+):(\d+)$/);
      if (match24) {
        return { 
          hour: parseInt(match24[1], 10), 
          minute: parseInt(match24[2], 10) 
        };
      }
      
      return null;
    };

    medicines.forEach((med) => {
      if (!med.isActiveOnDate(now)) return;

      const notifyForDose = (doseCount, timeStr, label) => {
        if (Number(doseCount) > 0) {
          const parsed = parseTime(timeStr);
          if (parsed && parsed.hour === currentHour && parsed.minute === currentMinute) {
            // Check if we already notified for this exact minute (debounce)
            const notifyKey = `${med.id}-${label}-${currentHour}-${currentMinute}`;
            if (!window.notifiedKeys) window.notifiedKeys = new Set();
            
            if (!window.notifiedKeys.has(notifyKey)) {
              new Notification(`Time for your medicine: ${med.brandName}`, {
                body: `Please take ${doseCount} ${med.medicineForm}(s) now. (${label} dose)`,
                icon: "/assets/images/app_logo.png"
              });
              window.notifiedKeys.add(notifyKey);
            }
          }
        }
      };

      notifyForDose(med.dosages?.morning, med.dosages?.morningTime, "Morning");
      notifyForDose(med.dosages?.afternoon, med.dosages?.afternoonTime, "Afternoon");
      notifyForDose(med.dosages?.evening, med.dosages?.eveningTime, "Evening");
    });

    // Clear notified keys every hour to prevent memory leak and allow next day notifications
    if (currentMinute === 0) {
      window.notifiedKeys = new Set();
    }
  }, 60000); // Check every minute
};

export const scheduleOneTimeReminder = (medicine, dateTimeStr) => {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    alert("Please enable notifications to use this feature.");
    return false;
  }

  const targetTime = new Date(dateTimeStr).getTime();
  const now = new Date().getTime();
  const delay = targetTime - now;

  if (delay < 0) {
    alert("Cannot set a reminder for a past time.");
    return false;
  }

  setTimeout(() => {
    new Notification(`One-time Reminder: ${medicine.brandName}`, {
      body: `It is time to take your medicine: ${medicine.brandName} (${medicine.strength || medicine.medicineForm}).`,
      icon: "/assets/images/app_logo.png"
    });
  }, delay);

  return true;
};
