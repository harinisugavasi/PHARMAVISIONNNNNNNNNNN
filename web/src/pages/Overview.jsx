import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Pill, 
  AlertTriangle, 
  CalendarClock, 
  Plus, 
  Search, 
  ShieldCheck, 
  ArrowUpRight,
  Clock,
  Cpu,
  HeartPulse
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { subscribeToMedicines } from "@/services/medicineService";
import AddMedicineDialog from "@/components/medicines/AddMedicineDialog";
import MedicineDetailDialog from "@/components/medicines/MedicineDetailDialog";
import ScanMedicineModal from "@/components/medicines/ScanMedicineModal";
import WeeklyCalendarStrip from "@/components/dashboard/WeeklyCalendarStrip";
import { requestNotificationPermission, scheduleReminders } from "@/services/notificationService";
import { useLanguage } from "@/context/LanguageContext";

export default function Overview() {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [medicines, setMedicines] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [extractedDataForAdd, setExtractedDataForAdd] = useState(null);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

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
        scheduleReminders(data);
      },
      (err) => {
        console.error("Failed to load medicines from Firestore DB:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  useEffect(() => {
    // Request notification permissions silently on load
    requestNotificationPermission();
  }, []);

  // Derived metrics using normalized MedicineModel
  const totalCount = medicines.length;
  const expiringSoonCount = medicines.filter((m) => m.expiryStatus?.code === "expiring").length;
  const expiredCount = medicines.filter((m) => m.expiryStatus?.code === "expired").length;
  const activeRemindersCount = medicines.filter((m) => {
    const d = m.dosages || {};
    return (Number(d.morning) > 0 || Number(d.afternoon) > 0 || Number(d.evening) > 0);
  }).length;

  const filteredMedicines = medicines.filter((med) => {
    const term = searchQuery.toLowerCase();
    const brand = (med.brandName || "").toLowerCase();
    const generic = (med.genericName || "").toLowerCase();
    return brand.includes(term) || generic.includes(term);
  });

  const userName = currentUser?.displayName || currentUser?.email?.split("@")[0] || "User";

  const handleOpenDetail = (med) => {
    setSelectedMedicine(med);
    setDetailDialogOpen(true);
  };

  const handleScanComplete = (extracted) => {
    setExtractedDataForAdd(extracted);
    setAddDialogOpen(true);
  };

  const activeMedicinesForDate = medicines.filter(m => m.isActiveOnDate(selectedDate));
  
  const morningDoses = activeMedicinesForDate.filter(m => Number(m.dosages?.morning) > 0);
  const afternoonDoses = activeMedicinesForDate.filter(m => Number(m.dosages?.afternoon) > 0);
  const eveningDoses = activeMedicinesForDate.filter(m => Number(m.dosages?.evening) > 0);

  const DosageCard = ({ title, time, medicines, icon: Icon, colorClass }) => (
    <Card className="bg-white border-slate-200">
      <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${colorClass}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-bold text-slate-800">{title}</CardTitle>
            <span className="text-[10px] text-slate-500 font-medium">{time}</span>
          </div>
        </div>
        <Badge variant="secondary" className="font-bold">{medicines.length}</Badge>
      </CardHeader>
      <CardContent className="p-0 max-h-[220px] overflow-y-auto">
        {medicines.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">No doses scheduled.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {medicines.map(m => (
              <li 
                key={m.id} 
                className="p-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors"
                onClick={() => handleOpenDetail(m)}
              >
                <div className="flex items-center gap-2.5">
                  <img src={m.formIcon} alt="" className="h-6 w-6 object-contain opacity-80" />
                  <div>
                    <p className="text-sm font-bold text-slate-800">{m.brandName}</p>
                    <p className="text-[10px] text-slate-500">{m.strength || m.medicineForm}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                    {title === 'Morning' ? m.dosages.morning : title === 'Afternoon' ? m.dosages.afternoon : m.dosages.evening} {m.medicineForm}(s)
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="w-full space-y-8 animate-in fade-in-50 duration-300">
      
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-md">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('/assets/images/hero-mountains.jpg')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-blue-950/75 backdrop-blur-[1px]" />

        <div className="relative z-10 p-6 sm:p-8 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6 text-white">
          <div className="space-y-3 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold backdrop-blur-md">
              <HeartPulse className="h-3.5 w-3.5 text-blue-400 animate-pulse" />
              <span>Deep Learning Health & Medication Architecture</span>
            </div>
            
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight">
              {t("dashboard.greeting")}, {userName}
            </h1>
            
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Track your medications, monitor automated expiry alerts, and follow prescribed daily dosage schedules in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button 
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md px-5 h-11 transition-all"
              onClick={() => {
                setExtractedDataForAdd(null);
                setAddDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              {t("dashboard.addMedicine")}
            </Button>
            <Button 
              variant="outline"
              className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-md font-medium h-11 px-5"
              onClick={() => setScanModalOpen(true)}
            >
              <Cpu className="h-4 w-4 mr-2 text-blue-300" />
              Run ViT Inference
            </Button>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Medicines */}
        <Card 
          className="hover:border-slate-300 hover:shadow-sm transition-all cursor-pointer bg-white"
          onClick={() => navigate("/medicines")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t("dashboard.totalMedicines")}
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Pill className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{totalCount}</div>
            <p className="text-xs text-slate-500 mt-1 flex items-center justify-between">
              <span>Registered in inventory</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </p>
          </CardContent>
        </Card>

        {/* Expiring Soon */}
        <Card 
          className="hover:border-amber-300 hover:shadow-sm transition-all cursor-pointer bg-white"
          onClick={() => navigate("/medicines")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t("dashboard.expiringSoon")}
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{expiringSoonCount}</div>
            <p className="text-xs text-slate-500 mt-1 flex items-center justify-between">
              <span>Within next 30 days</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </p>
          </CardContent>
        </Card>

        {/* Active Reminders */}
        <Card 
          className="hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer bg-white"
          onClick={() => navigate("/reminders")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t("dashboard.activeReminders")}
            </CardTitle>
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <CalendarClock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{activeRemindersCount}</div>
            <p className="text-xs text-slate-500 mt-1 flex items-center justify-between">
              <span>Daily scheduled doses</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </p>
          </CardContent>
        </Card>

        {/* Expired Items */}
        <Card 
          className="hover:border-slate-300 hover:shadow-sm transition-all cursor-pointer bg-white"
          onClick={() => navigate("/medicines")}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t("dashboard.expired")}
            </CardTitle>
            <div className={`h-8 w-8 rounded-lg ${expiredCount > 0 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"} flex items-center justify-center`}>
              {expiredCount > 0 ? <AlertTriangle className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            </div>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${expiredCount > 0 ? "text-red-600" : "text-emerald-600"}`}>
              {expiredCount}
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center justify-between">
              <span>{expiredCount > 0 ? "Safe disposal required" : "All medicines are valid"}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </p>
          </CardContent>
        </Card>

      </div>

      {/* Daily Schedule Section */}
      <div className="space-y-4">
        <WeeklyCalendarStrip selectedDate={selectedDate} onDateChange={setSelectedDate} />
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <DosageCard 
            title="Morning" 
            time="08:00 AM" 
            medicines={morningDoses} 
            icon={Clock} 
            colorClass="bg-amber-100 text-amber-600" 
          />
          <DosageCard 
            title="Afternoon" 
            time="01:00 PM" 
            medicines={afternoonDoses} 
            icon={Clock} 
            colorClass="bg-orange-100 text-orange-600" 
          />
          <DosageCard 
            title="Evening" 
            time="08:00 PM" 
            medicines={eveningDoses} 
            icon={Clock} 
            colorClass="bg-indigo-100 text-indigo-600" 
          />
        </div>
      </div>

      {/* Live Synchronized Inventory Overview */}
      <Card className="border border-slate-200/80 shadow-xs bg-white">
        <CardHeader className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-lg font-bold text-slate-900">
              Recent Inventory
            </CardTitle>
            <CardDescription className="text-slate-500 text-sm mt-0.5">
              Live synchronized list of medicines with automated expiry status validation
            </CardDescription>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search brand or generic name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-slate-50/70 border-slate-200 focus:bg-white"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="text-xs shrink-0"
              onClick={() => navigate("/medicines")}
            >
              View All ({medicines.length})
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              Loading live inventory from Firebase...
            </div>
          ) : filteredMedicines.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center justify-center space-y-3">
              <img src="/assets/images/default-others.svg" alt="Empty" className="h-12 w-12 opacity-60 mb-1" />
              <div className="space-y-1">
                <h4 className="font-semibold text-slate-900 text-sm">No medicines found</h4>
                <p className="text-xs text-slate-500 max-w-sm">
                  {searchQuery
                    ? "No medicine matches your search filter."
                    : "Your medicine inventory is currently empty."}
                </p>
              </div>
              {!searchQuery && (
                <div className="flex items-center gap-2 mt-2">
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={() => {
                      setExtractedDataForAdd(null);
                      setAddDialogOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1.5" />
                    Add First Medicine
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                    onClick={() => setScanModalOpen(true)}
                  >
                    <Cpu className="h-4 w-4 mr-1.5 text-blue-600" />
                    Run ViT Inference
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Form</TableHead>
                  <TableHead>Medicine Name</TableHead>
                  <TableHead>Strength</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Expiry Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMedicines.slice(0, 8).map((med) => {
                  const status = med.expiryStatus;

                  return (
                    <TableRow 
                      key={med.id}
                      onClick={() => handleOpenDetail(med)}
                      className="cursor-pointer hover:bg-slate-50/80"
                    >
                      <TableCell className="w-12">
                        <div className="h-8 w-8 rounded-lg bg-slate-100 p-1.5 border border-slate-200 flex items-center justify-center">
                          <img src={med.formIcon} alt="" className="h-5 w-5 object-contain" />
                        </div>
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">
                        <div>
                          <p className="font-semibold text-slate-900">{med.brandName}</p>
                          {med.genericName && (
                            <p className="text-xs text-slate-500 font-normal">{med.genericName}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                          {med.strength || "-"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          <span>{med.frequency || "Everyday"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetail(med);
                          }}
                        >
                          View Details
                          <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <AddMedicineDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        initialData={extractedDataForAdd}
      />

      <ScanMedicineModal
        open={scanModalOpen}
        onOpenChange={setScanModalOpen}
        onExtracted={handleScanComplete}
        onManualEntry={() => {
          setExtractedDataForAdd(null);
          setAddDialogOpen(true);
        }}
      />

      <MedicineDetailDialog
        medicine={selectedMedicine}
        open={detailDialogOpen}
        onOpenChange={setDetailDialogOpen}
      />

    </div>
  );
}
