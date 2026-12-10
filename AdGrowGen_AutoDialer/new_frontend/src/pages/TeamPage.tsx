import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
import type { MemberOut, Role } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const inputCls =
    "mt-1 rounded-xl bg-[#090C14] border border-white/[0.1] text-[#F9FAFB] placeholder:text-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500";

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
                <h1 className="text-2xl font-bold tracking-tight text-[#F9FAFB]">Team &amp; Role Access</h1>
                <p className="mt-1 text-sm text-[#9CA3AF]">Manage Admin, Sales (Auto-Dialer), and Support accounts.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 h-fit space-y-4">
                    <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB] flex items-center gap-2">
                        <UserPlus className="h-4 w-4 text-emerald-400" /> Invite Member
                    </h2>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            createMember.mutate();
                        }}
                        className="space-y-3"
                    >
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Name</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Email</Label>
                            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputCls} />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Phone (optional)</Label>
                            <Input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="9876543210" />
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Role</Label>
                            <select
                                value={role}
                                onChange={(e) => setRole(e.target.value as Role)}
                                className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#090C14] px-3 py-2 text-sm text-[#F9FAFB] outline-none focus:border-emerald-500"
                            >
                                <option value="sales">Sales</option>
                                <option value="support">Support</option>
                                <option value="admin">Admin</option>
                            </select>
                        </div>
                        <div>
                            <Label className="text-xs text-[#9CA3AF]">Initial Password</Label>
                            <Input value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className={inputCls} />
                        </div>
                        <Button
                            type="submit"
                            disabled={createMember.isPending}
                            className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold emerald-glow"
                        >
                            Create Account
                        </Button>
                    </form>
                </div>

                <div className="lg:col-span-8 rounded-2xl border border-white/[0.08] bg-[#0F121C] p-6 space-y-3">
                    <h2 className="text-base font-semibold tracking-tight text-[#F9FAFB]">Members ({members.length})</h2>
                    <div className="space-y-2.5">
                        {members.map((m) => (
                            <div
                                key={m.id}
                                className="rounded-xl border border-white/[0.06] bg-[#121622] hover:bg-[#161B29] p-3.5 flex flex-wrap items-center justify-between gap-3 transition-all"
                            >
                                <div>
                                    <div className="font-semibold text-sm text-[#F9FAFB]">{m.name}</div>
                                    <div className="text-xs text-[#9CA3AF]">
                                        {m.email} {m.phone ? `· ${m.phone}` : ""}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-0.5 text-xs capitalize text-cyan-400">
                                        {m.role}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className={`rounded-lg ${
                                            m.active
                                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                                : "border-rose-500/30 bg-rose-500/10 text-rose-400"
                                        }`}
                                        onClick={() => updateMember.mutate({ id: m.id, payload: { active: !m.active } })}
                                    >
                                        {m.active ? "Active" : "Disabled"}
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
