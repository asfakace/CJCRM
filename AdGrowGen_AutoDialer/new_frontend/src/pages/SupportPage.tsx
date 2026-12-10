import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, LifeBuoy, Send } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPost, apiPut, apiStreamSse, errorMessage } from "@/lib/api";
import type { Ticket, TicketPriority, TicketStatus, VoiceAgentSettings } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ChatTurn {
    role: "user" | "assistant";
    text: string;
}

const inputCls =
    "rounded-xl bg-[#090C14] border border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500";

export default function SupportPage() {
    const qc = useQueryClient();
    const { data: tickets = [] } = useQuery({
        queryKey: ["tickets"],
        queryFn: () => apiGet<Ticket[]>("/support/tickets"),
    });
    const { data: agent } = useQuery({
        queryKey: ["voice-agent"],
        queryFn: () => apiGet<VoiceAgentSettings>("/support/voice-agent"),
    });

    const [subject, setSubject] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [priority, setPriority] = useState<TicketPriority>("medium");

    const [enabled, setEnabled] = useState(true);
    const [agentName, setAgentName] = useState("Aria");
    const [greeting, setGreeting] = useState("");
    const [prompt, setPrompt] = useState("");

    const [sessionId, setSessionId] = useState<string | null>(null);
    const [chatInput, setChatInput] = useState("");
    const [streaming, setStreaming] = useState(false);
    const [turns, setTurns] = useState<ChatTurn[]>([]);

    useEffect(() => {
        if (!agent) return;
        setEnabled(agent.enabled);
        setAgentName(agent.agent_name);
        setGreeting(agent.greeting);
        setPrompt(agent.prompt);
    }, [agent]);

    const createTicket = useMutation({
        mutationFn: () =>
            apiPost<Ticket>("/support/tickets", {
                subject,
                customer_name: customerName,
                customer_phone: customerPhone,
                priority,
                channel: "web",
            }),
        onSuccess: (t) => {
            toast.success(`Ticket ${t.number} created`);
            setSubject("");
            setCustomerName("");
            setCustomerPhone("");
            qc.invalidateQueries({ queryKey: ["tickets"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to create ticket")),
    });

    const updateTicketStatus = useMutation({
        mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
            apiPatch<Ticket>(`/support/tickets/${id}`, { status }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ["tickets"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
    });

    const saveAgent = useMutation({
        mutationFn: () =>
            apiPut<VoiceAgentSettings>("/support/voice-agent", {
                enabled,
                agent_name: agentName,
                greeting,
                prompt,
            }),
        onSuccess: () => {
            toast.success("AI Voice Agent settings saved");
            qc.invalidateQueries({ queryKey: ["voice-agent"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to update agent")),
    });

    async function sendChat(e: React.FormEvent) {
        e.preventDefault();
        if (!chatInput.trim() || streaming) return;
        const msg = chatInput.trim();
        setChatInput("");
        setStreaming(true);
        setTurns((prev) => [...prev, { role: "user", text: msg }, { role: "assistant", text: "" }]);

        try {
            await apiStreamSse("/support/voice-agent/chat", { session_id: sessionId, message: msg }, (ev) => {
                if (ev.error) {
                    toast.error(ev.error);
                    return;
                }
                if (ev.delta) {
                    setTurns((prev) => {
                        const copy = [...prev];
                        const last = copy[copy.length - 1];
                        if (last?.role === "assistant") {
                            copy[copy.length - 1] = { ...last, text: last.text + ev.delta };
                        }
                        return copy;
                    });
                }
                if (ev.done && ev.session_id) {
                    setSessionId(ev.session_id);
                    qc.invalidateQueries({ queryKey: ["voice-agent"] });
                }
            });
        } catch (err) {
            toast.error(errorMessage(err, "Voice agent chat failed"));
        } finally {
            setStreaming(false);
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">Support Desk &amp; AI Voice Agent</h1>
                <p className="mt-1 text-sm text-[#9CA3AF]">
                    Customer tickets and standard knowledge-base streaming voice simulator.
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6 space-y-6">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-4">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                            <LifeBuoy className="h-4 w-4 text-emerald-400" /> Raise Support Ticket
                        </h2>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                createTicket.mutate();
                            }}
                            className="space-y-3"
                        >
                            <Input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Issue subject..." className={inputCls} />
                            <div className="grid grid-cols-2 gap-2.5">
                                <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required placeholder="Customer name" className={inputCls} />
                                <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone" className={inputCls} />
                            </div>
                            <div className="flex gap-2.5">
                                <select
                                    value={priority}
                                    onChange={(e) => setPriority(e.target.value as TicketPriority)}
                                    className="rounded-xl border border-white/[0.1] bg-[#090C14] px-3 py-2 text-sm text-[#F9FAFB] outline-none focus:border-emerald-500"
                                >
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                </select>
                                <Button
                                    type="submit"
                                    disabled={createTicket.isPending}
                                    className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                                >
                                    Create Ticket
                                </Button>
                            </div>
                        </form>
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Tickets ({tickets.length})</h2>
                        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                            {tickets.map((t) => (
                                <div key={t.id} className="rounded-xl border border-white/[0.06] bg-[#121622] p-3.5 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-sm text-[#F9FAFB]">
                                            {t.number} · {t.subject}
                                        </span>
                                        <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-0.5 text-xs capitalize text-cyan-400">
                                            {t.priority}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                                        <span>
                                            {t.customer_name} {t.customer_phone}
                                        </span>
                                        <select
                                            value={t.status}
                                            onChange={(e) => updateTicketStatus.mutate({ id: t.id, status: e.target.value as TicketStatus })}
                                            className="rounded-lg border border-white/[0.1] bg-[#090C14] px-2 py-1 text-xs text-[#F9FAFB] outline-none focus:border-emerald-500"
                                        >
                                            <option value="open">Open</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="resolved">Resolved</option>
                                        </select>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-6 space-y-6">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                                <Bot className="h-4 w-4 text-emerald-400" /> AI Voice Agent Config
                            </h2>
                            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-xs text-[#9CA3AF]">
                                Calls handled: {agent?.calls_handled ?? 0}
                            </span>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                            <Label className="text-xs text-[#9CA3AF]">Agent Enabled</Label>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className={`rounded-lg ${
                                    enabled
                                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                        : "border-white/[0.08] bg-white/[0.03] text-[#9CA3AF]"
                                }`}
                                onClick={() => setEnabled((v) => !v)}
                            >
                                {enabled ? "ON" : "OFF"}
                            </Button>
                        </div>
                        <Input value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="Agent name" className={inputCls} />
                        <Input value={greeting} onChange={(e) => setGreeting(e.target.value)} placeholder="Opening greeting" className={inputCls} />
                        <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} placeholder="Knowledge base prompt..." className={`${inputCls} text-xs`} />
                        <Button
                            type="button"
                            onClick={() => saveAgent.mutate()}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            Save Agent Settings
                        </Button>
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Test Voice Agent (SSE Stream)</h2>
                        <div className="h-52 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#090C14] p-3.5 space-y-2.5 text-xs">
                            {turns.length === 0 && (
                                <p className="text-slate-500">
                                    Ask about AdGrowGen plans, Meta sync issues, GST invoices, or support hours...
                                </p>
                            )}
                            {turns.map((turn, idx) => (
                                <div key={idx} className={turn.role === "user" ? "text-right" : "text-left"}>
                                    <span
                                        className={`inline-block rounded-xl px-3 py-2 max-w-[85%] ${
                                            turn.role === "user"
                                                ? "bg-emerald-500 text-slate-950 font-medium"
                                                : "bg-[#161B29] border border-white/[0.06] text-[#F9FAFB]"
                                        }`}
                                    >
                                        {turn.text || "..."}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <form onSubmit={sendChat} className="flex gap-2">
                            <Input
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                placeholder="Ask the AI voice agent..."
                                className={inputCls}
                            />
                            <Button type="submit" disabled={streaming} className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950">
                                <Send className="h-4 w-4" />
                            </Button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
