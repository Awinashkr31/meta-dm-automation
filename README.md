# Meta DM Automation

A multi-tenant Instagram automation platform built with Node.js and Express, using the Meta / Instagram Graph API. It automates Instagram DM workflows with comment triggers, a built-in CRM and lead service, analytics, and AI-powered conversation flows — designed as a policy-compliant automation system (per the project description in `package.json`).

## Tech Stack

- **Runtime / framework:** Node.js, Express 4
- **Database:** SQLite (`better-sqlite3`)
- **Auth & security:** JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `helmet`, `cors`
- **Config & logging:** `dotenv`, `winston`

## Project Structure

- `server.js` — entry point: Express server with webhook handling, REST API, and the admin dashboard
- `routes/` — `webhook.js` (Meta webhook endpoints), `auth.js`, `api.js` (JWT-protected), `admin.js`
- `services/` — `automationEngine.js`, `messagingEngine.js`, `instagramAPI.js`, `instagramService.js`, `leadService.js`, `rateLimiter.js`
- `controllers/`, `middleware/`, `utils/` — request handlers, auth middleware, and logging helpers
- `database/` and `migrate_db.js` — SQLite setup and migration
- `config/` — configuration loaded from environment variables

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your Meta / Instagram credentials and settings (for example `PAGE_ACCESS_TOKEN`, `PAGE_ID`, `INSTAGRAM_ACCOUNT_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, and the rate-limit values).

3. Start the server:

   ```bash
   npm start
   ```

   For development with auto-reload: `npm run dev` (uses `nodemon`).

## Features (as implemented in the code)

- Instagram webhook handling with signature verification (raw-body parsing is preserved in `server.js` for this)
- Automation and messaging engines with configurable per-hour / per-user rate limits
- JWT-protected REST API and an admin dashboard served by the same Express app
- Lead management service (`services/leadService.js`) alongside the messaging workflows
