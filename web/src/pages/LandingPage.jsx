import React from "react";
import { useNavigate } from "react-router-dom";
import {
  ScanLine,
  Mic,
  Languages,
  Bell,
  Camera,
  Cpu,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Network,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import LandingNav from "@/components/landing/LandingNav";
import LandingFooter from "@/components/landing/LandingFooter";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import onboarding1Img from "@/assets/images/onboarding_1.png";
import onboarding2Img from "@/assets/images/onboarding_2.png";

const features = [
  {
    icon: ScanLine,
    title: "Zero-Shot ViT Extraction",
    description: "Capture high-resolution package tensors to extract clinical parameters — chemical entities, dosage, batch coordinates, and expiry dates.",
  },
  {
    icon: Mic,
    title: "Neural TTS & Voice Synthesis",
    description: "Interact with pharmaceutical knowledge bases via natural acoustic voice models. Receive synthesized clinical guidelines in real-time.",
  },
  {
    icon: Languages,
    title: "Cross-Lingual Transformer",
    description: "Multi-language embeddings for English, Telugu, and Tamil — standardizing medical semantics across regional language representations.",
  },
  {
    icon: Bell,
    title: "Neural Dosage Schedules",
    description: "Automated temporal scheduler for prescribed administration intervals. Enforces consistent dosage regimes.",
  },
];

const steps = [
  {
    number: "01",
    title: "Tensor Capture",
    description: "Ingest package images, acoustic voice input, or structured text queries into the preprocessing pipeline.",
    icon: Camera,
  },
  {
    number: "02",
    title: "ViT Feature Extraction",
    description: "Vision Transformers and Deep Neural Networks perform spatial OCR and extract semantic clinical summaries.",
    icon: Cpu,
  },
  {
    number: "03",
    title: "Temporal Scheduling",
    description: "Generate structured medication schemas and automated alert timelines based on clinical inference.",
    icon: Bell,
  },
];

const languages = [
  { label: "English", script: "English", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { label: "Telugu", script: "\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { label: "Tamil", script: "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD", color: "bg-violet-50 text-violet-700 border-violet-200" },
];

export default function LandingPage() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const handleGetStarted = () => {
    navigate(currentUser ? "/dashboard" : "/login");
  };

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-white">
      <LandingNav />

      {/* HERO */}
      <section className="pt-16">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center min-h-[88vh] py-16 lg:py-0">
            {/* Left */}
            <div className="flex flex-col items-start gap-6 lg:gap-7 order-2 lg:order-1">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold shadow-xs">
                <Network className="h-3.5 w-3.5 text-blue-600" />
                Deep Neural Network & Vision Pipeline
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-slate-900 leading-[1.1]">
                {t("landing.heroTitle1")} {" "}
                <span className="text-blue-600">{t("landing.heroTitle2")}</span>
                <br />
                {t("landing.heroTitle3")}
              </h1>

              <p className="text-base sm:text-lg text-slate-500 leading-relaxed max-w-lg">
                {t("landing.heroSub")}
              </p>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto">
                <Button
                  size="lg"
                  onClick={handleGetStarted}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-7 h-12 rounded-xl shadow-lg shadow-blue-600/25 transition-all hover:shadow-blue-600/35 hover:-translate-y-0.5 w-full sm:w-auto cursor-pointer"
                >
                  {currentUser ? t("landing.goToDashboard") : t("landing.getStarted")}
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => scrollTo("how-it-works")}
                  className="text-slate-600 hover:text-slate-900 font-medium px-4 h-12 rounded-xl w-full sm:w-auto cursor-pointer"
                >
                  {t("landing.learnMore")}
                  <ChevronRight className="h-4 w-4 ml-0.5" />
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  Multimodal tensor input
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  Trilingual transformer embeddings
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  Neural dosage schedules
                </span>
              </div>
            </div>

            {/* Right */}
            <div className="order-1 lg:order-2 relative w-full flex justify-start lg:justify-center">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-blue-900/10 bg-[#EEF5FF] w-full max-w-lg lg:max-w-none flex items-center justify-center p-6 lg:p-8 h-72 sm:h-96 lg:h-[520px]">
                <div className="flex justify-center items-center w-full gap-4 lg:gap-6 h-full">
                  <img
                    src={onboarding1Img}
                    alt="PharmaVision app screen 1"
                    className="w-1/2 h-full object-contain rounded-2xl"
                  />
                  <img
                    src={onboarding2Img}
                    alt="PharmaVision app screen 2"
                    className="w-1/2 h-full object-contain rounded-2xl mt-8"
                  />
                </div>
              </div>

              <div className="absolute -bottom-5 -left-4 sm:-left-8 bg-white rounded-2xl shadow-xl shadow-slate-200/80 border border-slate-100 px-4 py-3 flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                  <Languages className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">Multilingual Support</p>
                  <p className="text-[11px] text-slate-500">English, Telugu, Tamil</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-20 sm:py-24 bg-slate-50/70">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="text-center mb-12 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">What PharmaVision does</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Everything you need, all in one place</h2>
            <p className="text-sm sm:text-base text-slate-500 max-w-xl mx-auto leading-relaxed">
              Designed to make medicine management simple for everyone, especially elderly users and people more comfortable in regional languages.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="bg-white border-slate-200/80 shadow-sm hover:shadow-md hover:border-blue-200/60 transition-all duration-200 rounded-2xl group"
                >
                  <CardContent className="p-6 space-y-4">
                    <div className="h-11 w-11 rounded-xl bg-blue-50 border border-blue-100/80 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-all duration-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-slate-900 text-sm leading-snug group-hover:text-blue-600 transition-colors">{feature.title}</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">{feature.description}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-20 sm:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="text-center mb-14 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">How it works</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Three simple steps</h2>
            <p className="text-sm sm:text-base text-slate-500 max-w-md mx-auto leading-relaxed">Getting medicine information has never been easier.</p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
            <div className="hidden md:block absolute top-10 left-[calc(16.67%+1.5rem)] right-[calc(16.67%+1.5rem)] h-px bg-gradient-to-r from-blue-200 via-blue-300 to-blue-200" />

            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="relative flex flex-col items-center text-center gap-4 px-4">
                  <div className="relative z-10 h-20 w-20 rounded-2xl bg-white border-2 border-blue-100 shadow-md shadow-blue-100/50 flex flex-col items-center justify-center gap-0.5">
                    <Icon className="h-7 w-7 text-blue-600" />
                    <span className="text-[10px] font-bold text-blue-400 tracking-wider">{step.number}</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-bold text-slate-900 text-base">{step.title}</h3>
                    <p className="text-sm text-slate-500 leading-relaxed max-w-xs mx-auto">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* MULTILINGUAL */}
      <section id="languages" className="py-20 sm:py-24 bg-[#EFF5FC]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="max-w-2xl mx-auto text-center space-y-8">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Accessibility first</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Medicine Information,{" "}
                <span className="text-blue-600">In Your Language.</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {languages.map((lang) => (
                <div
                  key={lang.label}
                  className={"flex items-center gap-2 px-5 py-2.5 rounded-full border font-semibold text-sm shadow-xs " + lang.color}
                >
                  <span className="text-base">{lang.script}</span>
                </div>
              ))}
            </div>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
              PharmaVision supports text, voice, and visual input making it accessible for elderly users and people who are more comfortable communicating in regional languages. Medicine information that was once hard to read on a label is now available in the language you speak at home.
            </p>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {["Photo", "Voice", "Text"].map((method) => (
                <span
                  key={method}
                  className="bg-white border border-slate-200 text-slate-700 text-xs font-medium px-4 py-2 rounded-full shadow-xs"
                >
                  {method}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-20 sm:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <div className="bg-blue-600 rounded-3xl px-8 sm:px-14 py-14 sm:py-16 text-center space-y-6 shadow-xl shadow-blue-600/20 relative overflow-hidden">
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
