import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PhoneCall, ShieldCheck, Activity, ArrowRight } from "lucide-react";
import { apiPost, apiV1Get, errorMessage } from "@/lib/api";
import { beginSession } from "@/lib/session";
import type { AuthUser, HealthStatus } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
    { label: "Admin", email: "admin@adgrowgen.com", password: "Admin@123", role: "Full access" },
    { label: "Sales", email: "sales@adgrowgen.com", password: "Sales@123", role: "Dialer + CRM" },
    { label: "Support", email: "support@adgrowgen.com", password: "Support@123", role: "Tickets + AI" },
];

export default function LoginPage({ onSuccess }: { onSuccess: (user: AuthUser) => void }) {
    const [email, setEmail] = useState("admin@adgrowgen.com");
    const [password, setPassword] = useState("Admin@123");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const health = useQuery({
        queryKey: ["health"],
        queryFn: () => apiV1Get<HealthStatus>("/health"),
        retry: 1,
    });

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            const user = await apiPost<AuthUser>("/auth/login", { email, password });
            beginSession();
            onSuccess(user);
        } catch (err) {
            setError(errorMessage(err, "Unable to sign in"));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="min-h-screen bg-[#080A0E] text-[#F9FAFB] flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.09),transparent_55%)]">
            <div className="w-full max-w-md space-y-5">
                <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center emerald-glow">
                            <PhoneCall className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight text-[#F9FAFB]">AdGrowGen</h1>
                            <p className="text-xs text-[#9CA3AF]">Auto-Dialer &amp; Growth CRM</p>
                        </div>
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
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C]/95 backdrop-blur-xl p-6 sm:p-7 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)]">
                    <div className="mb-6">
                        <h2 className="text-xl font-bold tracking-tight text-[#F9FAFB]">Sign in to workspace</h2>
                        <p className="mt-1 text-sm text-[#9CA3AF]">
                            Enter your credentials or select a demo workspace role.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="email" className="text-xs font-medium text-[#9CA3AF]">
                                Work Email
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="admin@adgrowgen.com"
                                className="h-10 rounded-xl bg-[#090C14] border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                required
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="password" className="text-xs font-medium text-[#9CA3AF]">
                                Password
                            </Label>
                            <Input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="h-10 rounded-xl bg-[#090C14] border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                required
                            />
                        </div>

                        {error && (
                            <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                                {error}
                            </p>
                        )}

                        <Button
                            type="submit"
                            disabled={busy}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-slate-950 font-semibold emerald-glow transition-all"
                        >
                            <span>{busy ? "Signing in..." : "Sign in"}</span>
                            {!busy && <ArrowRight className="h-4 w-4 ml-1.5" />}
                        </Button>
                    </form>

                    <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
                        <p className="text-xs font-medium text-[#9CA3AF] flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                            Quick-fill demo roles
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                            {DEMO_ACCOUNTS.map((acc) => {
                                const active = email === acc.email;
                                return (
                                    <button
                                        key={acc.email}
                                        type="button"
                                        onClick={() => {
                                            setEmail(acc.email);
                                            setPassword(acc.password);
                                        }}
                                        className={`rounded-xl border p-2.5 text-left transition-all ${
                                            active
                                                ? "border-emerald-500/40 bg-emerald-500/10"
                                                : "border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/[0.14]"
                                        }`}
                                    >
                                        <div className="text-xs font-semibold text-[#F9FAFB]">{acc.label}</div>
                                        <div className="text-[11px] text-[#9CA3AF] truncate">{acc.role}</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
