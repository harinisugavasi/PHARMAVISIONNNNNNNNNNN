import React, { useState, useEffect } from "react";
import { 
  Plus, 
  Search, 
  Filter, 
  LayoutGrid, 
  List, 
  Clock, 
  Calendar, 
  AlertTriangle,
  ArrowUpRight,
  Cpu
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
import { useLanguage } from "@/context/LanguageContext";

export default function Medicines() {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "table"

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [extractedDataForAdd, setExtractedDataForAdd] = useState(null);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);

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
      (err) => {
        console.error("Failed to load medicines from Firestore:", err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [currentUser]);

  const filteredMedicines = medicines.filter((med) => {
    const term = searchQuery.toLowerCase();
    const matchesSearch =
      (med.brandName || "").toLowerCase().includes(term) ||
      (med.genericName || "").toLowerCase().includes(term) ||
      (med.manufacturer || "").toLowerCase().includes(term);

    if (!matchesSearch) return false;

    const status = med.expiryStatus;
    if (statusFilter === "valid") return status.code === "valid";
    if (statusFilter === "expiring") return status.code === "expiring";
    if (statusFilter === "expired") return status.code === "expired";
    return true;
  });

  const handleOpenDetail = (med) => {
    setSelectedMedicine(med);
    setDetailDialogOpen(true);
  };

  const handleScanComplete = (extracted) => {
    setExtractedDataForAdd(extracted);
    setAddDialogOpen(true);
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in-50 duration-300">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t("nav.medicines")}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Browse and manage all {medicines.length} registered medications in your cloud inventory.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            className="bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 font-semibold text-xs shadow-2xs"
            onClick={() => setScanModalOpen(true)}
          >
            <Cpu className="h-4 w-4 mr-1.5 text-blue-600" />
            Run ViT Inference
          </Button>

          <Button
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm transition-all"
            onClick={() => {
              setExtractedDataForAdd(null);
              setAddDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Medicine
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by brand, generic name, or manufacturer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-slate-50/60 border-slate-200"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {[
              { id: "all", label: "All" },
              { id: "valid", label: "Valid" },
              { id: "expiring", label: "Expiring" },
              { id: "expired", label: "Expired" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  statusFilter === f.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "table" ? "secondary" : "ghost"}
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMode("table")}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Content Rendering */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 text-sm">
          Loading medicines from database...
        </div>
      ) : filteredMedicines.length === 0 ? (
        <Card className="p-12 text-center flex flex-col items-center justify-center space-y-3">
          <img src="/assets/images/default-others.svg" alt="Empty" className="h-14 w-14 opacity-50 mb-2" />
          <div className="space-y-1">
            <h4 className="font-semibold text-slate-900 text-base">No medicines match your filter</h4>
            <p className="text-xs text-slate-500 max-w-sm">
              {searchQuery || statusFilter !== "all"
                ? "Try clearing filters or search queries to view all medicines."
                : "Your inventory is currently empty. Add your first medicine to get started."}
            </p>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setExtractedDataForAdd(null);
                setAddDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Medicine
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
        </Card>
      ) : viewMode === "grid" ? (
        /* Grid Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMedicines.map((med) => {
            const status = med.expiryStatus;

            return (
              <Card
                key={med.id}
                onClick={() => handleOpenDetail(med)}
                className="hover:border-slate-300 hover:shadow-md transition-all cursor-pointer bg-white group flex flex-col justify-between"
              >
                <CardHeader className="p-5 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-xl bg-slate-100 p-2 border border-slate-200 flex items-center justify-center shrink-0">
                        <img src={med.formIcon} alt={med.medicineForm} className="h-7 w-7 object-contain" />
                      </div>
                      <div>
                        <CardTitle className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                          {med.brandName}
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-500 line-clamp-1">
                          {med.genericName || "No generic name specified"}
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant={status.variant} className="shrink-0 text-[10px]">
                      {status.label}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="p-5 pt-0 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>Exp: <strong>{med.formattedExpiryDate}</strong></span>
                    </div>
                    <span className="capitalize font-medium text-slate-700">
                      {med.strength || med.medicineForm}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {med.frequency || "Everyday"}
                    </span>
                    <span className="font-semibold text-blue-600 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                      Details <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <Card className="border border-slate-200 shadow-xs overflow-hidden bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Form</TableHead>
                <TableHead>Brand & Generic</TableHead>
                <TableHead>Strength</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMedicines.map((med) => {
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
                    <TableCell>
                      <p className="font-semibold text-slate-900">{med.brandName}</p>
                      {med.genericName && (
                        <p className="text-xs text-slate-500">{med.genericName}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-700">
                      {med.strength || "-"}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {med.frequency || "Everyday"}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-900">
                      {med.formattedExpiryDate}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-blue-600 hover:text-blue-700 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDetail(med);
                        }}
                      >
                        View
                        <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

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
