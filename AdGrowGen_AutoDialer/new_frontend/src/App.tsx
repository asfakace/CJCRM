import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LogOut, PhoneCall, Activity } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function App() {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [checkingAuth, setCheckingAuth] = useState(true);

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
            <div className="min-h-screen bg-slate-950 text-slate-300 grid place-items-center text-sm">
                Connecting to AdGrowGen API...
            </div>
        );
    }

    if (!user) {
        return (
            <>
                <Toaster richColors position="top-right" />
                <LoginPage onSuccess={(u) => setUser(u)} />
            </>
        );
    }

    const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
            <Toaster richColors position="top-right" />
            <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-900/70 p-4 flex flex-col justify-between gap-6">
                <div className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                        <div className="h-9 w-9 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center">
                            <PhoneCall className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="font-bold tracking-tight">AdGrowGen</div>
                            <div className="text-[11px] text-slate-400">Auto-Dialer CRM</div>
                        </div>
                    </div>

                    <nav className="flex md:flex-col gap-1 overflow-x-auto">
                        {allowedNav.map((item) => (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === "/"}
                                className={({ isActive }) =>
                                    `rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                                        isActive
                                            ? "bg-cyan-400 text-slate-950 font-semibold"
                                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                                    }`
                                }
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>
                </div>

                <div className="space-y-3 border-t border-slate-800 pt-4">
                    <Badge
                        variant="outline"
                        className={
                            health.data?.status === "ok"
                                ? "w-full justify-center border-emerald-500/40 text-emerald-300 bg-emerald-950/30"
                                : "w-full justify-center border-amber-500/40 text-amber-300 bg-amber-950/30"
                        }
                    >
                        <Activity className="h-3 w-3 mr-1.5" />
                        {health.data?.status === "ok" ? `Atlas: ${health.data.db_name}` : "API Checking"}
                    </Badge>

                    <div className="px-1">
                        <div className="text-sm font-medium truncate">{user.name}</div>
                        <div className="text-xs text-slate-400 capitalize">{user.role} · {user.email}</div>
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        className="w-full border-slate-700 text-slate-200 hover:bg-slate-800"
                        onClick={() => endSession("/")}
                    >
                        <LogOut className="h-4 w-4 mr-2" /> Sign out
                    </Button>
                </div>
            </aside>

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
    );
}
