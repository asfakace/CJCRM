import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PhoneCall, ShieldCheck, Activity } from "lucide-react";
import { apiPost, apiV1Get, errorMessage } from "@/lib/api";
import { beginSession } from "@/lib/session";
import type { AuthUser, HealthStatus } from "@/types/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const DEMO_ACCOUNTS = [
    { label: "Admin", email: "admin@adgrowgen.com", password: "Admin@123", role: "Full access" },
    { label: "Sales", email: "sales@adgrowgen.com", password: "Sales@123", role: "Dialer + CRM" },
    { label: "Support", email: "support@adgrowgen.com", password: "Support@123", role: "Tickets + AI Voice" },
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
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
            <div className="w-full max-w-md space-y-4">
                <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center">
                            <PhoneCall className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight">AdGrowGen</h1>
                            <p className="text-xs text-slate-400">Auto-Dialer &amp; Growth CRM</p>
                        </div>
                    </div>
                    <Badge
                        variant="outline"
                        className={
                            health.data?.status === "ok"
                                ? "border-emerald-500/40 text-emerald-300 bg-emerald-950/40"
                                : "border-amber-500/40 text-amber-300 bg-amber-950/40"
                        }
                    >
                        <Activity className="h-3 w-3 mr-1" />
                        {health.data?.status === "ok" ? `Atlas: ${health.data.db_name}` : "Checking API..."}
                    </Badge>
                </div>

                <Card className="border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <CardTitle>Sign in to workspace</CardTitle>
                        <CardDescription className="text-slate-400">
                            Use your AdGrowGen credentials or pick a demo role below.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="bg-slate-950 border-slate-700"
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="password">Password</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="bg-slate-950 border-slate-700"
                                    required
                                />
                            </div>
                            {error && (
                                <p className="rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-sm text-rose-300">
                                    {error}
                                </p>
                            )}
                            <Button
                                type="submit"
                                disabled={busy}
                                className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold"
                            >
                                {busy ? "Signing in..." : "Sign in"}
                            </Button>
                        </form>

                        <div className="mt-6 pt-4 border-t border-slate-800 space-y-2">
                            <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                                Quick-fill demo credentials
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                                {DEMO_ACCOUNTS.map((acc) => (
                                    <button
                                        key={acc.email}
                                        type="button"
                                        onClick={() => {
                                            setEmail(acc.email);
                                            setPassword(acc.password);
                                        }}
                                        className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-left hover:border-cyan-500/50 transition"
                                    >
                                        <div className="text-xs font-semibold text-slate-200">{acc.label}</div>
                                        <div className="text-[11px] text-slate-400 truncate">{acc.role}</div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
