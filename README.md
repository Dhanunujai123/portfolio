# Dhanunjai Vamisetti — Personal Portfolio

A Light Classic, responsive full-stack portfolio website built with **Node.js** and **built-in SQLite (`node:sqlite`)**, featuring:
- **Public Portfolio (`/`)**: Displays your profile, selected projects (with category filtering), technical skills, education, internship, certifications, and a working contact form.
- **Private Contact Inbox**: Visitors submit their **Name**, **Mobile**, **Gmail**, and optional **Message**. Submissions are stored in SQLite (`data/portfolio.db`) and **only you** can view them after signing in.
- **Owner-Only Project Management (`/admin.html`)**: Protected by `HttpOnly` HMAC-signed session cookies so **only you** can add, edit, or delete projects.

## Run Locally

```bash
node server.js
```

Open:
- Portfolio: `http://localhost:3000`
- Owner Portal: `http://localhost:3000/admin.html`

## Default Owner Credentials (Local)
Configured in `.env` (which is git-ignored):
- **Username:** `dhanunjai`
- **Password:** `Dhanunjai@2026`

> **Important:** Before deploying live, set strong `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `SESSION_SECRET` environment variables on your hosting provider.

## Deploy Live for Free (Render / Railway / Koyeb)
Because this portfolio includes a real backend database for your private contact inbox and owner login, deploy it to a free Node.js host (instead of static-only GitHub Pages):
1. Push this folder to a **GitHub repository** (`.env` and `data/*.db` are automatically excluded by `.gitignore`).
2. Create a new **Web Service** on **Render.com** (or Railway / Koyeb) connected to your GitHub repo.
3. Set Build Command: *(leave empty or `npm install`)* and Start Command: `node server.js`.
4. Add Environment Variables in the host dashboard:
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`
5. Attach a small persistent disk mounted at `/opt/render/project/src/data` (or use your host's volume) so your SQLite database persists across redeploys.
