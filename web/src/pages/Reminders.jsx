import React, { useState, useEffect } from "react";
import { 
  Bell, 
  Sun, 
  SunMedium, 
  Moon, 
  Clock, 
  CheckCircle2, 
  Plus, 
  Calendar 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { subscribeToMedicines, getMedicineFormIcon } from "@/services/medicineService";
import AddMedicineDialog from "@/components/medicines/AddMedicineDialog";

export default function Reminders() {
  const { currentUser } = useAuth();
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  useEffect(() => {
    if (!currentUser?.uid) {
      setLoading(false);
      return;
    }
    const unsubscribe = subscribeToMedicines(
      currentUser.uid,
      (data) => {
        setMedicines(data);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsubscribe();
  }, [currentUser]);

  // Segregate by dosage time
  const morningDoses = medicines.filter((m) => Number(m.dosages?.morning) > 0);
  const afternoonDoses = medicines.filter((m) => Number(m.dosages?.afternoon) > 0);
  const eveningDoses = medicines.filter((m) => Number(m.dosages?.evening) > 0);

  return (
    <div className="w-full space-y-6 animate-in fade-in-50 duration-300">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Daily Medication Schedule
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review morning, afternoon, and evening dosage reminders synchronized across devices.
          </p>
        </div>

        <Button
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm transition-all"
          onClick={() => setAddDialogOpen(true)}
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Add Schedule
        </Button>
      </div>

      {loading ? (
        <div className="p-16 text-center text-slate-400 text-sm">
          Loading medication schedule...
        </div>
      ) : medicines.length === 0 ? (
        <Card className="p-12 text-center flex flex-col items-center justify-center space-y-3 bg-white">
          <div className="h-12 w-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
            <Bell className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h4 className="font-semibold text-slate-900 text-base">No active schedules</h4>
            <p className="text-xs text-slate-500 max-w-sm">
              Add medicines with daily dosage quantities to view your structured medication timeline here.
            </p>
          </div>
          <Button
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white mt-3"
            onClick={() => setAddDialogOpen(true)}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add First Schedule
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Morning Doses */}
          <Card className="border border-slate-200 shadow-2xs bg-white">
            <CardHeader className="p-5 border-b border-slate-100 bg-amber-50/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-600 font-bold">
                  <Sun className="h-5 w-5" />
                  <span>Morning Dosage</span>
                </div>
                <Badge variant="secondary" className="bg-white text-slate-700 text-xs">
                  {morningDoses.length} {morningDoses.length === 1 ? "med" : "meds"}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">Default: 08:00 AM (After breakfast)</p>
            </CardHeader>
            <CardContent className="p-4 divide-y divide-slate-100">
              {morningDoses.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No morning medicines scheduled.</p>
              ) : (
                morningDoses.map((med) => (
                  <div key={med.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-slate-100 p-1.5 border border-slate-200 flex items-center justify-center shrink-0">
                        <img src={getMedicineFormIcon(med.medicineForm)} alt="" className="h-5 w-5 object-contain" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{med.brandName}</p>
                        <p className="text-xs text-slate-500">{med.strength || med.medicineForm}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                        {med.dosages?.morning} {med.dosages?.morning === 1 ? "unit" : "units"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Afternoon Doses */}
          <Card className="border border-slate-200 shadow-2xs bg-white">
            <CardHeader className="p-5 border-b border-slate-100 bg-blue-50/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-blue-600 font-bold">
                  <SunMedium className="h-5 w-5" />
                  <span>Afternoon Dosage</span>
                </div>
                <Badge variant="secondary" className="bg-white text-slate-700 text-xs">
                  {afternoonDoses.length} {afternoonDoses.length === 1 ? "med" : "meds"}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">Default: 01:00 PM (After lunch)</p>
            </CardHeader>
            <CardContent className="p-4 divide-y divide-slate-100">
              {afternoonDoses.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No afternoon medicines scheduled.</p>
              ) : (
                afternoonDoses.map((med) => (
                  <div key={med.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-slate-100 p-1.5 border border-slate-200 flex items-center justify-center shrink-0">
                        <img src={getMedicineFormIcon(med.medicineForm)} alt="" className="h-5 w-5 object-contain" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{med.brandName}</p>
                        <p className="text-xs text-slate-500">{med.strength || med.medicineForm}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                        {med.dosages?.afternoon} {med.dosages?.afternoon === 1 ? "unit" : "units"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Evening Doses */}
          <Card className="border border-slate-200 shadow-2xs bg-white">
            <CardHeader className="p-5 border-b border-slate-100 bg-indigo-50/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-indigo-600 font-bold">
                  <Moon className="h-5 w-5" />
                  <span>Evening / Night Dosage</span>
                </div>
                <Badge variant="secondary" className="bg-white text-slate-700 text-xs">
                  {eveningDoses.length} {eveningDoses.length === 1 ? "med" : "meds"}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">Default: 08:00 PM (After dinner)</p>
            </CardHeader>
            <CardContent className="p-4 divide-y divide-slate-100">
              {eveningDoses.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No evening medicines scheduled.</p>
              ) : (
                eveningDoses.map((med) => (
                  <div key={med.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-slate-100 p-1.5 border border-slate-200 flex items-center justify-center shrink-0">
                        <img src={getMedicineFormIcon(med.medicineForm)} alt="" className="h-5 w-5 object-contain" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{med.brandName}</p>
                        <p className="text-xs text-slate-500">{med.strength || med.medicineForm}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                        {med.dosages?.evening} {med.dosages?.evening === 1 ? "unit" : "units"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

        </div>
      )}

      {/* Add Modal */}
      <AddMedicineDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
      />
    </div>
  );
}
