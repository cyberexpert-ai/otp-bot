# 📱 OTP Forward Bot

A production-ready Telegram bot that assigns virtual phone numbers to users and automatically posts received OTPs to a public channel.

---

## ✨ Features

- `/number` in group → bot calls API, buys a number, assigns to user
- One number per user at a time
- Auto-polls for incoming SMS every 5 seconds
- Extracts OTP and posts beautifully formatted message to public channel
- Tap OTP in channel to copy it
- Admin panel with balance check, country browser, file manager, provider switcher
- Supports **5sim** and **SMSPool** providers
- Country files auto-saved (`numbers/India.txt`, `numbers/Venezuela.txt`, etc.)
- Deploys easily on **Render.com**

---

## 🚀 Setup

### 1. Create Bot & Channel

1. Open [@BotFather](https://t.me/BotFather) → `/newbot` → copy **BOT_TOKEN**
2. Create a **public Telegram channel** (e.g. `@MyOtpChannel`)
3. Add your bot as **Administrator** in the channel (with post permission)
4. Create a **group** for users → add bot as admin
5. Get your **ADMIN_USER_ID**: message [@userinfobot](https://t.me/userinfobot)
6. Get **GROUP_ID**: add [@RawDataBot](https://t.me/RawDataBot) to group, copy the chat id

### 2. Get API Keys

- **5sim**: [https://5sim.net](https://5sim.net) → Profile → API Key
- **SMSPool**: [https://smspool.net](https://smspool.net) → Dashboard → API

### 3. Configure .env

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
BOT_TOKEN=123456:ABC...
CHANNEL_ID=@MyOtpChannel
GROUP_ID=-1001234567890
ADMIN_USER_ID=123456789
FIVESIM_API_KEY=your_key
SMSPOOL_API_KEY=your_key
```

### 4. Install & Run

```bash
npm install
npm start
```

---

## 🌐 Deploy on Render.com

1. Push this project to GitHub
2. Go to [render.com](https://render.com) → **New Web Service**
3. Connect your GitHub repo
4. Set **Build Command**: `npm install`
5. Set **Start Command**: `npm start`
6. Add all **Environment Variables** from `.env`
7. Click **Deploy**

> Render free tier sleeps after inactivity. Use **paid plan** or set up an external ping (e.g. UptimeRobot) to keep it alive.

---

## 🛠️ Admin Commands

| Command | Description |
|--------|-------------|
| `/admin` | Open admin panel |
| `/buynumber india any` | Manually buy a number |
| `/stats` | View bot statistics |

**Admin Panel Options:**
- 💰 Check balance on active provider
- 🌍 Browse available countries from API live
- 📁 View & post country files to channel
- 🔌 Switch between 5sim / SMSPool
- 📊 Stats dashboard
- 🗑️ Clear all user assignments

---

## 👤 User Flow

1. User goes to group → types `/number`
2. Bot shows country list (fetched live from API)
3. User taps a country
4. Bot buys number via API, assigns to user
5. Bot polls for SMS every 5 seconds
6. When OTP arrives → posts to channel with copy button
7. User is also notified privately

---

## 📁 Project Structure

```
otp-bot/
├── src/
│   ├── index.js              # Main bot entry
│   ├── config.js             # Config from .env
│   ├── database.js           # JSON file-based storage
│   ├── handlers/
│   │   ├── admin.js          # Admin panel & commands
│   │   ├── user.js           # /number, /cancel, /status
│   │   └── otp.js            # Polling & OTP posting
│   ├── providers/
│   │   ├── index.js          # Unified provider interface
│   │   ├── fivesim.js        # 5sim API
│   │   └── smspool.js        # SMSPool API
│   └── utils/
│       ├── otpDetector.js    # OTP regex extraction
│       ├── formatter.js      # Channel message builder
│       └── logger.js         # Winston logger
├── data/                     # DB stored here (auto-created)
├── numbers/                  # Country .txt files (auto-created)
├── .env.example
├── render.yaml
└── package.json
```

---

## 📋 Notes

- Each user can hold **one number at a time**
- Numbers auto-expire after `OTP_WAIT_MINUTES` (default: 20 min)
- All number files saved in `numbers/` folder per country
- `data/db.json` stores all assignments and stats
- Add `data/` and `numbers/` to `.gitignore` (already done)
