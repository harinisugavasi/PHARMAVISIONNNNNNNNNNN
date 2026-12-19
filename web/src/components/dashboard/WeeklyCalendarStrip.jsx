import React, { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function WeeklyCalendarStrip({ selectedDate, onDateChange }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [days, setDays] = useState([]);

  useEffect(() => {
    // Generate 7 days for the current week offset
    const result = [];
    const today = new Date();
    // Start of the currently viewed week (relative to today)
    // 0 = today, so weekOffset = 0 means starting from today - 3 days to today + 3 days
    // Actually, mobile apps often show the current week (Sun-Sat) or a sliding window.
    // Let's do a sliding 7-day window starting from today + weekOffset * 7
    
    // Instead of Sun-Sat, let's just show 7 days starting from (today - 3 days) + offset
    for (let i = -3; i <= 3; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i + (weekOffset * 7));
      result.push(d);
    }
    setDays(result);
  }, [weekOffset]);

  const handlePrevWeek = () => setWeekOffset(prev => prev - 1);
  const handleNextWeek = () => setWeekOffset(prev => prev + 1);
  
  const isSameDate = (d1, d2) => {
    if (!d1 || !d2) return false;
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  };

  const isToday = (d) => {
    const today = new Date();
    return isSameDate(d, today);
  };

  return (
    <div className="w-full bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-slate-800 text-sm">Dosage Schedule</h3>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={handlePrevWeek}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs font-semibold text-slate-500 w-24 text-center">
            {days.length > 0 ? days[3].toLocaleDateString("en-US", { month: "short", year: "numeric" }) : ""}
          </span>
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={handleNextWeek}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 sm:gap-2">
        {days.map((date, idx) => {
          const selected = isSameDate(date, selectedDate);
          const today = isToday(date);
          
          return (
            <button
              key={idx}
              onClick={() => onDateChange(date)}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all min-w-[40px] sm:min-w-[48px] ${
                selected
                  ? "bg-blue-600 text-white shadow-md transform scale-105"
                  : today
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "bg-transparent text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${selected ? "text-blue-100" : "text-slate-400"}`}>
                {date.toLocaleDateString("en-US", { weekday: "short" })}
              </span>
              <span className={`text-lg sm:text-xl font-black ${selected ? "text-white" : "text-slate-700"}`}>
                {date.getDate()}
              </span>
              {today && !selected && (
                <div className="h-1 w-1 bg-blue-600 rounded-full mt-1" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
