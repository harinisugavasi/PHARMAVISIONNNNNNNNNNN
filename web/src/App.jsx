import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { warmUpExtractApi } from "@/services/aiVisionService";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Overview from "@/pages/Overview";
import Medicines from "@/pages/Medicines";
import Reminders from "@/pages/Reminders";
import CounterfeitDetector from "@/pages/CounterfeitDetector";
import Login from "@/pages/Login";
import LandingPage from "@/pages/LandingPage";
import AboutPage from "@/pages/AboutPage";

function ProtectedRoute({ children }) {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <img src="/assets/images/app_logo.png" alt="PharmaVision" className="h-12 w-12 animate-pulse" />
          <span>Loading PharmaVision...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  useEffect(() => {
    warmUpExtractApi();
  }, []);

  return (
    <AuthProvider>
      <LanguageProvider>
        <BrowserRouter>
          <Routes>
            {/* Public SaaS Landing Page */}
            <Route path="/" element={<LandingPage />} />

            {/* Public About Page */}
            <Route path="/about" element={<AboutPage />} />

            {/* Public Authentication Page */}
            <Route path="/login" element={<Login />} />
            
            {/* Protected Dashboard Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Overview />} />
            </Route>

            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/medicines" element={<Medicines />} />
              <Route path="/reminders" element={<Reminders />} />
              <Route path="/counterfeit-detector" element={<CounterfeitDetector />} />
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LanguageProvider>
    </AuthProvider>
  );
}
