import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Pause, Play, Plug, Unplug } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, errorMessage } from "@/lib/api";
import { formatInr } from "@/lib/nav";
import type { AdAccountOut, AdPlatform, Campaign } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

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
                <h2 className="text-2xl font-bold tracking-tight">Ad Hub &amp; Campaigns</h2>
                <p className="text-sm text-slate-400">Connect Meta, Google, and LinkedIn ad accounts and launch campaigns.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                {accounts.map((acc) => (
                    <Card key={acc.id} className="border-slate-800 bg-slate-900 text-slate-100">
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base">{acc.label}</CardTitle>
                                <Badge className={acc.connected ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"}>
                                    {acc.connected ? "Connected" : "Disconnected"}
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-2 text-xs text-slate-400">
                            <div>Webhook: <code className="text-cyan-300">{acc.webhook_path}</code></div>
                            <div>Leads Synced: <span className="text-slate-200 font-semibold">{acc.leads_synced}</span></div>
                            <div>Monthly Spend: <span className="text-slate-200 font-semibold">{formatInr(acc.monthly_spend)}</span></div>
                            {acc.connected && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="mt-2 border-slate-700 text-rose-300"
                                    onClick={() => disconnectAccount.mutate(acc.platform)}
                                >
                                    <Unplug className="h-3.5 w-3.5 mr-1" /> Disconnect
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Card className="border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2"><Plug className="h-4 w-4 text-cyan-400" /> Configure Ad Account</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                connectAccount.mutate();
                            }}
                            className="space-y-3"
                        >
                            <div>
                                <Label>Platform</Label>
                                <select
                                    value={platform}
                                    onChange={(e) => setPlatform(e.target.value as AdPlatform)}
                                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                                >
                                    <option value="meta">Meta Ads</option>
                                    <option value="google">Google &amp; YouTube Ads</option>
                                    <option value="linkedin">LinkedIn Ads</option>
                                </select>
                            </div>
                            <div>
                                <Label>App / Client ID</Label>
                                <Input value={appId} onChange={(e) => setAppId(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" placeholder="client-id-123" />
                            </div>
                            <div>
                                <Label>Ad Account ID</Label>
                                <Input value={accountId} onChange={(e) => setAccountId(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" placeholder="act_998877" />
                            </div>
                            <div>
                                <Label>Access Token</Label>
                                <Input value={accessToken} onChange={(e) => setAccessToken(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" placeholder="token-xyz" />
                            </div>
                            <Button type="submit" disabled={connectAccount.isPending} className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                Save &amp; Connect
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2"><Megaphone className="h-4 w-4 text-cyan-400" /> Publish Campaign</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                publishCampaign.mutate();
                            }}
                            className="space-y-3"
                        >
                            <div>
                                <Label>Title</Label>
                                <Input value={title} onChange={(e) => setTitle(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" placeholder="Q4 Growth Sprint" />
                            </div>
                            <div>
                                <Label>Ad Copy</Label>
                                <Textarea value={copyText} onChange={(e) => setCopyText(e.target.value)} required rows={3} className="mt-1 bg-slate-950 border-slate-700" placeholder="Book a free 15-min automation audit today." />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label>Daily Budget (INR)</Label>
                                    <Input type="number" min={100} value={dailyBudget} onChange={(e) => setDailyBudget(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" />
                                </div>
                                <div>
                                    <Label>Platforms</Label>
                                    <div className="mt-2 flex gap-2">
                                        {(["meta", "google", "linkedin"] as AdPlatform[]).map((p) => (
                                            <button
                                                key={p}
                                                type="button"
                                                onClick={() => togglePlat(p)}
                                                className={`rounded px-2.5 py-1 text-xs capitalize border ${
                                                    selectedPlatforms.includes(p)
                                                        ? "border-cyan-400 bg-cyan-950 text-cyan-200"
                                                        : "border-slate-700 bg-slate-950 text-slate-400"
                                                }`}
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <Button type="submit" disabled={publishCampaign.isPending || selectedPlatforms.length === 0} className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                Publish Campaign
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>

            <Card className="border-slate-800 bg-slate-900 text-slate-100">
                <CardHeader><CardTitle className="text-base">Campaigns ({campaigns.length})</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                    {campaigns.map((c) => (
                        <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="font-semibold">{c.title}</div>
                                <div className="text-xs text-slate-400 mt-0.5">{c.copy_text}</div>
                                <div className="text-xs text-slate-400 mt-1">
                                    Budget: {formatInr(c.daily_budget)}/day · {c.leads} leads · {c.clicks} clicks
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge className={c.status === "active" ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-300"}>
                                    {c.status}
                                </Badge>
                                <Button type="button" size="sm" variant="outline" className="border-slate-700" onClick={() => toggleCampaign.mutate(c.id)}>
                                    {c.status === "active" ? <Pause className="h-3.5 w-3.5 mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
                                    {c.status === "active" ? "Pause" : "Resume"}
                                </Button>
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>
    );
}
