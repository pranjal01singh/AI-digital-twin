# 🚀 Fully Automated Triage Setup — AI Digital Twin

## ✨ Ab Manual Run Karne Ki Bilkul Zaroorat Nahi Hai!

Aapka system ab **200% Fully Automated** ho chuka hai:
1. **Startup Pe Turant Mail Fetch:** Jaise hi project start hoga, **turant (within 3 seconds)** saare connected users ke inboxes automatically scan aur fetch honge.
2. **Har 30 Minute Mein Auto-Fetch:** Har 30 minute baad system automatically background mein bina kisi manual click ke nayi emails fetch karega.
3. **No Duplicate Processing:** Jo emails pehle process ho chuki hain, system unhe automatically detect karke skip kar dega — sirf fresh unread emails hi AI ke paas jayengi.

---

## 🏗️ Yeh Kaise Kaam Karta Hai?

```
                               ┌──────────────────────────────────────────────┐
                               │       PROJECT START (npm run dev / start.bat)│
                               └──────────────────────┬───────────────────────┘
                                                      │
                       ┌──────────────────────────────┴─────────────────────────────┐
                       ▼                                                            ▼
         [1. Backend Auto-Scheduler]                                  [2. n8n Engine]
                       │                                                            │
    • Server start hote hi turant fetch                        • "On Project / n8n Start" Trigger
    • Har 30 minute background interval                        • "Every 30 Minutes" Schedule Trigger
                       │                                                            │
                       └──────────────────────────────┬─────────────────────────────┘
                                                      │
                                                      ▼
                                       GET /n8n/users (Sabhi Users)
                                                      │
                                                      ▼
                                      POST /n8n/triage/:userId (Per-User)
                                                      │
                       ┌──────────────────────────────┴─────────────────────────────┐
                       │                                                            │
                       ▼                                                            ▼
               Gmail (Unread Emails)                                        Gemini AI Classification
                       │                                                            │
                       ▼                                                            ▼
          Google Calendar (Auto Meetings)                               MongoDB ActionHistory + Slack
```

---

## ⚡ Project Kaise Start Karein? (Option 1 ya Option 2)

### Option 1 (Sabse Aasan — One Click):
Project root folder mein **`start.bat`** ko double-click karein:
- Backend, Frontend, aur n8n teeno apne aap alag terminal windows mein start ho jayenge.
- Project start hote hi emails fetch hona shuru ho jayengi!

### Option 2 (Normal Terminal):
Agar aap alag-alag terminal use karte hain:
1. **Terminal 1:** `cd backend && npm run dev`
2. **Terminal 2:** `cd frontend && npm run dev`
3. **Terminal 3:** `n8n`

Backend terminal mein aapko turant yeh log dikhega:
```
[Auto-Triage] 🚀 Project started! Running initial email fetch for all users...
[Auto-Triage] ✅ Startup email fetch complete: 1 new emails processed, 0 skipped.
```
Aur har 30 minute baad:
```
[Auto-Triage] ⏰ Running 30-minute scheduled email fetch for all users...
```

---

## 🤖 n8n Workflow Configuration (Already Configured)

Dono workflows `n8n-orchestrator-workflow.json` aur `n8n-workflow.json` update kar diye gaye hain aur n8n database mein **Active** set kar diye gaye hain:

- **Trigger 1: `On Project / n8n Start`** → Jaise hi n8n boot hota hai ya workflow activate hota hai, ye turant trigger hota hai.
- **Trigger 2: `Every 30 Minutes`** → Schedule engine har 30 minute baad ise automatically trigger karta hai.
- **Trigger 3: `Manual / Webhook Trigger`** → Path `http://localhost:5678/webhook/auto-triage` se kabhi bhi manually call kiya ja sakta hai.

### Workflows Check Karne Ka Tarika:
1. Browser mein open karein: **`http://localhost:5678`**
2. Workflows list mein aapko dikhega:
   - **`🗓️ Digital Twin — Orchestrator`** (Active toggle ON ✅)
   - **`🤖 Digital Twin — Per-User Triage`** (Active toggle ON ✅)
3. Kisi button ko dabane ki zaroorat nahi hai — schedule aur startup triggers background mein automatically run karte rahenge!

---

## 🔒 Security & Secrets

| Parameter | Value | Description |
|-----------|-------|-------------|
| **Secret Header** | `x-n8n-secret` | `dt_n8n_secret_2026` (backend `.env` mein configured) |
| **Max Emails Per Cycle** | `5` | `EMAILS_PER_CYCLE=5` (.env mein adjust kar sakte hain) |
| **Interval** | `30 minutes` | Default 30 min |
