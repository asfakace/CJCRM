import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
import type { MemberOut, Role } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export default function TeamPage() {
    const qc = useQueryClient();
    const { data: members = [] } = useQuery({
        queryKey: ["team"],
        queryFn: () => apiGet<MemberOut[]>("/team"),
    });

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [role, setRole] = useState<Role>("sales");
    const [password, setPassword] = useState("Welcome@123");

    const createMember = useMutation({
        mutationFn: () => apiPost<MemberOut>("/team", { name, email, phone, role, password }),
        onSuccess: (m) => {
            toast.success(`Added ${m.name} (${m.role})`);
            setName("");
            setEmail("");
            setPhone("");
            qc.invalidateQueries({ queryKey: ["team"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Failed to add team member")),
    });

    const updateMember = useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: { active?: boolean; role?: Role } }) =>
            apiPatch<MemberOut>(`/team/${id}`, payload),
        onSuccess: () => {
            toast.success("Member updated");
            qc.invalidateQueries({ queryKey: ["team"] });
        },
        onError: (err) => toast.error(errorMessage(err, "Update blocked")),
    });

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold tracking-tight">Team &amp; Role Access</h2>
                <p className="text-sm text-slate-400">Manage Admin, Sales (Auto-Dialer), and Support accounts.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-4 border-slate-800 bg-slate-900 text-slate-100 h-fit">
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2"><UserPlus className="h-4 w-4 text-cyan-400" /> Invite Member</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                createMember.mutate();
                            }}
                            className="space-y-3"
                        >
                            <div>
                                <Label>Name</Label>
                                <Input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" />
                            </div>
                            <div>
                                <Label>Email</Label>
                                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1 bg-slate-950 border-slate-700" />
                            </div>
                            <div>
                                <Label>Phone (optional)</Label>
                                <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 bg-slate-950 border-slate-700" placeholder="9876543210" />
                            </div>
                            <div>
                                <Label>Role</Label>
                                <select
                                    value={role}
                                    onChange={(e) => setRole(e.target.value as Role)}
                                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                                >
                                    <option value="sales">Sales</option>
                                    <option value="support">Support</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                            <div>
                                <Label>Initial Password</Label>
                                <Input value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="mt-1 bg-slate-950 border-slate-700" />
                            </div>
                            <Button type="submit" disabled={createMember.isPending} className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-semibold">
                                Create Account
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card className="lg:col-span-8 border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader><CardTitle className="text-base">Members ({members.length})</CardTitle></CardHeader>
                    <CardContent className="space-y-2.5">
                        {members.map((m) => (
                            <div key={m.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <div className="font-semibold text-sm">{m.name}</div>
                                    <div className="text-xs text-slate-400">{m.email} {m.phone ? `· ${m.phone}` : ""}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="capitalize border-slate-700">{m.role}</Badge>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className={m.active ? "border-emerald-600 text-emerald-300" : "border-rose-700 text-rose-300"}
                                        onClick={() => updateMember.mutate({ id: m.id, payload: { active: !m.active } })}
                                    >
                                        {m.active ? "Active" : "Disabled"}
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
