import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Users, IndianRupee, Megaphone, LifeBuoy, Clock3, TrendingUp } from "lucide-react";
import { apiGet } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { DashboardOut } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function DashboardPage() {
    const { data, isLoading, error } = useQuery({
        queryKey: ["dashboard"],
        queryFn: () => apiGet<DashboardOut>("/dashboard"),
    });

    if (isLoading) return <div className="p-6 text-sm text-slate-400">Loading dashboard metrics...</div>;
    if (error || !data) {
        return <div className="p-6 text-sm text-rose-400">Could not load dashboard metrics.</div>;
    }

    const metrics = [
        { label: "Total Leads", value: data.total_leads, icon: Users, sub: `${data.won_count} won` },
        { label: "Revenue Won", value: formatInr(data.sales_won), icon: IndianRupee, sub: `${data.conversion_rate}% conversion` },
        { label: "Pending Callbacks", value: data.pending_callbacks, icon: Clock3, sub: "Due / scheduled" },
        { label: "Active Campaigns", value: data.active_campaigns, icon: Megaphone, sub: `${data.open_tickets} open tickets` },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold tracking-tight">Executive Overview</h2>
                <p className="text-sm text-slate-400">Live MongoDB Atlas pipeline, calling velocity, and lead sources.</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {metrics.map((m) => (
                    <Card key={m.label} className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
                                {m.label}
                                <m.icon className="h-4 w-4 text-cyan-400" />
                            </div>
                            <div className="mt-2 text-2xl font-bold">{m.value}</div>
                            <p className="mt-1 text-xs text-slate-400">{m.sub}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-2 border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-cyan-400" />
                            14-Day Lead Intake
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data.daily_leads}>
                                <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} />
                                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" }}
                                />
                                <Bar dataKey="count" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                            <LifeBuoy className="h-4 w-4 text-cyan-400" />
                            Source Performance
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {data.source_breakdown.map((s) => (
                            <div key={s.source} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                                <div>
                                    <div className="text-sm font-medium capitalize">{s.source}</div>
                                    <div className="text-xs text-slate-400">{s.leads} leads · {s.won} won</div>
                                </div>
                                <div className="text-sm font-semibold text-emerald-300">{formatInr(s.value)}</div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>

            <Card className="border-slate-800 bg-slate-900 text-slate-100">
                <CardHeader>
                    <CardTitle className="text-base">Recent Leads</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {data.recent_leads.map((lead) => (
                        <div key={lead.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm truncate">{lead.name}</span>
                                <Badge variant="outline" className="capitalize border-slate-700 text-slate-300">
                                    {lead.status}
                                </Badge>
                            </div>
                            <div className="text-xs text-cyan-300">{lead.phone}</div>
                            <div className="text-xs text-slate-400 line-clamp-1">{lead.requirement || "No requirement noted"}</div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>
    );
}
