from pydantic import BaseModel

from models.lead import Lead


class SourceStat(BaseModel):
    source: str
    leads: int
    won: int
    value: float


class StatusStat(BaseModel):
    status: str
    count: int


class DailyStat(BaseModel):
    date: str
    count: int


class DashboardOut(BaseModel):
    total_leads: int
    sales_won: float
    won_count: int
    conversion_rate: float
    active_campaigns: int
    open_tickets: int
    pending_callbacks: int
    source_breakdown: list[SourceStat]
    status_breakdown: list[StatusStat]
    daily_leads: list[DailyStat]
    recent_leads: list[Lead]
