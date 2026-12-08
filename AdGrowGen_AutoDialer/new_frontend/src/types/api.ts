export type Role = "admin" | "sales" | "support";
export type LeadSource = "meta" | "google" | "linkedin" | "website" | "manual";
export type LeadStatus = "new" | "contacted" | "qualified" | "won" | "lost";
export type Disposition = "interested" | "callback" | "no_answer" | "won";
export type AdPlatform = "meta" | "google" | "linkedin";
export type TicketStatus = "open" | "in_progress" | "resolved";
export type TicketPriority = "low" | "medium" | "high";
export type TicketChannel = "voice" | "whatsapp" | "email" | "web";
export type AutomationChannel = "whatsapp" | "email";

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: Role;
}

export interface HealthStatus {
    status: string;
    database: string;
    db_name: string;
}

export interface LeadNote {
    id: string;
    text: string;
    author: string;
    created_at: string;
}

export interface Lead {
    id: string;
    name: string;
    phone: string;
    email: string;
    source: LeadSource;
    requirement: string;
    status: LeadStatus;
    deal_value: number;
    city: string;
    campaign: string;
    assigned_to: string;
    notes: LeadNote[];
    next_follow_up: string | null;
    last_disposition: Disposition | null;
    call_count: number;
    created_at: string;
    updated_at: string;
}

export interface SourceStat {
    source: string;
    leads: number;
    won: number;
    value: number;
}

export interface StatusStat {
    status: string;
    count: number;
}

export interface DailyStat {
    date: string;
    count: number;
}

export interface DashboardOut {
    total_leads: number;
    sales_won: number;
    won_count: number;
    conversion_rate: number;
    active_campaigns: number;
    open_tickets: number;
    pending_callbacks: number;
    source_breakdown: SourceStat[];
    status_breakdown: StatusStat[];
    daily_leads: DailyStat[];
    recent_leads: Lead[];
}

export interface CallLog {
    id: string;
    lead_id: string;
    lead_name: string;
    lead_phone: string;
    agent_id: string;
    agent_name: string;
    disposition: Disposition;
    notes: string;
    deal_value: number;
    follow_up_at: string | null;
    duration_sec: number;
    created_at: string;
}

export interface CallingStats {
    calls_today: number;
    won_today: number;
    won_value_today: number;
    queue_size: number;
}

export interface QueueOut {
    queue: Lead[];
    callbacks: Lead[];
    recent_calls: CallLog[];
    stats: CallingStats;
}

export interface DialDispatchOut {
    ok: boolean;
    lead: Lead;
    tel_uri: string;
    dispatched_by: string;
    mode: string;
}

export interface DispatchLog {
    id: string;
    rule_id: string;
    rule_name: string;
    channel: AutomationChannel;
    lead_id: string;
    lead_name: string;
    recipient: string;
    message: string;
    status: "sent" | "skipped";
    detail: string;
    created_at: string;
}

export interface LeadIntakeResult {
    lead: Lead;
    dispatches: DispatchLog[];
}

export interface LeadImportResult {
    imported: number;
    skipped: number;
    errors: string[];
    leads: Lead[];
}

export interface AdAccountOut {
    id: AdPlatform;
    platform: AdPlatform;
    label: string;
    connected: boolean;
    app_id: string;
    account_id: string;
    access_token_masked: string;
    verify_token: string;
    webhook_path: string;
    connected_at: string | null;
    monthly_spend: number;
    leads_synced: number;
}

export interface CampaignDelivery {
    platform: AdPlatform;
    external_id: string;
    status: "live" | "paused";
}

export interface Campaign {
    id: string;
    title: string;
    copy_text: string;
    image_url: string;
    cta: string;
    daily_budget: number;
    platforms: AdPlatform[];
    deliveries: CampaignDelivery[];
    status: "active" | "paused";
    impressions: number;
    clicks: number;
    leads: number;
    created_by: string;
    created_at: string;
}

export interface AutomationRule {
    id: string;
    name: string;
    channel: AutomationChannel;
    sources: LeadSource[];
    subject: string;
    template: string;
    enabled: boolean;
    archived: boolean;
    sent_count: number;
    created_at: string;
}

export interface Ticket {
    id: string;
    number: string;
    subject: string;
    customer_name: string;
    customer_phone: string;
    description: string;
    channel: TicketChannel;
    priority: TicketPriority;
    status: TicketStatus;
    assignee: string;
    created_at: string;
    updated_at: string;
}

export interface VoiceAgentSettings {
    enabled: boolean;
    agent_name: string;
    greeting: string;
    prompt: string;
    calls_handled: number;
    updated_at: string;
}

export interface MemberOut {
    id: string;
    name: string;
    email: string;
    role: Role;
    phone: string;
    active: boolean;
    created_at: string;
}
