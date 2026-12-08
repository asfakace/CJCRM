import type { Role } from "@/types/api";

export interface NavItem {
    path: string;
    label: string;
    roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
    { path: "/", label: "Overview", roles: ["admin", "sales", "support"] },
    { path: "/calling", label: "Auto Dialer", roles: ["admin", "sales"] },
    { path: "/leads", label: "Leads CRM", roles: ["admin", "sales"] },
    { path: "/ads", label: "Ad Hub", roles: ["admin"] },
    { path: "/automation", label: "Automation", roles: ["admin"] },
    { path: "/support", label: "Support & AI Voice", roles: ["admin", "sales", "support"] },
    { path: "/team", label: "Team", roles: ["admin"] },
];

export function formatInr(amount: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(amount || 0);
}
