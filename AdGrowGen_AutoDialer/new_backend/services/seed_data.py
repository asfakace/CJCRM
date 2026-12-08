"""Rich demo data so every module is clickable out of the box.
`seed_if_empty()` runs at backend startup; `python seed.py --reset` re-seeds from scratch."""

import logging
from datetime import timedelta

from lib.db import db
from models.ads import AdAccount, Campaign, CampaignDelivery
from models.automation import AutomationRule
from models.calling import CallLog
from models.common import utcnow
from models.lead import Lead, LeadNote
from models.support import Ticket, VoiceAgentSettings
from models.user import User
from services.automation_engine import dispatch, rule_matches
from services.security import hash_password

logger = logging.getLogger(__name__)

DEMO_USERS = [
    ("Aisha Kapoor", "admin@adgrowgen.com", "Admin@123", "admin", "+91 98200 11111"),
    ("Ravi Kumar", "sales@adgrowgen.com", "Sales@123", "sales", "+91 98200 22222"),
    ("Neha Gupta", "support@adgrowgen.com", "Support@123", "support", "+91 98200 33333"),
    ("Sameer Khan", "sameer@adgrowgen.com", "Sales@123", "sales", "+91 98200 44444"),
]

# name, phone, email, source, requirement, status, deal, city, campaign, days_ago, follow_up_hours
LEADS = [
    ("Rohan Mehta", "+91 98765 43210", "rohan.mehta@gmail.com", "meta", "3BHK apartment in Whitefield, budget ₹1.2 Cr", "new", 0, "Bengaluru", "Diwali Home Fest 2026", 0, None),
    ("Priya Sharma", "+91 99001 23456", "priya@glowdental.in", "google", "SEO + Google Ads retainer for dental clinic", "contacted", 0, "Pune", "Dental Clinic Search", 1, None),
    ("Arjun Nair", "+91 98450 67891", "arjun.nair@finedge.co", "linkedin", "CRM rollout for a 40-member sales team", "qualified", 0, "Kochi", "B2B CRM Decision Makers", 2, None),
    ("Sneha Iyer", "+91 97390 11223", "sneha@urbannest.in", "website", "Website redesign with lead funnel", "won", 185000, "Chennai", "", 3, None),
    ("Vikram Singh", "+91 98111 44556", "", "meta", "Franchise enquiry — cloud kitchen", "new", 0, "Delhi", "Franchise Leads Q4", 0, None),
    ("Ananya Reddy", "+91 90000 77881", "ananya.r@outlook.com", "google", "Interior design consultation for 2BHK", "contacted", 0, "Hyderabad", "Interiors — Search", 4, 26),
    ("Karthik Rao", "+91 96635 22110", "karthik@saasbridge.io", "linkedin", "B2B lead generation for SaaS product", "won", 420000, "Bengaluru", "B2B CRM Decision Makers", 6, None),
    ("Meera Joshi", "+91 93210 55667", "meera.joshi@gmail.com", "website", "Wedding photography package", "lost", 0, "Mumbai", "", 8, None),
    ("Aditya Kulkarni", "+91 98220 33445", "aditya.k@gmail.com", "meta", "Admission enquiry — weekend MBA batch", "new", 0, "Pune", "Weekend MBA Admissions", 1, None),
    ("Fatima Sheikh", "+91 98670 88990", "fatima@sunpeak.in", "google", "Solar rooftop installation, 5 kW", "qualified", 0, "Ahmedabad", "Solar Rooftop — Search", 5, 4),
    ("Rahul Verma", "+91 99887 66554", "rahul.verma@logiq.in", "linkedin", "Enterprise WhatsApp API integration", "contacted", 0, "Gurugram", "B2B CRM Decision Makers", 9, 50),
    ("Divya Pillai", "+91 94470 12345", "", "website", "Gym membership — annual plan", "new", 0, "Thiruvananthapuram", "", 2, None),
    ("Imran Qureshi", "+91 98190 77654", "imran@qureshiexports.com", "meta", "Export catalogue ads for Middle East buyers", "won", 96000, "Surat", "Franchise Leads Q4", 11, None),
    ("Kavya Menon", "+91 97450 33221", "kavya.menon@gmail.com", "google", "Home loan balance transfer", "new", 0, "Kochi", "Home Loan BT — Search", 13, None),
]

NOTES = {
    "Priya Sharma": ["Spoke briefly — wants a proposal for ₹40k/month retainer. Decision maker is Dr. Sharma."],
    "Arjun Nair": ["Demo done with ops head. Needs WhatsApp + calling queue. Sending pricing on Monday."],
    "Ananya Reddy": ["Asked to call back tomorrow evening after 6 PM."],
    "Fatima Sheikh": ["Site survey requested. Roof area ~600 sq ft.", "Shared subsidy details over WhatsApp."],
    "Rahul Verma": ["Gatekeeper answered; CTO travelling till Thursday."],
    "Sneha Iyer": ["Signed proposal, 50% advance received."],
}

RULES = [
    AutomationRule(name="Instant WhatsApp Welcome", channel="whatsapp", sources=[],
                   template="Hi {{name}}, thanks for your enquiry about {{requirement}}! I'm from the AdGrowGen team — "
                            "our specialist will call you within 10 minutes on {{phone}}. Reply 1 to book a slot."),
    AutomationRule(name="Email Brochure Follow-up", channel="email", sources=[],
                   subject="Thanks for reaching out, {{first_name}}",
                   template="Hi {{name}},\n\nThanks for your enquiry via {{source}}. We've attached our brochure for "
                            "{{requirement}}. Your dedicated advisor will reach out shortly.\n\nTeam AdGrowGen"),
    AutomationRule(name="LinkedIn B2B Fast-track", channel="whatsapp", sources=["linkedin"],
                   template="Hi {{first_name}}, saw your interest on LinkedIn in {{requirement}}. "
                            "Would a 15-min call with our solutions lead work today?"),
]

TICKETS = [
    ("Meta lead form not syncing since morning", "Ravindra Traders", "+91 98450 11122", "Leads from the Diwali form stopped appearing in CRM after 9 AM.", "email", "high", "open", ""),
    ("WhatsApp template rejected by Meta", "Glow Dental Studio", "+91 99001 23456", "Our appointment reminder template got rejected. Need help rewording.", "whatsapp", "medium", "in_progress", "Neha Gupta"),
    ("Need GST invoice for October ad spend", "UrbanNest Realty", "+91 97390 11223", "Please share consolidated invoice with GSTIN.", "email", "low", "resolved", "Neha Gupta"),
    ("IVR call drops after 30 seconds", "FitHub Gyms", "+91 94470 12345", "Inbound calls disconnect around the 30s mark.", "voice", "high", "open", ""),
    ("Add two new sales users to our account", "SunPeak Solar", "+91 98670 88990", "Need logins for two new tele-callers.", "web", "medium", "in_progress", "Aisha Kapoor"),
]

VOICE_PROMPT = """AdGrowGen is an all-in-one lead growth platform for Indian businesses.
Plans: Starter ₹4,999/month (1 ad account, 2 users), Growth ₹12,999/month (3 ad platforms, 10 users, WhatsApp automation), Scale ₹29,999/month (unlimited users, AI voice agent, dedicated manager).
Support hours: Mon–Sat, 9 AM to 8 PM IST. Urgent issues: support@adgrowgen.com.
Common fixes: If Meta leads stop syncing, reconnect the Meta account in Ad Hub and regenerate the access token. WhatsApp templates must be approved by Meta (24–48 hrs).
Refunds: pro-rated within 7 days of renewal. GST invoices are emailed on the 1st of each month."""


async def seed_all() -> None:
    now = utcnow()
    users = [User(name=n, email=e, password_hash=hash_password(p), role=r, phone=ph) for n, e, p, r, ph in DEMO_USERS]
    await db.users.insert_many([u.model_dump() for u in users])
    agent_names = ["Ravi Kumar", "Sameer Khan"]

    leads: list[Lead] = []
    for i, (name, phone, email, src, req, status, deal, city, camp, days, fu) in enumerate(LEADS):
        created = now - timedelta(days=days, hours=i % 5, minutes=7 * i)
        notes = [LeadNote(text=t, author=agent_names[i % 2], created_at=created + timedelta(hours=2 + k))
                 for k, t in enumerate(NOTES.get(name, []))]
        leads.append(Lead(
            name=name, phone=phone, email=email, source=src, requirement=req, status=status, deal_value=deal,
            city=city, campaign=camp, assigned_to=agent_names[i % 2] if status != "new" else "", notes=notes,
            next_follow_up=now + timedelta(hours=fu) if fu else None,
            last_disposition="won" if status == "won" else ("callback" if fu else None),
            call_count=len(notes), created_at=created, updated_at=created,
        ))
    await db.leads.insert_many([lead.model_dump() for lead in leads])

    await db.automation_rules.insert_many([r.model_dump() for r in RULES])
    for lead in sorted(leads, key=lambda x: x.created_at)[-8:]:
        for rule in RULES:
            if rule_matches(rule, lead):
                log = await dispatch(rule, lead)
                await db.dispatch_logs.update_one({"id": log.id}, {"$set": {"created_at": lead.created_at + timedelta(seconds=4)}})

    sales = users[1]
    by_name = {lead.name: lead for lead in leads}
    calls = [
        ("Sneha Iyer", "won", "Closed website redesign deal.", 185000, None, 412, 3),
        ("Karthik Rao", "won", "Signed annual lead-gen contract.", 420000, None, 655, 6),
        ("Ananya Reddy", "callback", "Busy at work, call after 6 PM.", 0, now + timedelta(hours=26), 48, 0),
        ("Priya Sharma", "interested", "Wants proposal by Friday.", 0, None, 236, 0),
        ("Rahul Verma", "no_answer", "No answer, rang out.", 0, now + timedelta(hours=50), 30, 1),
    ]
    await db.calls.insert_many([CallLog(
        lead_id=by_name[n].id, lead_name=n, lead_phone=by_name[n].phone, agent_id=sales.id, agent_name=sales.name,
        disposition=d, notes=t, deal_value=v, follow_up_at=f, duration_sec=s,
        created_at=now - timedelta(days=ago, minutes=15),
    ).model_dump() for n, d, t, v, f, s, ago in calls])

    accounts = [
        AdAccount(id="meta", platform="meta", label="Meta Ads (Facebook & Instagram)", connected=True,
                  app_id="1029384756123", account_id="act_558812340091", access_token="EAAGm0PX4ZCpsBAJ3seeded0demo",
                  connected_at=now - timedelta(days=20), monthly_spend=245000,
                  leads_synced=sum(1 for lead in leads if lead.source == "meta")),
        AdAccount(id="google", platform="google", label="Google & YouTube Ads", connected=True,
                  app_id="google-ads-client-7781", account_id="482-119-7730", access_token="ya29.a0seeded-demo-token",
                  connected_at=now - timedelta(days=12), monthly_spend=182500,
                  leads_synced=sum(1 for lead in leads if lead.source == "google")),
        AdAccount(id="linkedin", platform="linkedin", label="LinkedIn Ads", connected=False),
    ]
    await db.ad_accounts.insert_many([a.model_dump() for a in accounts])

    campaigns = [
        Campaign(title="Diwali Home Fest 2026", copy_text="Festive offers on 2 & 3BHK homes in Whitefield. Zero brokerage, assured gifts on booking!",
                 image_url="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800", cta="Get Quote",
                 daily_budget=8000, platforms=["meta"], deliveries=[CampaignDelivery(platform="meta", external_id="meta_238114901")],
                 impressions=184200, clicks=6120, leads=212, created_by="Aisha Kapoor", created_at=now - timedelta(days=10)),
        Campaign(title="Dental Clinic Search — Pune", copy_text="Painless root canal & smile makeovers. Book a free consultation today.",
                 image_url="https://images.unsplash.com/photo-1606811971618-4486d14f3f99?w=800", cta="Book Now",
                 daily_budget=3500, platforms=["google"], deliveries=[CampaignDelivery(platform="google", external_id="gads_99120334")],
                 impressions=52300, clicks=2810, leads=94, created_by="Aisha Kapoor", created_at=now - timedelta(days=7)),
        Campaign(title="Weekend MBA Admissions", copy_text="Executive weekend MBA for working professionals. Scholarships up to 40% — apply now.",
                 image_url="https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800", cta="Apply Now",
                 daily_budget=5000, platforms=["meta", "google"], status="paused",
                 deliveries=[CampaignDelivery(platform="meta", external_id="meta_238117755", status="paused"),
                             CampaignDelivery(platform="google", external_id="gads_99124410", status="paused")],
                 impressions=96400, clicks=3020, leads=131, created_by="Aisha Kapoor", created_at=now - timedelta(days=15)),
    ]
    await db.campaigns.insert_many([c.model_dump() for c in campaigns])

    await db.tickets.insert_many([Ticket(
        number=f"TKT-{1001 + i}", subject=s, customer_name=c, customer_phone=p, description=d, channel=ch,
        priority=pr, status=st, assignee=a, created_at=now - timedelta(hours=6 * (5 - i)), updated_at=now - timedelta(hours=3 * (5 - i)),
    ).model_dump() for i, (s, c, p, d, ch, pr, st, a) in enumerate(TICKETS)])

    await db.settings.insert_one({"key": "voice_agent", **VoiceAgentSettings(
        enabled=True, agent_name="Aria", calls_handled=128,
        greeting="Namaste! You've reached AdGrowGen support. I'm Aria — how can I help you today?",
        prompt=VOICE_PROMPT,
    ).model_dump()})


async def seed_if_empty() -> None:
    try:
        if await db.users.count_documents({}) == 0:
            await seed_all()
            logger.info("Seeded AdGrowGen demo data")
    except Exception as exc:
        logger.error("seed failed: %s", exc)
