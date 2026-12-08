import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone, PhoneCall, Play, SkipForward, CheckCircle2, Clock3, IndianRupee, Zap } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { CallLog, DialDispatchOut, Disposition, Lead, QueueOut } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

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

    if (isLoading) return <div className="p-6 text-sm text-slate-400">Loading calling queue...</div>;

    const stats = data?.stats;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight">Auto-Dialer Calling Desk</h2>
                    <p className="text-sm text-slate-400">Speed-to-lead queue, dispatch tracking, and disposition logging.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setAutoDial((v) => !v)}
                        className={autoDial ? "border-cyan-500 text-cyan-300 bg-cyan-950/30" : "border-slate-700 text-slate-300"}
                    >
                        <Zap className="h-4 w-4 mr-1.5" />
                        Auto-Advance: {autoDial ? "ON" : "OFF"}
                    </Button>
                    <Button
                        type="button"
                        disabled={!data?.queue.length || dispatchMutation.isPending}
                        onClick={() => dispatchMutation.mutate(activeLead?.id)}
                        className="bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold"
                    >
                        <Play className="h-4 w-4 mr-1.5" />
                        Dispatch Next Call
                    </Button>
                </div>
            </div>

            {stats && (
                <div className="grid gap-4 sm:grid-cols-4">
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardContent className="pt-5">
                            <div className="text-xs text-slate-400 flex justify-between">Queue Size <Clock3 className="h-4 w-4 text-cyan-400" /></div>
                            <div className="text-2xl font-bold mt-1">{stats.queue_size}</div>
                        </CardContent>
                    </Card>
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardContent className="pt-5">
                            <div className="text-xs text-slate-400 flex justify-between">Calls Today <PhoneCall className="h-4 w-4 text-cyan-400" /></div>
                            <div className="text-2xl font-bold mt-1">{stats.calls_today}</div>
                        </CardContent>
                    </Card>
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardContent className="pt-5">
                            <div className="text-xs text-slate-400 flex justify-between">Deals Won Today <CheckCircle2 className="h-4 w-4 text-emerald-400" /></div>
                            <div className="text-2xl font-bold mt-1">{stats.won_today}</div>
                        </CardContent>
                    </Card>
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardContent className="pt-5">
                            <div className="text-xs text-slate-400 flex justify-between">Won Value Today <IndianRupee className="h-4 w-4 text-emerald-400" /></div>
                            <div className="text-2xl font-bold mt-1">{formatInr(stats.won_value_today)}</div>
                        </CardContent>
                    </Card>
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7 border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">Active Call Workspace</CardTitle>
                        {callStartedAt && (
                            <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
                                Live Timer: {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}s
                            </Badge>
                        )}
                    </CardHeader>
                    <CardContent className="space-y-5">
                        {activeLead ? (
                            <>
                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <div className="text-lg font-bold">{activeLead.name}</div>
                                            <div className="text-base font-semibold text-cyan-300">{activeLead.phone}</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className="capitalize border-slate-700">{activeLead.source}</Badge>
                                            <Badge variant="outline" className="capitalize border-slate-700">{activeLead.status}</Badge>
                                        </div>
                                    </div>
                                    <p className="text-sm text-slate-300">{activeLead.requirement || "No requirement specified"}</p>
                                    <div className="text-xs text-slate-400">
                                        {activeLead.city && `${activeLead.city} · `}
                                        {activeLead.campaign && `Campaign: ${activeLead.campaign} · `}
                                        Calls logged: {activeLead.call_count}
                                    </div>
                                    <div className="pt-2 flex flex-wrap gap-2">
                                        <a
                                            href={`tel:${activeLead.phone.replace(/[^\d+]/g, "")}`}
                                            onClick={() => {
                                                if (!callStartedAt) setCallStartedAt(Date.now());
                                            }}
                                            className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-300"
                                        >
                                            <Phone className="h-4 w-4" />
                                            Dial via Device (`tel:`)
                                        </a>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="border-slate-700"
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

                                <div className="space-y-3">
                                    <div className="space-y-1.5">
                                        <Label>Disposition</Label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {DISPOSITIONS.map((d) => (
                                                <button
                                                    key={d.value}
                                                    type="button"
                                                    onClick={() => setDisposition(d.value)}
                                                    className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                                                        disposition === d.value
                                                            ? "border-cyan-400 bg-cyan-950/50 text-cyan-200 font-medium"
                                                            : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700"
                                                    }`}
                                                >
                                                    {d.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {disposition === "won" && (
                                        <div className="space-y-1.5">
                                            <Label htmlFor="deal-value">Deal Value (INR ₹)</Label>
                                            <Input
                                                id="deal-value"
                                                type="number"
                                                min={1}
                                                placeholder="e.g. 125000"
                                                value={dealValue}
                                                onChange={(e) => setDealValue(e.target.value)}
                                                className="bg-slate-950 border-slate-700"
                                            />
                                        </div>
                                    )}

                                    {disposition === "callback" && (
                                        <div className="space-y-1.5">
                                            <Label htmlFor="follow-up-at">Callback Date &amp; Time</Label>
                                            <Input
                                                id="follow-up-at"
                                                type="datetime-local"
                                                value={followUpAt}
                                                onChange={(e) => setFollowUpAt(e.target.value)}
                                                className="bg-slate-950 border-slate-700"
                                            />
                                        </div>
                                    )}

                                    <div className="space-y-1.5">
                                        <Label htmlFor="call-notes">Call Notes</Label>
                                        <Textarea
                                            id="call-notes"
                                            rows={3}
                                            placeholder="Summary of customer conversation..."
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            className="bg-slate-950 border-slate-700"
                                        />
                                    </div>

                                    <Button
                                        type="button"
                                        disabled={dispositionMutation.isPending}
                                        onClick={() => dispositionMutation.mutate()}
                                        className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold"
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
                            <div className="py-12 text-center text-sm text-slate-400">
                                Queue is clear! Add or import leads in Leads CRM to dial.
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="lg:col-span-5 space-y-6">
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader>
                            <CardTitle className="text-base">Due Queue ({data?.queue.length ?? 0})</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 max-h-72 overflow-y-auto">
                            {data?.queue.map((lead) => (
                                <button
                                    key={lead.id}
                                    type="button"
                                    onClick={() => setSelectedId(lead.id)}
                                    className={`w-full text-left rounded-lg border p-3 transition ${
                                        activeLead?.id === lead.id
                                            ? "border-cyan-500 bg-cyan-950/30"
                                            : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-sm">{lead.name}</span>
                                        <span className="text-xs text-cyan-300">{lead.phone}</span>
                                    </div>
                                    <div className="text-xs text-slate-400 mt-1 truncate">
                                        {lead.requirement || lead.source}
                                    </div>
                                </button>
                            ))}
                        </CardContent>
                    </Card>

                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader>
                            <CardTitle className="text-base">Recent Call Logs</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 max-h-64 overflow-y-auto">
                            {data?.recent_calls.map((c) => (
                                <div key={c.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs space-y-1">
                                    <div className="flex justify-between">
                                        <span className="font-semibold text-slate-200">{c.lead_name}</span>
                                        <Badge variant="outline" className="capitalize border-slate-700 text-slate-300">{c.disposition}</Badge>
                                    </div>
                                    <div className="text-slate-400">{c.notes || "No notes"} · {c.duration_sec}s</div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
