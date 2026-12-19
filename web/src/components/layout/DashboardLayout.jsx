import React, { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Bell,
  ShieldCheck,
  LogOut,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getCachedProfilePic, cacheProfilePic } from "@/services/profileCacheService";
import SettingsDialog from "./SettingsDialog";

export default function DashboardLayout() {
  const { currentUser, logout } = useAuth();
  const { t } = useLanguage();

  const NAV_LINKS = [
    { name: t("dashboard.overview"), to: "/dashboard", icon: LayoutDashboard, desc: "Dashboard & Summary" },
    { name: t("nav.medicines"), to: "/medicines", icon: Package, desc: "Manage inventory" },
    { name: t("nav.reminders"), to: "/reminders", icon: Bell, desc: "Scheduled alerts" },
    { name: t("nav.counterfeitDetector"), to: "/counterfeit-detector", icon: ShieldCheck, desc: "Packaging AI Verification" },
  ];
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [avatarSrc, setAvatarSrc] = useState(
    () => getCachedProfilePic(currentUser?.uid, currentUser?.photoURL) || currentUser?.photoURL || ""
  );

  useEffect(() => {
    let active = true;
    const uid = currentUser?.uid;
    const photoURL = currentUser?.photoURL;

    if (!uid || !photoURL) {
      setAvatarSrc("");
      return;
    }

    const cached = getCachedProfilePic(uid, photoURL);
    if (cached) {
      setAvatarSrc(cached);
      return;
    }

    setAvatarSrc(photoURL);
    cacheProfilePic(uid, photoURL).then((resolvedSrc) => {
      if (active && resolvedSrc) {
        setAvatarSrc(resolvedSrc);
      }
    });

    return () => {
      active = false;
    };
  }, [currentUser?.uid, currentUser?.photoURL]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const userDisplayName =
    currentUser?.displayName || currentUser?.email?.split("@")[0] || "User";
  const userEmail = currentUser?.email || "user@pharmavision.app";
  const userInitials = (userDisplayName || "PV")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  const SidebarContent = ({ collapsed }) => (
    <div className="flex flex-col h-full">
      {/* Sidebar Header */}
      <div className={`flex items-center h-16 px-4 border-b border-slate-200/80 shrink-0 ${collapsed ? "justify-center" : "justify-between"}`}>
        {!collapsed && (
          <NavLink to="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/images/app_logo.png"
              alt="PharmaVision"
              className="h-8 w-8 object-contain rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate leading-none">PharmaVision</p>
              <p className="text-[10px] text-slate-500 truncate leading-tight mt-0.5">Medicine Manager</p>
            </div>
          </NavLink>
        )}
        {collapsed && (
          <NavLink to="/dashboard">
            <img src="/assets/images/app_logo.png" alt="PharmaVision" className="h-8 w-8 object-contain rounded-lg" />
          </NavLink>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/dashboard"}
              onClick={() => setMobileSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative ${
                  isActive
                    ? "bg-blue-600 text-white shadow-md shadow-blue-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? "text-white" : "text-slate-500 group-hover:text-slate-700"}`} style={{ height: "18px", width: "18px" }} />
                  {!collapsed && (
                    <div className="min-w-0">
                      <p className={`leading-none font-semibold ${isActive ? "text-white" : ""}`}>{item.name}</p>
                      {!isActive && <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{item.desc}</p>}
                    </div>
                  )}
                  {/* Tooltip for collapsed state */}
                  {collapsed && (
                    <div className="absolute left-full ml-2 z-50 bg-slate-900 text-white text-xs px-2.5 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-lg">
                      {item.name}
                      <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
                    </div>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Collapse Toggle (Desktop only) */}
      <div className="hidden lg:flex px-3 pb-4 mt-auto">
        <button
          onClick={() => setSidebarCollapsed(!collapsed)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors font-medium"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex font-sans selection:bg-blue-100 selection:text-blue-900">

      {/* ─── Desktop Sidebar ─────────────────────────────── */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200 shrink-0 transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? "w-[72px]" : "w-[220px]"
        } sticky top-0 h-screen`}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* ─── Mobile Sidebar Overlay ──────────────────────── */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 left-0 h-full z-50 w-[220px] bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ease-in-out lg:hidden ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent collapsed={false} />
      </aside>

      {/* ─── Main content area ───────────────────────────── */}
      <div className="flex flex-col flex-1 min-w-0">

        {/* ─── Top Navbar ──────────────────────────────── */}
        <header className="sticky top-0 z-30 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">

            {/* Left: Mobile hamburger + Brand (mobile only since sidebar is hidden) */}
            <div className="flex items-center gap-3">
              {/* Mobile hamburger */}
              <button
                className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                onClick={() => setMobileSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Brand (visible on mobile since sidebar is hidden) */}
              <NavLink to="/dashboard" className="flex items-center gap-2.5 lg:hidden">
                <img
                  src="/assets/images/app_logo.png"
                  alt="PharmaVision"
                  className="h-8 w-8 object-contain rounded-lg"
                />
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900 text-base">PharmaVision</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-semibold bg-blue-50 text-blue-700 border-blue-200">
                    Web
                  </Badge>
                </div>
              </NavLink>

              {/* On desktop, show the page title area */}
              <div className="hidden lg:block">
                <Badge variant="secondary" className="text-[10px] px-2 py-1 font-semibold bg-blue-50 text-blue-700 border-blue-200">
                  Web Dashboard
                </Badge>
              </div>
            </div>

            {/* Right: User Profile Dropdown */}
            <div className="flex items-center gap-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2.5 p-1 pl-2 pr-3 rounded-full hover:bg-slate-100/80 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 border border-slate-200/80 bg-white cursor-pointer">
                    <Avatar className="h-7 w-7">
                      {avatarSrc && (
                        <AvatarImage src={avatarSrc} alt={userDisplayName} />
                      )}
                      <AvatarFallback className="bg-blue-100 text-blue-700 text-xs font-bold">{userInitials}</AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-semibold text-slate-700 hidden sm:inline-block max-w-[140px] truncate">
                      {userDisplayName}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <p className="font-semibold text-slate-900 text-sm truncate">{userDisplayName}</p>
                    <p className="font-normal text-xs text-slate-500 truncate">{userEmail}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => setSettingsOpen(true)}
                    className="font-medium cursor-pointer"
                  >
                    <Settings className="h-4 w-4 mr-2 text-slate-500" />
                    <span>{t("settings.title")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={handleLogout}
                    className="text-red-600 focus:text-red-600 focus:bg-red-50 font-medium cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 mr-2 text-red-500" />
                    <span>{t("nav.logout")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <div className="px-2 py-1.5 text-center text-[11px] font-medium text-slate-400">
                    v-1.0.0
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

          </div>
        </header>

        {/* ─── Page Content ────────────────────────────── */}
        <main className="flex-1 p-4 sm:p-6 xl:p-8 overflow-auto">
          <Outlet />
        </main>

        {/* ─── Footer ──────────────────────────────────── */}
        <footer className="border-t border-slate-200/80 bg-white/70 py-3 text-xs text-slate-400">
          <div className="px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>&copy; {new Date().getFullYear()} PharmaVision. All rights reserved.</p>
            <span>Deep Learning Pharmaceutical Intelligence Platform</span>
          </div>
        </footer>

      </div>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}