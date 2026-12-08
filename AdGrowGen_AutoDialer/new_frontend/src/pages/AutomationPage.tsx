import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
import type { AutomationChannel, AutomationRule, DispatchLog } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export default function AutomationPage() {
    const qc = useQueryClient();
    const { data: rules = [] } = useQuery({
        queryKey: ["automation-rules"],
        queryFn: () => apiGet<AutomationRule[]>("/automation/rules"),
    });
    const { data: logs = [] } = useQuery({
        queryKey: ["automation-logs"],
        queryFn: () => apiGet<DispatchLog[]>("/automation/logs"),
    });

    const [name, setName] = useState("");
    const [channel, setChannel] = useState<AutomationChannel>("whatsapp");
    const [subject, setSubject] = useState("");
    const [template, setTemplate] = useState("Hi {{name}}, thanks for your enquiry about {{requirement}}! Our team will reach you on {{phone}}.");

    const createRule = useMutation({
        mutationFn: () => apiPost<AutomationRule>("/automation/rules", { name, channel, subject, template, sources: [], enabled: true }),
        onSuccess: () => {
            toast.success("Automation rule created");
            setName("");
            setSubject("");
            qc.invalidateQueries({ queryKey: ["automation-rules"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to create rule")),
    });

    const toggleRule = useMutation({
        mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
            apiPatch<AutomationRule>(`/automation/rules/${id}/toggle`, { enabled }),
        onSuccess: () => qc.invalidateQueries({ queryKey: ["automation-rules"] }),
    });

    const testRule = useMutation({
        mutationFn: (id: string) => apiPost<DispatchLog>(`/automation/rules/${id}/test`, {}),
        onSuccess: (log) => {
            toast.success(`Test ${log.status}: ${log.detail}`);
            qc.invalidateQueries({ queryKey: ["automation-logs"] });
            qc.invalidateQueries({ queryKey: ["automation-rules"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Test dispatch failed")),
    });

    const archiveRule = useMutation({
        mutationFn: (id: string) => apiDelete(`/automation/rules/${id}`),
        onSuccess: () => {
            toast.success("Rule archived");
            qc.invalidateQueries({ queryKey: ["automation-rules"] });
        },
    });

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold tracking-tight">WhatsApp &amp; Email Automation</h2>
                <p className="text-sm text-slate-400">Instant auto-responders triggered on new lead intake.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-5 border-slate-800 bg-slate-900 text-slate-100 h-fit">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2"><Bot className="h-4 w-4 text-cyan-400" /> New Automation Rule</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                createRule.mutate();
                            }}
                            className="space-y-3"
                        >
                            <div>
                                <Label>Rule Name</Label>
                                <Input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" placeholder="Instant WhatsApp Follow-up" />
                            </div>
                            <div>
                                <Label>Channel</Label>
                                <select
                                    value={channel}
                                    onChange={(e) => setChannel(e.target.value as AutomationChannel)}
                                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                                >
                                    <option value="whatsapp">WhatsApp</option>
                                    <option value="email">Email</option>
                                </select>
                            </div>
                            {channel === "email" && (
                                <div>
                                    <Label>Email Subject</Label>
                                    <Input value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" placeholder="Thanks for contacting AdGrowGen" />
                                </div>
                            )}
                            <div>
                                <Label>Message Template</Label>
                                <Textarea value={template} onChange={(e) => setTemplate(e.target.value)} required rows={4} className="mt-1 bg-slate-950 border-slate-700" />
                            </div>
                            <Button type="submit" disabled={createRule.isPending} className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                Save Rule
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <div className="lg:col-span-7 space-y-6">
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader><CardTitle className="text-base">Active Rules ({rules.length})</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            {rules.map((r) => (
                                <div key={r.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-sm">{r.name}</span>
                                            <Badge variant="outline" className="capitalize border-slate-700">{r.channel}</Badge>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Button size="sm" variant="outline" className="border-slate-700" onClick={() => testRule.mutate(r.id)}>
                                                <Play className="h-3.5 w-3.5 mr-1" /> Test
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className={r.enabled ? "border-emerald-600 text-emerald-300" : "border-slate-700 text-slate-400"}
                                                onClick={() => toggleRule.mutate({ id: r.id, enabled: !r.enabled })}
                                            >
                                                {r.enabled ? "Enabled" : "Disabled"}
                                            </Button>
                                            <Button size="sm" variant="outline" className="border-slate-700 text-rose-300" onClick={() => archiveRule.mutate(r.id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-400">{r.template}</p>
                                    <p className="text-[11px] text-slate-500">Sent count: {r.sent_count}</p>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader><CardTitle className="text-base">Recent Dispatch Logs</CardTitle></CardHeader>
                        <CardContent className="space-y-2 max-h-64 overflow-y-auto">
                            {logs.map((l) => (
                                <div key={l.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs">
                                    <div className="flex justify-between">
                                        <span className="font-semibold">{l.lead_name} · {l.rule_name}</span>
                                        <Badge className={l.status === "sent" ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}>
                                            {l.status}
                                        </Badge>
                                    </div>
                                    <div className="text-slate-400 mt-1">{l.detail} ({l.recipient})</div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
