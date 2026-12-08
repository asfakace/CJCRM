import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, LifeBuoy, Send } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPost, apiPut, apiStreamSse, errorMessage } from "@/lib/api";
import type { Ticket, TicketPriority, TicketStatus, VoiceAgentSettings } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface ChatTurn {
    role: "user" | "assistant";
    text: string;
}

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

    // Ticket form
    const [subject, setSubject] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [priority, setPriority] = useState<TicketPriority>("medium");

    // Voice Agent settings
    const [enabled, setEnabled] = useState(true);
    const [agentName, setAgentName] = useState("Aria");
    const [greeting, setGreeting] = useState("");
    const [prompt, setPrompt] = useState("");

    // Test AI chat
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
                <h2 className="text-2xl font-bold tracking-tight">Support Desk &amp; AI Voice Agent</h2>
                <p className="text-sm text-slate-400">Customer tickets and standard knowledge-base streaming voice simulator.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6 space-y-6">
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader>
                            <CardTitle className="text-base flex items-center gap-2"><LifeBuoy className="h-4 w-4 text-cyan-400" /> Raise Support Ticket</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    createTicket.mutate();
                                }}
                                className="space-y-3"
                            >
                                <Input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Issue subject..." className="bg-slate-950 border-slate-700" />
                                <div className="grid grid-cols-2 gap-2">
                                    <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required placeholder="Customer name" className="bg-slate-950 border-slate-700" />
                                    <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone" className="bg-slate-950 border-slate-700" />
                                </div>
                                <div className="flex gap-2">
                                    <select
                                        value={priority}
                                        onChange={(e) => setPriority(e.target.value as TicketPriority)}
                                        className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                                    >
                                        <option value="low">Low</option>
                                        <option value="medium">Medium</option>
                                        <option value="high">High</option>
                                    </select>
                                    <Button type="submit" disabled={createTicket.isPending} className="flex-1 bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                        Create Ticket
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader><CardTitle className="text-base">Tickets ({tickets.length})</CardTitle></CardHeader>
                        <CardContent className="space-y-2.5 max-h-80 overflow-y-auto">
                            {tickets.map((t) => (
                                <div key={t.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-sm">{t.number} · {t.subject}</span>
                                        <Badge variant="outline" className="capitalize border-slate-700">{t.priority}</Badge>
                                    </div>
                                    <div className="flex items-center justify-between text-xs text-slate-400">
                                        <span>{t.customer_name} {t.customer_phone}</span>
                                        <select
                                            value={t.status}
                                            onChange={(e) => updateTicketStatus.mutate({ id: t.id, status: e.target.value as TicketStatus })}
                                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                                        >
                                            <option value="open">Open</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="resolved">Resolved</option>
                                        </select>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-6 space-y-6">
                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle className="text-base flex items-center gap-2"><Bot className="h-4 w-4 text-cyan-400" /> AI Voice Agent Config</CardTitle>
                            <Badge variant="outline" className="border-slate-700">Calls handled: {agent?.calls_handled ?? 0}</Badge>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label>Agent Enabled</Label>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className={enabled ? "border-emerald-500 text-emerald-300" : "border-slate-700 text-slate-400"}
                                    onClick={() => setEnabled((v) => !v)}
                                >
                                    {enabled ? "ON" : "OFF"}
                                </Button>
                            </div>
                            <Input value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="Agent name" className="bg-slate-950 border-slate-700" />
                            <Input value={greeting} onChange={(e) => setGreeting(e.target.value)} placeholder="Opening greeting" className="bg-slate-950 border-slate-700" />
                            <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} placeholder="Knowledge base prompt..." className="bg-slate-950 border-slate-700 text-xs" />
                            <Button type="button" onClick={() => saveAgent.mutate()} className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                Save Agent Settings
                            </Button>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader><CardTitle className="text-base">Test Voice Agent (SSE Stream)</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            <div className="h-52 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2 text-xs">
                                {turns.length === 0 && (
                                    <p className="text-slate-500">Ask about AdGrowGen plans, Meta sync issues, GST invoices, or support hours...</p>
                                )}
                                {turns.map((turn, idx) => (
                                    <div key={idx} className={turn.role === "user" ? "text-right" : "text-left"}>
                                        <span
                                            className={`inline-block rounded-lg px-3 py-2 max-w-[85%] ${
                                                turn.role === "user" ? "bg-cyan-400 text-slate-950 font-medium" : "bg-slate-800 text-slate-100"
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
                                    className="bg-slate-950 border-slate-700"
                                />
                                <Button type="submit" disabled={streaming} className="bg-cyan-400 text-slate-950 hover:bg-cyan-300">
                                    <Send className="h-4 w-4" />
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
