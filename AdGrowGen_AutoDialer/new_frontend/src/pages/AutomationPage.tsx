import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
import type { AutomationChannel, AutomationRule, DispatchLog } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const inputCls =
    "mt-1 rounded-xl bg-[#090C14] border border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500";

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
    const [template, setTemplate] = useState(
        "Hi {{name}}, thanks for your enquiry about {{requirement}}! Our team will reach you on {{phone}}.",
    );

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
                <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">WhatsApp &amp; Email Automation</h1>
                <p className="mt-1 text-sm text-[#9CA3AF]">Instant auto-responders triggered on new lead intake.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 h-fit space-y-4">
                    <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                        <Bot className="h-4 w-4 text-emerald-400" /> New Automation Rule
                    </h2>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            createRule.mutate();
                        }}
                        className="space-y-3"
                    >
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Rule Name</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} placeholder="Instant WhatsApp Follow-up" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Channel</Label>
                            <select
                                value={channel}
                                onChange={(e) => setChannel(e.target.value as AutomationChannel)}
                                className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#090C14] px-3 py-2 text-sm text-[#F9FAFB] outline-none focus:border-emerald-500"
                            >
                                <option value="whatsapp">WhatsApp</option>
                                <option value="email">Email</option>
                            </select>
                        </div>
                        {channel === "email" && (
                            <div>
                                <Label className="text-xs text-[#9CA3AF]">Email Subject</Label>
                                <Input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} placeholder="Thanks for contacting AdGrowGen" />
                            </div>
                        )}
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Message Template</Label>
                            <Textarea value={template} onChange={(e) => setTemplate(e.target.value)} required rows={4} className={inputCls} />
                        </div>
                        <Button
                            type="submit"
                            disabled={createRule.isPending}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            Save Rule
                        </Button>
                    </form>
                </div>

                <div className="lg:col-span-7 space-y-6">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Active Rules ({rules.length})</h2>
                        <div className="space-y-3">
                            {rules.map((r) => (
                                <div key={r.id} className="rounded-xl border border-white/[0.06] bg-[#121622] p-4 space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-sm text-[#F9FAFB]">{r.name}</span>
                                            <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-0.5 text-xs capitalize text-cyan-400">
                                                {r.channel}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="rounded-lg border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08]"
                                                onClick={() => testRule.mutate(r.id)}
                                            >
                                                <Play className="h-3.5 w-3.5 mr-1 text-emerald-400" /> Test
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className={`rounded-lg ${
                                                    r.enabled
                                                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                                        : "border-white/[0.08] bg-white/[0.03] text-[#9CA3AF]"
                                                }`}
                                                onClick={() => toggleRule.mutate({ id: r.id, enabled: !r.enabled })}
                                            >
                                                {r.enabled ? "Enabled" : "Disabled"}
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="rounded-lg border-white/[0.08] bg-white/[0.03] hover:bg-rose-500/10 text-rose-400"
                                                onClick={() => archiveRule.mutate(r.id)}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                    <p className="text-xs text-[#9CA3AF]">{r.template}</p>
                                    <p className="text-[11px] text-slate-500">Sent count: {r.sent_count}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Recent Dispatch Logs</h2>
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {logs.map((l) => (
                                <div key={l.id} className="rounded-xl border border-white/[0.06] bg-[#121622] p-3 text-xs">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-[#F9FAFB]">
                                            {l.lead_name} · {l.rule_name}
                                        </span>
                                        <span
                                            className={`rounded-full border px-2 py-0.5 capitalize ${
                                                l.status === "sent"
                                                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                                                    : "border-amber-500/25 bg-amber-500/10 text-amber-300"
                                            }`}
                                        >
                                            {l.status}
                                        </span>
                                    </div>
                                    <div className="text-[#9CA3AF] mt-1">
                                        {l.detail} ({l.recipient})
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
