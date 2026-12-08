import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, Search, Upload, Webhook, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { apiDownload, apiGet, apiPatch, apiPost, apiV1Post, errorMessage } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { Lead, LeadImportResult, LeadIntakeResult, LeadSource, LeadStatus } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

const STATUSES: LeadStatus[] = ["new", "contacted", "qualified", "won", "lost"];
const SOURCES: LeadSource[] = ["meta", "google", "linkedin", "website", "manual"];

function parseCsvLines(raw: string): { name: string; phone: string; email: string; city: string; requirement: string }[] {
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const firstLower = lines[0].toLowerCase();
    const startIdx = firstLower.includes("phone") || firstLower.includes("name") ? 1 : 0;
    return lines.slice(startIdx).map((line) => {
        const parts = line.split(/[,\t]/).map((p) => p.trim());
        return {
            name: parts[0] || "Unknown",
            phone: parts[1] || "",
            email: parts[2] || "",
            city: parts[3] || "",
            requirement: parts[4] || "",
        };
    }).filter((r) => r.phone);
}

export default function LeadsPage() {
    const qc = useQueryClient();
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [sourceFilter, setSourceFilter] = useState<string>("");
    const [q, setQ] = useState("");
    const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
    const [noteText, setNoteText] = useState("");

    // Single lead form
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [source, setSource] = useState<LeadSource>("manual");
    const [city, setCity] = useState("");
    const [requirement, setRequirement] = useState("");

    // Batch import
    const [csvText, setCsvText] = useState("Nikhil Verma, +91 98123 45678, nikhil@example.com, Bengaluru, CRM Demo\nPooja Nair, 9876501234, pooja@example.com, Kochi, Meta Ads Retainer");
    const [showImport, setShowImport] = useState(false);

    const queryParams = new URLSearchParams();
    if (statusFilter) queryParams.set("status", statusFilter);
    if (sourceFilter) queryParams.set("source", sourceFilter);
    if (q.trim()) queryParams.set("q", q.trim());
    const qs = queryParams.toString() ? `?${queryParams.toString()}` : "";

    const { data: leads = [], isLoading } = useQuery({
        queryKey: ["leads", statusFilter, sourceFilter, q],
        queryFn: () => apiGet<Lead[]>(`/leads${qs}`),
    });

    const createLead = useMutation({
        mutationFn: () => apiPost<LeadIntakeResult>("/leads", { name, phone, email, source, city, requirement }),
        onSuccess: (res) => {
            toast.success(`Lead created (${res.dispatches.filter((d) => d.status === "sent").length} automations triggered)`);
            setName("");
            setPhone("");
            setEmail("");
            setCity("");
            setRequirement("");
            qc.invalidateQueries({ queryKey: ["leads"] });
            qc.invalidateQueries({ queryKey: ["calling-queue"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to create lead")),
    });

    const importBatch = useMutation({
        mutationFn: () => {
            const parsed = parseCsvLines(csvText);
            if (!parsed.length) throw new Error("Add at least one valid row: Name, Phone");
            return apiPost<LeadImportResult>("/leads/import", { leads: parsed, trigger_automations: false });
        },
        onSuccess: (res) => {
            toast.success(`Imported ${res.imported} lead(s), skipped ${res.skipped}`);
            if (res.errors.length) toast.warning(res.errors[0]);
            setShowImport(false);
            qc.invalidateQueries({ queryKey: ["leads"] });
            qc.invalidateQueries({ queryKey: ["calling-queue"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Batch import failed")),
    });

    const simulateWebhook = useMutation({
        mutationFn: () =>
            apiV1Post<{ ok: boolean; lead_id: string; automations_triggered: number }>("/webhooks/meta", {
                name: `Meta Lead ${Math.floor(100 + Math.random() * 900)}`,
                phone: `+91 98${Math.floor(100 + Math.random() * 899)} ${Math.floor(10000 + Math.random() * 89999)}`,
                email: "lead@example.com",
                requirement: "Meta Lead Form Enquiry",
                city: "Mumbai",
                campaign: "Live Webhook Test",
            }),
        onSuccess: (res) => {
            toast.success(`Webhook ingested lead ${res.lead_id.slice(0, 8)} (${res.automations_triggered} automations)`);
            qc.invalidateQueries({ queryKey: ["leads"] });
            qc.invalidateQueries({ queryKey: ["calling-queue"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Webhook test failed")),
    });

    const updateStatus = useMutation({
        mutationFn: ({ id, status }: { id: string; status: LeadStatus }) =>
            apiPatch<Lead>(`/leads/${id}`, { status }),
        onSuccess: (updated) => {
            setSelectedLead(updated);
            toast.success(`Updated status to ${updated.status}`);
            qc.invalidateQueries({ queryKey: ["leads"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Status update failed")),
    });

    const addNote = useMutation({
        mutationFn: ({ id, text }: { id: string; text: string }) =>
            apiPost<Lead>(`/leads/${id}/notes`, { text }),
        onSuccess: (updated) => {
            setSelectedLead(updated);
            setNoteText("");
            toast.success("Note added");
            qc.invalidateQueries({ queryKey: ["leads"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Could not add note")),
    });

    async function handleFileUpload(file?: File) {
        if (!file) return;
        const text = await file.text();
        setCsvText(text);
        setShowImport(true);
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight">Leads CRM &amp; Ingestion</h2>
                    <p className="text-sm text-slate-400">Manual entry, batch CSV import, Meta/Google/LinkedIn webhooks, and export.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" className="border-slate-700" onClick={() => simulateWebhook.mutate()}>
                        <Webhook className="h-4 w-4 mr-1.5" /> Test Webhook
                    </Button>
                    <Button type="button" variant="outline" className="border-slate-700" onClick={() => setShowImport((v) => !v)}>
                        <Upload className="h-4 w-4 mr-1.5" /> Batch Import
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="border-slate-700"
                        onClick={() => apiDownload(`/leads/export?format=csv${qs ? `&${queryParams.toString()}` : ""}`, "adgrowgen-leads.csv")}
                    >
                        <Download className="h-4 w-4 mr-1.5" /> CSV
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="border-slate-700"
                        onClick={() => apiDownload(`/leads/export?format=xlsx${qs ? `&${queryParams.toString()}` : ""}`, "adgrowgen-leads.xlsx")}
                    >
                        <Download className="h-4 w-4 mr-1.5" /> XLSX
                    </Button>
                </div>
            </div>

            {showImport && (
                <Card className="border-cyan-500/40 bg-slate-900 text-slate-100">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">Batch Lead List Ingestion (CSV: Name, Phone, Email, City, Requirement)</CardTitle>
                        <label className="text-xs text-cyan-300 cursor-pointer underline">
                            Load .csv file
                            <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0])} />
                        </label>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <Textarea
                            rows={5}
                            value={csvText}
                            onChange={(e) => setCsvText(e.target.value)}
                            className="bg-slate-950 border-slate-700 font-mono text-xs"
                        />
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" className="border-slate-700" onClick={() => setShowImport(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                disabled={importBatch.isPending}
                                onClick={() => importBatch.mutate()}
                                className="bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold"
                            >
                                {importBatch.isPending ? "Importing..." : "Ingest Lead List"}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-4 border-slate-800 bg-slate-900 text-slate-100 h-fit">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                            <Plus className="h-4 w-4 text-cyan-400" /> Add New Lead
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                createLead.mutate();
                            }}
                            className="space-y-3"
                        >
                            <div>
                                <Label>Name</Label>
                                <Input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" placeholder="Rohan Mehta" />
                            </div>
                            <div>
                                <Label>Indian Mobile (10 digits)</Label>
                                <Input value={phone} onChange={(e) => setPhone(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" placeholder="9876543210" />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <Label>Source</Label>
                                    <select
                                        value={source}
                                        onChange={(e) => setSource(e.target.value as LeadSource)}
                                        className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                                    >
                                        {SOURCES.map((s) => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <Label>City</Label>
                                    <Input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" placeholder="Bengaluru" />
                                </div>
                            </div>
                            <div>
                                <Label>Email</Label>
                                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" placeholder="rohan@example.com" />
                            </div>
                            <div>
                                <Label>Requirement</Label>
                                <Input value={requirement} onChange={(e) => setRequirement(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" placeholder="CRM + Auto-Dialer demo" />
                            </div>
                            <Button type="submit" disabled={createLead.isPending} className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                {createLead.isPending ? "Creating..." : "Create & Trigger Automations"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card className="lg:col-span-8 border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <div className="flex flex-wrap items-center gap-3 justify-between">
                            <CardTitle className="text-base">Leads ({leads.length})</CardTitle>
                            <div className="flex flex-wrap gap-2">
                                <div className="relative">
                                    <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-slate-400" />
                                    <Input
                                        value={q}
                                        onChange={(e) => setQ(e.target.value)}
                                        placeholder="Search name, phone, city..."
                                        className="pl-8 w-52 bg-slate-950 border-slate-700"
                                    />
                                </div>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm"
                                >
                                    <option value="">All Statuses</option>
                                    {STATUSES.map((s) => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                                <select
                                    value={sourceFilter}
                                    onChange={(e) => setSourceFilter(e.target.value)}
                                    className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm"
                                >
                                    <option value="">All Sources</option>
                                    {SOURCES.map((s) => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {isLoading ? (
                            <p className="text-sm text-slate-400">Loading leads...</p>
                        ) : (
                            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-xl">
                                {leads.map((lead) => (
                                    <button
                                        key={lead.id}
                                        type="button"
                                        onClick={() => setSelectedLead(lead)}
                                        className={`w-full text-left p-3.5 hover:bg-slate-950/70 transition flex flex-wrap items-center justify-between gap-2 ${
                                            selectedLead?.id === lead.id ? "bg-cyan-950/30" : ""
                                        }`}
                                    >
                                        <div>
                                            <div className="font-semibold text-sm">{lead.name}</div>
                                            <div className="text-xs text-cyan-300">{lead.phone} {lead.city ? `· ${lead.city}` : ""}</div>
                                            <div className="text-xs text-slate-400 line-clamp-1">{lead.requirement}</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {lead.deal_value > 0 && (
                                                <span className="text-xs font-semibold text-emerald-300">{formatInr(lead.deal_value)}</span>
                                            )}
                                            <Badge variant="outline" className="capitalize border-slate-700">{lead.source}</Badge>
                                            <Badge className="capitalize bg-slate-800 text-slate-200">{lead.status}</Badge>
                                        </div>
                                    </button>
                                ))}
                                {leads.length === 0 && <p className="p-6 text-center text-sm text-slate-400">No leads match your filters.</p>}
                            </div>
                        )}

                        {selectedLead && (
                            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h4 className="font-bold">{selectedLead.name}</h4>
                                        <p className="text-xs text-slate-400">{selectedLead.phone} · {selectedLead.email || "No email"}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {STATUSES.map((st) => (
                                            <Button
                                                key={st}
                                                type="button"
                                                size="sm"
                                                variant={selectedLead.status === st ? "default" : "outline"}
                                                className={selectedLead.status === st ? "bg-cyan-400 text-slate-950" : "border-slate-700 capitalize"}
                                                onClick={() => updateStatus.mutate({ id: selectedLead.id, status: st })}
                                            >
                                                {st}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="text-xs font-medium text-slate-400">Notes ({selectedLead.notes.length})</div>
                                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                                        {selectedLead.notes.map((n) => (
                                            <div key={n.id} className="rounded bg-slate-900 px-2.5 py-1.5 text-xs">
                                                <span className="text-cyan-300 font-medium">{n.author}:</span> {n.text}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex gap-2">
                                        <Input
                                            value={noteText}
                                            onChange={(e) => setNoteText(e.target.value)}
                                            placeholder="Add a CRM note..."
                                            className="bg-slate-900 border-slate-700"
                                        />
                                        <Button
                                            type="button"
                                            disabled={!noteText.trim() || addNote.isPending}
                                            onClick={() => addNote.mutate({ id: selectedLead.id, text: noteText })}
                                            className="bg-cyan-400 text-slate-950 hover:bg-cyan-300"
                                        >
                                            <MessageSquarePlus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
