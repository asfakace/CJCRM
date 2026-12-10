import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone, PhoneCall, Play, SkipForward, CheckCircle2, Clock3, IndianRupee, Zap } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { CallLog, DialDispatchOut, Disposition, Lead, QueueOut } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const DISPOSITIONS: { value: Disposition; label: string }[] = [
    { value: "interested", label: "Interested (Qualified)" },
    { value: "callback", label: "Schedule Callback" },
    { value: "no_answer", label: "No Answer (Auto-retry +2h)" },
    { value: "won", label: "Deal Won" },
];

export default function CallingPage() {
    const qc = useQueryClient();
    const { data, isLoading } = useQuery({
        queryKey: ["calling-queue"],
        queryFn: () => apiGet<QueueOut>("/calling/queue"),
    });

    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [autoDial, setAutoDial] = useState(true);
    const [disposition, setDisposition] = useState<Disposition>("interested");
    const [notes, setNotes] = useState("");
    const [dealValue, setDealValue] = useState("");
    const [followUpAt, setFollowUpAt] = useState("");
    const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
    const [elapsedSec, setElapsedSec] = useState(0);
    const [lastDispatch, setLastDispatch] = useState<DialDispatchOut | null>(null);

    useEffect(() => {
        if (!callStartedAt) return;
        const id = window.setInterval(() => {
            setElapsedSec(Math.floor((Date.now() - callStartedAt) / 1000));
        }, 1000);
        return () => window.clearInterval(id);
    }, [callStartedAt]);

    const activeLead: Lead | undefined =
        data?.queue.find((l) => l.id === selectedId) || data?.queue[0];

    const dispatchMutation = useMutation({
        mutationFn: (leadId?: string) =>
            apiPost<DialDispatchOut>("/calling/dispatch", {
                lead_id: leadId ?? null,
                mode: autoDial ? "auto" : "manual",
            }),
        onSuccess: (res) => {
            setSelectedId(res.lead.id);
            setLastDispatch(res);
            setCallStartedAt(Date.now());
            setElapsedSec(0);
            toast.success(`Dispatched call for ${res.lead.name} (${res.lead.phone})`);
            qc.invalidateQueries({ queryKey: ["calling-queue"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to dispatch lead")),
    });

    const dispositionMutation = useMutation({
        mutationFn: () => {
            if (!activeLead) throw new Error("No active lead");
            return apiPost<CallLog>("/calling/dispositions", {
                lead_id: activeLead.id,
                disposition,
                notes,
                deal_value: disposition === "won" && dealValue ? Number(dealValue) : null,
                follow_up_at: disposition === "callback" && followUpAt ? new Date(followUpAt).toISOString() : null,
                duration_sec: elapsedSec,
            });
        },
        onSuccess: async () => {
            toast.success("Call disposition saved");
            setNotes("");
            setDealValue("");
            setFollowUpAt("");
            setCallStartedAt(null);
            setElapsedSec(0);
            setSelectedId(null);
            await qc.invalidateQueries({ queryKey: ["calling-queue"] });
            await qc.invalidateQueries({ queryKey: ["leads"] });
            await qc.invalidateQueries({ queryKey: ["dashboard"] });
            if (autoDial) {
                const refreshed = await apiGet<QueueOut>("/calling/queue");
                if (refreshed.queue.length > 0) {
                    dispatchMutation.mutate(refreshed.queue[0].id);
                }
            }
        },
        onError: (err) => toast.error(errorMessage(err, "Could not save disposition")),
    });

    if (isLoading) return <div className="p-6 text-sm text-[#9CA3AF]">Loading calling queue...</div>;

    const stats = data?.stats;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">Auto-Dialer Calling Desk</h1>
                    <p className="mt-1 text-sm text-[#9CA3AF]">
                        Speed-to-lead queue, dispatch tracking, and disposition logging.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setAutoDial((v) => !v)}
                        className={`rounded-xl border transition-all ${
                            autoDial
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/15"
                                : "border-white/[0.1] bg-white/[0.03] text-[#9CA3AF] hover:bg-white/[0.08]"
                        }`}
                    >
                        <Zap className="h-4 w-4 mr-1.5" />
                        Auto-Advance: {autoDial ? "ON" : "OFF"}
                    </Button>
                    <Button
                        type="button"
                        disabled={!data?.queue.length || dispatchMutation.isPending}
                        onClick={() => dispatchMutation.mutate(activeLead?.id)}
                        className="rounded-xl bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-slate-950 font-semibold emerald-glow transition-all"
                    >
                        <Play className="h-4 w-4 mr-1.5" />
                        Dispatch Next Call
                    </Button>
                </div>
            </div>

            {stats && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        { label: "Queue Size", value: stats.queue_size, icon: Clock3 },
                        { label: "Calls Today", value: stats.calls_today, icon: PhoneCall },
                        { label: "Deals Won Today", value: stats.won_today, icon: CheckCircle2 },
                        { label: "Won Value Today", value: formatInr(stats.won_value_today), icon: IndianRupee },
                    ].map((item) => (
                        <div
                            key={item.label}
                            className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 hover:bg-[#161B29] hover:border-white/[0.14] transition-all"
                        >
                            <div className="flex items-center justify-between text-xs font-medium text-[#9CA3AF]">
                                {item.label}
                                <item.icon className="h-4 w-4 text-emerald-400" />
                            </div>
                            <div className="mt-2 text-2xl font-bold tracking-tight text-white">{item.value}</div>
                        </div>
                    ))}
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Active Call Workspace</h2>
                        {callStartedAt && (
                            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-0.5 text-xs font-medium text-emerald-400">
                                Live Timer: {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}s
                            </span>
                        )}
                    </div>

                    {activeLead ? (
                        <>
                            <div className="rounded-xl border border-white/[0.08] bg-[#090C14] p-5 space-y-3">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <div className="text-lg font-bold tracking-tight text-[#F9FAFB]">{activeLead.name}</div>
                                        <div className="text-base font-semibold font-mono text-emerald-400">{activeLead.phone}</div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-xs capitalize text-[#9CA3AF]">
                                            {activeLead.source}
                                        </span>
                                        <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-0.5 text-xs capitalize text-cyan-400">
                                            {activeLead.status}
                                        </span>
                                    </div>
                                </div>
                                <p className="text-sm text-slate-300">{activeLead.requirement || "No requirement specified"}</p>
                                <div className="text-xs text-[#9CA3AF]">
                                    {activeLead.city && `${activeLead.city} · `}
                                    {activeLead.campaign && `Campaign: ${activeLead.campaign} · `}
                                    Calls logged: {activeLead.call_count}
                                </div>
                                <div className="pt-2 flex flex-wrap gap-2.5">
                                    <a
                                        href={`tel:${activeLead.phone.replace(/[^\d+]/g, "")}`}
                                        onClick={() => {
                                            if (!callStartedAt) setCallStartedAt(Date.now());
                                        }}
                                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2 text-sm font-semibold text-slate-950 emerald-glow transition-all"
                                    >
                                        <Phone className="h-4 w-4" />
                                        Dial via Device
                                    </a>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-200"
                                        onClick={() => dispatchMutation.mutate(activeLead.id)}
                                    >
                                        <SkipForward className="h-4 w-4 mr-1.5" />
                                        Log Dispatch &amp; Start Timer
                                    </Button>
                                </div>
                                {lastDispatch?.lead.id === activeLead.id && (
                                    <p className="text-xs text-emerald-400 pt-1">
                                        Dispatched ({lastDispatch.mode}) by {lastDispatch.dispatched_by} · {lastDispatch.tel_uri}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-[#9CA3AF]">Disposition</Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {DISPOSITIONS.map((d) => (
                                            <button
                                                key={d.value}
                                                type="button"
                                                onClick={() => setDisposition(d.value)}
                                                className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all ${
                                                    disposition === d.value
                                                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 font-medium"
                                                        : "border-white/[0.08] bg-[#090C14] text-[#9CA3AF] hover:border-white/[0.14] hover:text-white"
                                                }`}
                                            >
                                                {d.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {disposition === "won" && (
                                    <div className="space-y-1.5">
                                        <Label htmlFor="deal-value" className="text-xs font-medium text-[#9CA3AF]">
                                            Deal Value (INR ₹)
                                        </Label>
                                        <Input
                                            id="deal-value"
                                            type="number"
                                            min={1}
                                            placeholder="e.g. 125000"
                                            value={dealValue}
                                            onChange={(e) => setDealValue(e.target.value)}
                                            className="rounded-xl bg-[#090C14] border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                        />
                                    </div>
                                )}

                                {disposition === "callback" && (
                                    <div className="space-y-1.5">
                                        <Label htmlFor="follow-up-at" className="text-xs font-medium text-[#9CA3AF]">
                                            Callback Date &amp; Time
                                        </Label>
                                        <Input
                                            id="follow-up-at"
                                            type="datetime-local"
                                            value={followUpAt}
                                            onChange={(e) => setFollowUpAt(e.target.value)}
                                            className="rounded-xl bg-[#090C14] border-white/[0.1] text-[#F9FAFB] focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                        />
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <Label htmlFor="call-notes" className="text-xs font-medium text-[#9CA3AF]">
                                        Call Notes
                                    </Label>
                                    <Textarea
                                        id="call-notes"
                                        rows={3}
                                        placeholder="Summary of customer conversation..."
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        className="rounded-xl bg-[#090C14] border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                    />
                                </div>

                                <Button
                                    type="button"
                                    disabled={dispositionMutation.isPending}
                                    onClick={() => dispositionMutation.mutate()}
                                    className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-slate-950 font-semibold emerald-glow transition-all"
                                >
                                    {dispositionMutation.isPending
                                        ? "Saving..."
                                        : autoDial
                                        ? "Save Disposition & Auto-Dial Next"
                                        : "Save Disposition"}
                                </Button>
                            </div>
                        </>
                    ) : (
                        <div className="py-12 text-center text-sm text-[#9CA3AF]">
                            Queue is clear! Add or import leads in Leads CRM to dial.
                        </div>
                    )}
                </div>

                <div className="lg:col-span-5 space-y-6">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 space-y-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">
                            Due Queue ({data?.queue.length ?? 0})
                        </h2>
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {data?.queue.map((lead) => (
                                <button
                                    key={lead.id}
                                    type="button"
                                    onClick={() => setSelectedId(lead.id)}
                                    className={`w-full text-left rounded-xl border p-3 transition-all ${
                                        activeLead?.id === lead.id
                                            ? "border-emerald-500/40 bg-emerald-500/10"
                                            : "border-white/[0.06] bg-[#121622] hover:bg-[#161B29] hover:border-white/[0.12]"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium text-sm text-[#F9FAFB]">{lead.name}</span>
                                        <span className="text-xs font-mono text-emerald-400">{lead.phone}</span>
                                    </div>
                                    <div className="text-xs text-[#9CA3AF] mt-1 truncate">
                                        {lead.requirement || lead.source}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 space-y-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Recent Call Logs</h2>
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {data?.recent_calls.map((c) => (
                                <div
                                    key={c.id}
                                    className="rounded-xl border border-white/[0.06] bg-[#121622] p-3 text-xs space-y-1"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold text-[#F9FAFB]">{c.lead_name}</span>
                                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 capitalize text-[#9CA3AF]">
                                            {c.disposition}
                                        </span>
                                    </div>
                                    <div className="text-[#9CA3AF]">
                                        {c.notes || "No notes"} · {c.duration_sec}s
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
