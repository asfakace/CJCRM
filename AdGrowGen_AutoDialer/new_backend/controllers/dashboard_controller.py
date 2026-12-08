from datetime import timedelta

from lib.db import db
from models.common import utcnow
from models.lead import Lead
from schemas.dashboard import DailyStat, DashboardOut, SourceStat, StatusStat

SOURCES = ["meta", "google", "linkedin", "website", "manual"]
STATUSES = ["new", "contacted", "qualified", "won", "lost"]


async def overview() -> DashboardOut:
    leads = [Lead(**d) for d in await db.leads.find({}, {"_id": 0, "notes": 0}).to_list(5000)]
    won = [lead for lead in leads if lead.status == "won"]
    source_breakdown = [
        SourceStat(source=s, leads=sum(1 for x in leads if x.source == s),
                   won=sum(1 for x in won if x.source == s), value=sum(x.deal_value for x in won if x.source == s))
        for s in SOURCES
    ]
    source_breakdown = [s for s in source_breakdown if s.source != "manual" or s.leads]
    today = utcnow().date()
    days = [today - timedelta(days=i) for i in range(13, -1, -1)]
    daily = [DailyStat(date=d.isoformat(), count=sum(1 for x in leads if x.created_at.date() == d)) for d in days]
    now = utcnow()
    return DashboardOut(
        total_leads=len(leads),
        sales_won=sum(x.deal_value for x in won),
        won_count=len(won),
        conversion_rate=round(100 * len(won) / len(leads), 1) if leads else 0,
        active_campaigns=await db.campaigns.count_documents({"status": "active"}),
        open_tickets=await db.tickets.count_documents({"status": {"$in": ["open", "in_progress"]}}),
        pending_callbacks=sum(1 for x in leads if x.next_follow_up and x.next_follow_up > now and x.status not in ("won", "lost")),
        source_breakdown=source_breakdown,
        status_breakdown=[StatusStat(status=s, count=sum(1 for x in leads if x.status == s)) for s in STATUSES],
        daily_leads=daily,
        recent_leads=sorted(leads, key=lambda x: x.created_at, reverse=True)[:6],
    )
