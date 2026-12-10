import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Pause, Play, Plug, Unplug } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, errorMessage } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { AdAccountOut, AdPlatform, Campaign } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const inputCls =
    "mt-1 rounded-xl bg-[#090C14] border border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500";

export default function AdsPage() {
    const qc = useQueryClient();
    const { data: accounts = [] } = useQuery({
        queryKey: ["ad-accounts"],
        queryFn: () => apiGet<AdAccountOut[]>("/ads/accounts"),
    });
    const { data: campaigns = [] } = useQuery({
        queryKey: ["campaigns"],
        queryFn: () => apiGet<Campaign[]>("/ads/campaigns"),
    });

    const [platform, setPlatform] = useState<AdPlatform>("linkedin");
    const [appId, setAppId] = useState("");
    const [accountId, setAccountId] = useState("");
    const [accessToken, setAccessToken] = useState("");

    const [title, setTitle] = useState("");
    const [copyText, setCopyText] = useState("");
    const [dailyBudget, setDailyBudget] = useState("2500");
    const [selectedPlatforms, setSelectedPlatforms] = useState<AdPlatform[]>(["meta"]);

    const connectAccount = useMutation({
        mutationFn: () =>
            apiPut<AdAccountOut>(`/ads/accounts/${platform}`, {
                app_id: appId,
                account_id: accountId,
                access_token: accessToken,
            }),
        onSuccess: (acc) => {
            toast.success(`${acc.label} connected`);
            setAppId("");
            setAccountId("");
            setAccessToken("");
            qc.invalidateQueries({ queryKey: ["ad-accounts"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to connect ad account")),
    });

    const disconnectAccount = useMutation({
        mutationFn: (p: AdPlatform) => apiPost<AdAccountOut>(`/ads/accounts/${p}/disconnect`),
        onSuccess: (acc) => {
            toast.success(`${acc.label} disconnected`);
            qc.invalidateQueries({ queryKey: ["ad-accounts"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Disconnect failed")),
    });

    const publishCampaign = useMutation({
        mutationFn: () =>
            apiPost<Campaign>("/ads/campaigns", {
                title,
                copy_text: copyText,
                daily_budget: Number(dailyBudget),
                platforms: selectedPlatforms,
            }),
        onSuccess: (c) => {
            toast.success(`Published "${c.title}"`);
            setTitle("");
            setCopyText("");
            qc.invalidateQueries({ queryKey: ["campaigns"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Campaign publish failed")),
    });

    const toggleCampaign = useMutation({
        mutationFn: (id: string) => apiPost<Campaign>(`/ads/campaigns/${id}/toggle`),
        onSuccess: (c) => {
            toast.success(`Campaign ${c.status}`);
            qc.invalidateQueries({ queryKey: ["campaigns"] });
            qc.invalidateQueries({ queryKey: ["dashboard"] });
        },
    });

    function togglePlat(p: AdPlatform) {
        setSelectedPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">Ad Hub &amp; Campaigns</h1>
                <p className="mt-1 text-sm text-[#9CA3AF]">
                    Connect Meta, Google, and LinkedIn ad accounts and launch campaigns.
                </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                {accounts.map((acc) => (
                    <div
                        key={acc.id}
                        className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-5 hover:bg-[#161B29] hover:border-white/[0.14] transition-all space-y-3"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-base font-semibold text-[#F9FAFB]">{acc.label}</h2>
                            <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                    acc.connected
                                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                                        : "border-white/[0.08] bg-white/[0.04] text-[#9CA3AF]"
                                }`}
                            >
                                {acc.connected ? "Connected" : "Disconnected"}
                            </span>
                        </div>
                        <div className="space-y-1 text-xs text-[#9CA3AF]">
                            <div>
                                Webhook: <code className="text-cyan-400">{acc.webhook_path}</code>
                            </div>
                            <div>
                                Leads Synced: <span className="text-[#F9FAFB] font-semibold">{acc.leads_synced}</span>
                            </div>
                            <div>
                                Monthly Spend: <span className="text-emerald-400 font-semibold">{formatInr(acc.monthly_spend)}</span>
                            </div>
                        </div>
                        {acc.connected && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-rose-500/10 text-rose-300"
                                onClick={() => disconnectAccount.mutate(acc.platform)}
                            >
                                <Unplug className="h-3.5 w-3.5 mr-1.5" /> Disconnect
                            </Button>
                        )}
                    </div>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-4">
                    <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                        <Plug className="h-4 w-4 text-emerald-400" /> Configure Ad Account
                    </h2>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            connectAccount.mutate();
                        }}
                        className="space-y-3"
                    >
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Platform</Label>
                            <select
                                value={platform}
                                onChange={(e) => setPlatform(e.target.value as AdPlatform)}
                                className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#090C14] px-3 py-2 text-sm text-[#F9FAFB] outline-none focus:border-emerald-500"
                            >
                                <option value="meta">Meta Ads</option>
                                <option value="google">Google &amp; YouTube Ads</option>
                                <option value="linkedin">LinkedIn Ads</option>
                            </select>
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">App / Client ID</Label>
                            <Input value={appId} onChange={(e) => setAppId(e.target.value)} required className={inputCls} placeholder="client-id-123" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Ad Account ID</Label>
                            <Input value={accountId} onChange={(e) => setAccountId(e.target.value)} required className={inputCls} placeholder="act_998877" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Access Token</Label>
                            <Input value={accessToken} onChange={(e) => setAccessToken(e.target.value)} className={inputCls} placeholder="token-xyz" />
                        </div>
                        <Button
                            type="submit"
                            disabled={connectAccount.isPending}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            Save &amp; Connect
                        </Button>
                    </form>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-4">
                    <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                        <Megaphone className="h-4 w-4 text-emerald-400" /> Publish Campaign
                    </h2>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            publishCampaign.mutate();
                        }}
                        className="space-y-3"
                    >
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Title</Label>
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} required className={inputCls} placeholder="Q4 Growth Sprint" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Ad Copy</Label>
                            <Textarea value={copyText} onChange={(e) => setCopyText(e.target.value)} required rows={3} className={inputCls} placeholder="Book a free 15-min automation audit today." />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs text-[#9CA3AF]">Daily Budget (INR)</Label>
                                <Input type="number" min={100} value={dailyBudget} onChange={(e) => setDailyBudget(e.target.value)} className={inputCls} />
                            </div>
                            <div>
                                <Label className="text-xs text-[#9CA3AF]">Platforms</Label>
                                <div className="mt-2 flex gap-2">
                                    {(["meta", "google", "linkedin"] as AdPlatform[]).map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            onClick={() => togglePlat(p)}
                                            className={`rounded-lg px-2.5 py-1 text-xs capitalize border transition-all ${
                                                selectedPlatforms.includes(p)
                                                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400 font-medium"
                                                    : "border-white/[0.08] bg-[#090C14] text-[#9CA3AF]"
                                            }`}
                                        >
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <Button
                            type="submit"
                            disabled={publishCampaign.isPending || selectedPlatforms.length === 0}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            Publish Campaign
                        </Button>
                    </form>
                </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Campaigns ({campaigns.length})</h2>
                <div className="space-y-3">
                    {campaigns.map((c) => (
                        <div
                            key={c.id}
                            className="rounded-xl border border-white/[0.06] bg-[#121622] hover:bg-[#161B29] p-4 flex flex-wrap items-center justify-between gap-3 transition-all"
                        >
                            <div>
                                <div className="font-semibold text-[#F9FAFB]">{c.title}</div>
                                <div className="text-xs text-[#9CA3AF] mt-0.5">{c.copy_text}</div>
                                <div className="text-xs text-[#9CA3AF] mt-1">
                                    Budget: <span className="text-emerald-400 font-medium">{formatInr(c.daily_budget)}/day</span> · {c.leads} leads · {c.clicks} clicks
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span
                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                                        c.status === "active"
                                            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                                            : "border-white/[0.08] bg-white/[0.04] text-[#9CA3AF]"
                                    }`}
                                >
                                    {c.status}
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="rounded-xl border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08]"
                                    onClick={() => toggleCampaign.mutate(c.id)}
                                >
                                    {c.status === "active" ? <Pause className="h-3.5 w-3.5 mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
                                    {c.status === "active" ? "Pause" : "Resume"}
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
