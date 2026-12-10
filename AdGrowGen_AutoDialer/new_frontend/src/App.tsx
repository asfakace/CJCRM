import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
    Activity,
    Bot,
    LayoutDashboard,
    LifeBuoy,
    LogOut,
    Megaphone,
    PhoneCall,
    Shield,
    Users,
} from "lucide-react";
import { Toaster } from "sonner";
import { apiGet, apiV1Get } from "@/lib/api";
import { NAV_ITEMS } from "@/lib/nav";
import { endSession } from "@/lib/session";
import type { AuthUser, HealthStatus } from "@/types/api";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import CallingPage from "@/pages/CallingPage";
import LeadsPage from "@/pages/LeadsPage";
import AdsPage from "@/pages/AdsPage";
import AutomationPage from "@/pages/AutomationPage";
import SupportPage from "@/pages/SupportPage";
import TeamPage from "@/pages/TeamPage";

const NAV_ICONS: Record<string, typeof LayoutDashboard> = {
    "/": LayoutDashboard,
    "/calling": PhoneCall,
    "/leads": Users,
    "/ads": Megaphone,
    "/automation": Bot,
    "/support": LifeBuoy,
    "/team": Shield,
};

export default function App() {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [checkingAuth, setCheckingAuth] = useState(true);
    const location = useLocation();

    useEffect(() => {
        apiGet<AuthUser>("/auth/me")
            .then((u) => setUser(u))
            .catch(() => setUser(null))
            .finally(() => setCheckingAuth(false));
    }, []);

    const health = useQuery({
        queryKey: ["health"],
        queryFn: () => apiV1Get<HealthStatus>("/health"),
        refetchInterval: 30000,
        retry: 1,
    });

    if (checkingAuth) {
        return (
            <div className="min-h-screen bg-[#080A0E] text-[#9CA3AF] grid place-items-center text-sm">
                Connecting to AdGrowGen API...
            </div>
        );
    }

    if (!user) {
        return (
            <>
                <Toaster theme="dark" richColors position="top-right" />
                <LoginPage onSuccess={(u) => setUser(u)} />
            </>
        );
    }

    const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
    const currentNav = allowedNav.find((item) => item.path === location.pathname) ?? allowedNav[0];

    return (
        <div className="min-h-screen bg-[#080A0E] text-[#F9FAFB] flex flex-col md:flex-row">
            <Toaster theme="dark" richColors position="top-right" />

            <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-white/[0.06] bg-[#0A0D14] p-4 flex flex-col justify-between gap-6">
                <div className="space-y-6">
                    <div className="flex items-center gap-3 px-2 pt-1">
                        <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center emerald-glow">
                            <PhoneCall className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="font-bold tracking-tight text-[#F9FAFB]">AdGrowGen</div>
                            <div className="text-[11px] text-[#9CA3AF]">Auto-Dialer CRM</div>
                        </div>
                    </div>

                    <nav className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0">
                        {allowedNav.map((item) => {
                            const Icon = NAV_ICONS[item.path] ?? LayoutDashboard;
                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    end={item.path === "/"}
                                    className={({ isActive }) =>
                                        `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-all ${
                                            isActive
                                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                                : "text-slate-400 border border-transparent hover:text-white hover:bg-white/[0.04]"
                                        }`
                                    }
                                >
                                    <Icon className="h-4 w-4 shrink-0" />
                                    <span>{item.label}</span>
                                </NavLink>
                            );
                        })}
                    </nav>
                </div>

                <div className="space-y-3 border-t border-white/[0.06] pt-4">
                    <div className="rounded-xl border border-white/[0.06] bg-[#0F121C] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F9FAFB] truncate">{user.name}</span>
                            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-medium capitalize text-emerald-400">
                                {user.role}
                            </span>
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] truncate">{user.email}</div>
                    </div>

                    <button
                        type="button"
                        onClick={() => endSession("/")}
                        className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-[#9CA3AF] hover:text-white hover:bg-white/[0.07] transition-all"
                    >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                    </button>
                </div>
            </aside>

            <div className="flex-1 flex flex-col min-w-0">
                <header className="h-14 border-b border-white/[0.06] bg-[#080A0E]/80 backdrop-blur-md px-4 md:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
                    <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                        <span className="text-slate-500">Workspace</span>
                        <span className="text-slate-600">/</span>
                        <span className="font-semibold text-[#F9FAFB]">{currentNav?.label ?? "Overview"}</span>
                    </div>

                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
                            health.data?.status === "ok"
                                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                                : "border-white/[0.08] bg-white/[0.04] text-[#9CA3AF]"
                        }`}
                    >
                        <Activity className="h-3 w-3" />
                        {health.data?.status === "ok" ? `Atlas · ${health.data.db_name}` : "Checking API"}
                    </span>
                </header>

                <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
                    <Routes>
                        <Route path="/" element={<DashboardPage />} />
                        {user.role !== "support" && <Route path="/calling" element={<CallingPage />} />}
                        {user.role !== "support" && <Route path="/leads" element={<LeadsPage />} />}
                        {user.role === "admin" && <Route path="/ads" element={<AdsPage />} />}
                        {user.role === "admin" && <Route path="/automation" element={<AutomationPage />} />}
                        <Route path="/support" element={<SupportPage />} />
                        {user.role === "admin" && <Route path="/team" element={<TeamPage />} />}
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </main>
            </div>
        </div>
    );
}
