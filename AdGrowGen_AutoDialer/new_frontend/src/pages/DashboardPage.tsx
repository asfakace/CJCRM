import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Users, IndianRupee, Megaphone, Clock3, TrendingUp, Layers } from "lucide-react";
import { apiGet } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { DashboardOut, LeadStatus } from "@/types/api";

const STATUS_BADGE: Record<LeadStatus, string> = {
    new: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    contacted: "bg-slate-500/15 text-slate-300 border-white/[0.1]",
    qualified: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    won: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    lost: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

export default function DashboardPage() {
    const { data, isLoading, error } = useQuery({
        queryKey: ["dashboard"],
        queryFn: () => apiGet<DashboardOut>("/dashboard"),
    });

    if (isLoading) return <div className="p-6 text-sm text-[#9CA3AF]">Loading dashboard metrics...</div>;
    if (error || !data) {
        return <div className="p-6 text-sm text-rose-400">Could not load dashboard metrics.</div>;
    }

    const metrics = [
        {
            label: "Total Leads",
            value: data.total_leads.toLocaleString("en-IN"),
            badge: `${data.won_count} won`,
            icon: Users,
        },
        {
            label: "Revenue Won",
            value: formatInr(data.sales_won),
            badge: `${data.conversion_rate}% conv.`,
            icon: IndianRupee,
        },
        {
            label: "Pending Callbacks",
            value: data.pending_callbacks.toLocaleString("en-IN"),
            badge: "Scheduled",
            icon: Clock3,
        },
        {
            label: "Active Campaigns",
            value: data.active_campaigns.toLocaleString("en-IN"),
            badge: `${data.open_tickets} open tickets`,
            icon: Megaphone,
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">Executive Overview</h1>
                    <p className="mt-1 text-sm text-[#9CA3AF]">
                        Live MongoDB Atlas pipeline velocity, conversion yield, and acquisition channels.
                    </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-400">
                    Real-time telemetry
                </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {metrics.map((m) => (
                    <div
                        key={m.label}
                        className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 hover:bg-[#161B29] hover:border-white/[0.14] transition-all"
                    >
                        <div className="flex items-center justify-between text-xs font-medium text-[#9CA3AF]">
                            <span>{m.label}</span>
                            <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-emerald-400">
                                <m.icon className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="mt-3 flex items-baseline justify-between gap-2">
                            <span className="text-2xl font-bold tracking-tight text-white">{m.value}</span>
                            <span className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full text-xs font-medium">
                                {m.badge}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6">
                    <div className="mb-5 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                                <TrendingUp className="h-4 w-4 text-emerald-400" />
                                14-Day Lead Intake
                            </h2>
                            <p className="text-xs text-[#9CA3AF] mt-0.5">Daily inbound lead volume across connected channels</p>
                        </div>
                        <span className="rounded-full bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-0.5 text-[11px] font-medium text-cyan-400">
                            14D Window
                        </span>
                    </div>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data.daily_leads}>
                                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fill: "#9CA3AF", fontSize: 11 }}
                                    axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                                    tickLine={false}
                                    tickFormatter={(v: string) => v.slice(5)}
                                />
                                <YAxis
                                    tick={{ fill: "#9CA3AF", fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                    allowDecimals={false}
                                />
                                <Tooltip
                                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                                    contentStyle={{
                                        backgroundColor: "#090C14",
                                        borderColor: "rgba(255,255,255,0.1)",
                                        borderRadius: "0.75rem",
                                        color: "#F9FAFB",
                                        fontSize: "12px",
                                    }}
                                />
                                <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 flex flex-col">
                    <div className="mb-4">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                            <Layers className="h-4 w-4 text-cyan-400" />
                            Source Performance
                        </h2>
                        <p className="text-xs text-[#9CA3AF] mt-0.5">Attributed revenue by acquisition source</p>
                    </div>
                    <div className="space-y-2.5 flex-1">
                        {data.source_breakdown.map((s) => (
                            <div
                                key={s.source}
                                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#121622] px-3.5 py-3 hover:bg-[#161B29] hover:border-white/[0.12] transition-all"
                            >
                                <div>
                                    <div className="text-sm font-semibold capitalize text-[#F9FAFB]">{s.source}</div>
                                    <div className="text-xs text-[#9CA3AF]">
                                        {s.leads} leads · <span className="text-cyan-400">{s.won} won</span>
                                    </div>
                                </div>
                                <div className="text-sm font-semibold text-emerald-400">{formatInr(s.value)}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Recent Leads</h2>
                        <p className="text-xs text-[#9CA3AF]">Latest inbound prospects entering the dialer pipeline</p>
                    </div>
                    <span className="text-xs text-[#9CA3AF]">{data.recent_leads.length} shown</span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-slate-500">
                                <th className="px-6 py-3 font-medium">Lead</th>
                                <th className="px-6 py-3 font-medium">Phone</th>
                                <th className="px-6 py-3 font-medium">Source</th>
                                <th className="px-6 py-3 font-medium">Requirement</th>
                                <th className="px-6 py-3 font-medium text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                            {data.recent_leads.map((lead) => (
                                <tr key={lead.id} className="hover:bg-white/[0.02] transition-colors">
                                    <td className="px-6 py-3.5 font-medium text-[#F9FAFB] whitespace-nowrap">
                                        {lead.name}
                                    </td>
                                    <td className="px-6 py-3.5 text-xs font-mono text-emerald-400 whitespace-nowrap">
                                        {lead.phone}
                                    </td>
                                    <td className="px-6 py-3.5 whitespace-nowrap">
                                        <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-xs capitalize text-[#9CA3AF]">
                                            {lead.source}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3.5 text-xs text-[#9CA3AF] max-w-xs truncate">
                                        {lead.requirement || "—"}
                                    </td>
                                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                                        <span
                                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                                                STATUS_BADGE[lead.status]
                                            }`}
                                        >
                                            {lead.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
