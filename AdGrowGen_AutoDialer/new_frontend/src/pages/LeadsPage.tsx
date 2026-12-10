import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, Search, Upload, Webhook, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { apiDownload, apiGet, apiPatch, apiPost, apiV1Post, errorMessage } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { Lead, LeadImportResult, LeadIntakeResult, LeadSource, LeadStatus } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const STATUSES: LeadStatus[] = ["new", "contacted", "qualified", "won", "lost"];
const SOURCES: LeadSource[] = ["meta", "google", "linkedin", "website", "manual"];

const STATUS_BADGE: Record<LeadStatus, string> = {
    new: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    contacted: "bg-white/[0.05] text-slate-300 border-white/[0.1]",
    qualified: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    won: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    lost: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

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

const inputCls =
    "mt-1 rounded-xl bg-[#090C14] border border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500";
const selectCls =
    "rounded-xl border border-white/[0.1] bg-[#090C14] px-3 py-2 text-sm text-[#F9FAFB] outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500";

export default function LeadsPage() {
    const qc = useQueryClient();
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [sourceFilter, setSourceFilter] = useState<string>("");
    const [q, setQ] = useState("");
    const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
    const [noteText, setNoteText] = useState("");

    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [source, setSource] = useState<LeadSource>("manual");
    const [city, setCity] = useState("");
    const [requirement, setRequirement] = useState("");

    const [csvText, setCsvText] = useState(
        "Nikhil Verma, +91 98123 45678, nikhil@example.com, Bengaluru, CRM Demo\nPooja Nair, 9876501234, pooja@example.com, Kochi, Meta Ads Retainer",
    );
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
                    <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">Leads CRM &amp; Ingestion</h1>
                    <p className="mt-1 text-sm text-[#9CA3AF]">
                        Manual entry, batch CSV import, Meta/Google/LinkedIn webhooks, and export.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-200"
                        onClick={() => simulateWebhook.mutate()}
                    >
                        <Webhook className="h-4 w-4 mr-1.5 text-cyan-400" /> Test Webhook
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-200"
                        onClick={() => setShowImport((v) => !v)}
                    >
                        <Upload className="h-4 w-4 mr-1.5 text-emerald-400" /> Batch Import
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-200"
                        onClick={() => apiDownload(`/leads/export?format=csv${qs ? `&${queryParams.toString()}` : ""}`, "adgrowgen-leads.csv")}
                    >
                        <Download className="h-4 w-4 mr-1.5" /> CSV
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-slate-200"
                        onClick={() => apiDownload(`/leads/export?format=xlsx${qs ? `&${queryParams.toString()}` : ""}`, "adgrowgen-leads.xlsx")}
                    >
                        <Download className="h-4 w-4 mr-1.5" /> XLSX
                    </Button>
                </div>
            </div>

            {showImport && (
                <div className="rounded-2xl border border-emerald-500/30 bg-[#0F121C] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-[#F9FAFB]">
                            Batch Lead List Ingestion (CSV: Name, Phone, Email, City, Requirement)
                        </h2>
                        <label className="text-xs font-medium text-emerald-400 cursor-pointer hover:underline">
                            Load .csv file
                            <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0])} />
                        </label>
                    </div>
                    <Textarea
                        rows={5}
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        className="rounded-xl bg-[#090C14] border-white/[0.1] font-mono text-xs text-[#F9FAFB] focus:border-emerald-500"
                    />
                    <div className="flex justify-end gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08]"
                            onClick={() => setShowImport(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={importBatch.isPending}
                            onClick={() => importBatch.mutate()}
                            className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            {importBatch.isPending ? "Importing..." : "Ingest Lead List"}
                        </Button>
                    </div>
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 h-fit space-y-4">
                    <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                        <Plus className="h-4 w-4 text-emerald-400" /> Add New Lead
                    </h2>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            createLead.mutate();
                        }}
                        className="space-y-3"
                    >
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Name</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} placeholder="Rohan Mehta" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Indian Mobile (10 digits)</Label>
                            <Input value={phone} onChange={(e) => setPhone(e.target.value)} required className={inputCls} placeholder="9876543210" />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            <div>
                                <Label className="text-xs text-[#9CA3AF]">Source</Label>
                                <select
                                    value={source}
                                    onChange={(e) => setSource(e.target.value as LeadSource)}
                                    className={`mt-1 w-full ${selectCls}`}
                                >
                                    {SOURCES.map((s) => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <Label className="text-xs text-[#9CA3AF]">City</Label>
                                <Input value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} placeholder="Bengaluru" />
                            </div>
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Email</Label>
                            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="rohan@example.com" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Requirement</Label>
                            <Input value={requirement} onChange={(e) => setRequirement(e.target.value)} className={inputCls} placeholder="CRM + Auto-Dialer demo" />
                        </div>
                        <Button
                            type="submit"
                            disabled={createLead.isPending}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            {createLead.isPending ? "Creating..." : "Create & Trigger Automations"}
                        </Button>
                    </form>
                </div>

                <div className="lg:col-span-8 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Leads ({leads.length})</h2>
                        <div className="flex flex-wrap gap-2">
                            <div className="relative">
                                <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-500" />
                                <Input
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    placeholder="Search name, phone, city..."
                                    className="pl-9 w-52 rounded-xl bg-[#090C14] border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500"
                                />
                            </div>
                            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls}>
                                <option value="">All Statuses</option>
                                {STATUSES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={selectCls}>
                                <option value="">All Sources</option>
                                {SOURCES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {isLoading ? (
                        <p className="text-sm text-[#9CA3AF]">Loading leads...</p>
                    ) : (
                        <div className="max-h-[420px] overflow-y-auto rounded-xl border border-white/[0.06] divide-y divide-white/[0.05]">
                            {leads.map((lead) => (
                                <button
                                    key={lead.id}
                                    type="button"
                                    onClick={() => setSelectedLead(lead)}
                                    className={`w-full text-left p-3.5 transition-colors flex flex-wrap items-center justify-between gap-2 ${
                                        selectedLead?.id === lead.id
                                            ? "bg-emerald-500/10"
                                            : "hover:bg-white/[0.02]"
                                    }`}
                                >
                                    <div>
                                        <div className="font-semibold text-sm text-[#F9FAFB]">{lead.name}</div>
                                        <div className="text-xs font-mono text-emerald-400">
                                            {lead.phone} {lead.city ? `· ${lead.city}` : ""}
                                        </div>
                                        <div className="text-xs text-[#9CA3AF] line-clamp-1">{lead.requirement}</div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {lead.deal_value > 0 && (
                                            <span className="text-xs font-semibold text-emerald-400">{formatInr(lead.deal_value)}</span>
                                        )}
                                        <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-xs capitalize text-[#9CA3AF]">
                                            {lead.source}
                                        </span>
                                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[lead.status]}`}>
                                            {lead.status}
                                        </span>
                                    </div>
                                </button>
                            ))}
                            {leads.length === 0 && (
                                <p className="p-6 text-center text-sm text-[#9CA3AF]">No leads match your filters.</p>
                            )}
                        </div>
                    )}

                    {selectedLead && (
                        <div className="rounded-xl border border-white/[0.08] bg-[#090C14] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h4 className="font-bold text-[#F9FAFB]">{selectedLead.name}</h4>
                                    <p className="text-xs text-[#9CA3AF]">
                                        {selectedLead.phone} · {selectedLead.email || "No email"}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {STATUSES.map((st) => (
                                        <Button
                                            key={st}
                                            type="button"
                                            size="sm"
                                            variant={selectedLead.status === st ? "default" : "outline"}
                                            className={
                                                selectedLead.status === st
                                                    ? "rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-600 capitalize"
                                                    : "rounded-lg border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] capitalize text-[#9CA3AF]"
                                            }
                                            onClick={() => updateStatus.mutate({ id: selectedLead.id, status: st })}
                                        >
                                            {st}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                            <div className="space-y-2">
                                <div className="text-xs font-medium text-[#9CA3AF]">Notes ({selectedLead.notes.length})</div>
                                <div className="max-h-32 overflow-y-auto space-y-1.5">
                                    {selectedLead.notes.map((n) => (
                                        <div key={n.id} className="rounded-lg border border-white/[0.06] bg-[#121622] px-3 py-2 text-xs text-slate-200">
                                            <span className="text-emerald-400 font-medium">{n.author}:</span> {n.text}
                                        </div>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <Input
                                        value={noteText}
                                        onChange={(e) => setNoteText(e.target.value)}
                                        placeholder="Add a CRM note..."
                                        className="rounded-xl bg-[#0F121C] border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500"
                                    />
                                    <Button
                                        type="button"
                                        disabled={!noteText.trim() || addNote.isPending}
                                        onClick={() => addNote.mutate({ id: selectedLead.id, text: noteText })}
                                        className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950"
                                    >
                                        <MessageSquarePlus className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
