import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  Cpu,
  FileText,
  CalendarClock,
  AlarmClock,
  ArrowRight,
  ScanLine,
  Mic,
  Languages,
  Bell,
  Users,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import LandingNav from "@/components/landing/LandingNav";
import LandingFooter from "@/components/landing/LandingFooter";
import { useAuth } from "@/context/AuthContext";

const workflowSteps = [
  {
    icon: Camera,
    step: "01",
    title: "Photo / Voice / Text",
    description: "Capture a photo of a medicine package, speak your query, or type a question. PharmaVision accepts input however is most convenient for you.",
    color: "bg-blue-50 text-blue-600 border-blue-100",
    connector: true,
  },
  {
    icon: Cpu,
    step: "02",
    title: "Deep Learning Feature Extraction",
    description: "Our custom Deep Neural Network architecture analyzes inputs using Vision Transformers (ViT) and sequence-to-sequence language models for zero-shot clinical classification.",
    color: "bg-indigo-50 text-indigo-600 border-indigo-100",
    connector: true,
  },
  {
    icon: FileText,
    step: "03",
    title: "Medicine Information",
    description: "PharmaVision presents a clean, organised summary of the medicine name, dosage, composition, purpose, and usage instructions.",
    color: "bg-violet-50 text-violet-600 border-violet-100",
    connector: true,
  },
  {
    icon: CalendarClock,
    step: "04",
    title: "Expiry Information",
    description: "The system extracts and highlights expiry dates clearly so users always know whether a medicine is safe to use.",
    color: "bg-sky-50 text-sky-600 border-sky-100",
    connector: true,
  },
  {
    icon: AlarmClock,
    step: "05",
    title: "Medication Reminder",
    description: "Once you have reviewed the medicine details, set a personalised reminder to take your medication on time, every time.",
    color: "bg-teal-50 text-teal-600 border-teal-100",
    connector: false,
  },
];

const highlights = [
  {
    icon: ScanLine,
    title: "Medicine Extraction",
    description: "Automatically read medicine labels and packaging using camera or uploaded photos.",
  },
  {
    icon: Languages,
    title: "Multilingual",
    description: "Full support for English, Telugu, and Tamil across all features.",
  },
  {
    icon: Mic,
    title: "Voice Input",
    description: "Ask about medicines verbally. Ideal for elderly users or those with reading difficulties.",
  },
  {
    icon: Bell,
    title: "Neural Dosage Schedules",
    description: "Automated temporal scheduler linked to extracted pharmaceutical entities and clinical regimens.",
  },
  {
    icon: Users,
    title: "Accessible by Design",
    description: "Designed for users of all ages and technical backgrounds, including elderly users.",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Private",
    description: "Your medicine data is stored securely. No data is shared with third parties.",
  },
];

export default function AboutPage() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const handleGetStarted = () => {
    navigate(currentUser ? "/dashboard" : "/login");
  };

  return (
    <div className="min-h-screen bg-white">
      <LandingNav />

      {/* HERO */}
      <section className="pt-32 pb-16 sm:pt-36 sm:pb-20 bg-[#EFF5FC]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-blue-200/80 text-blue-700 text-xs font-semibold shadow-xs">
              About PharmaVision
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1]">
              Healthcare Information,{" "}
              <span className="text-blue-600">Made Easier.</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
              PharmaVision is an end-to-end multimodal deep learning pipeline that extracts, parses, and interprets clinical pharmaceutical data through tensorized vision, neural text-to-speech, and cross-lingual transformer models. Supporting English, Telugu, and Tamil, PharmaVision delivers real-time zero-shot package parsing and automated semantic reminders.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                onClick={handleGetStarted}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-7 h-12 rounded-xl shadow-lg shadow-blue-600/25 transition-all hover:-translate-y-0.5 w-full sm:w-auto cursor-pointer"
              >
                {currentUser ? "Go to Dashboard" : "Get Started"}
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => navigate("/")}
                className="h-12 rounded-xl px-6 w-full sm:w-auto cursor-pointer"
              >
                Back to Home
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT WORKFLOW */}
      <section className="py-20 sm:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="text-center mb-14 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">How it works</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              From a photo to a reminder in seconds
            </h2>
            <p className="text-sm sm:text-base text-slate-500 max-w-lg mx-auto leading-relaxed">
              PharmaVision guides you through every step of understanding and managing your medication.
            </p>
          </div>

          {/* Vertical workflow */}
          <div className="max-w-2xl mx-auto">
            {workflowSteps.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="relative">
                  {/* Step card */}
                  <div className="flex items-start gap-5 group">
                    {/* Icon + connector column */}
                    <div className="flex flex-col items-center shrink-0">
                      <div className={"h-14 w-14 rounded-2xl border flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-200 " + item.color}>
                        <Icon className="h-6 w-6" />
                      </div>
                      {item.connector && (
                        <div className="w-px flex-1 min-h-[48px] bg-gradient-to-b from-blue-200 to-blue-100 my-2" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="pb-8 pt-1 space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[10px] font-bold text-blue-400 tracking-wider">{item.step}</span>
                        <h3 className="font-bold text-slate-900 text-base group-hover:text-blue-600 transition-colors">{item.title}</h3>
                      </div>
                      <p className="text-sm text-slate-500 leading-relaxed">{item.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FEATURE HIGHLIGHTS */}
      <section className="py-20 sm:py-24 bg-slate-50/60">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="text-center mb-12 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Key capabilities</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Built for accessibility and ease of use
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="bg-white border-slate-200/80 shadow-sm hover:shadow-md hover:border-blue-200/60 transition-all duration-200 rounded-2xl group"
                >
                  <CardContent className="p-6 space-y-4">
                    <div className="h-11 w-11 rounded-xl bg-blue-50 border border-blue-100/80 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-all duration-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-semibold text-slate-900 text-sm group-hover:text-blue-600 transition-colors">{item.title}</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">{item.description}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-20 sm:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="bg-blue-600 rounded-3xl px-8 sm:px-14 py-14 text-center space-y-6 shadow-xl shadow-blue-600/20 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-blue-500/30 pointer-events-none" />
            <div className="absolute -bottom-12 -left-8 h-52 w-52 rounded-full bg-blue-700/20 pointer-events-none" />
            <div className="relative space-y-4">
              <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
                Make Medicine Management Simpler.
              </h2>
              <p className="text-blue-100 text-sm sm:text-base max-w-md mx-auto leading-relaxed">
                Explore PharmaVision and take a simpler approach to understanding and managing your medicines.
              </p>
            </div>
            <div className="relative">
              <Button
                size="lg"
                onClick={handleGetStarted}
                className="bg-white text-blue-700 hover:bg-blue-50 font-bold px-8 h-12 rounded-xl shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl cursor-pointer"
              >
                {currentUser ? "Go to Dashboard" : "Get Started"}
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
}
