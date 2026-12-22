const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./db');

// Load .env file if present (without overriding platform env vars)
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'dhanunjai';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Dhanunjai@2026';
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'portfolio_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.webp': 'image/webp',
};

// Simple in-memory rate limiters
const loginAttempts = new Map();
const contactAttempts = new Map();

function isRateLimited(store, ip, maxRequests, windowMs) {
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry || now - entry.windowStart > windowMs) {
    store.set(ip, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  return entry.count > maxRequests;
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to keep timing consistent
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSession(username) {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeMatch(sig, expectedSig)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.u || typeof data.exp !== 'number' || Date.now() > data.exp) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  return verifySession(cookies[COOKIE_NAME]);
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function formatProjectRow(row) {
  let tags = [];
  try {
    tags = JSON.parse(row.tags);
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    tags: Array.isArray(tags) ? tags : [],
    github: row.github_url || '',
    live: row.live_url || '',
    createdAt: row.created_at,
  };
}

function validateUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function serveStaticFile(reqPath, res) {
  const cleanPath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, `.${cleanPath}`);

  // Prevent path traversal outside PUBLIC_DIR
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

async function handleRequest(req, res) {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method || 'GET';
  const ip = getClientIp(req);

  try {
    // ---- PUBLIC API: GET /api/profile ----
    if (pathname === '/api/profile' && method === 'GET') {
      const rows = db.prepare('SELECT key, value FROM settings').all();
      const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      return sendJson(res, 200, {
        profileImage: map.profile_image || '',
        fullName: map.full_name || 'DHANUNJAI VAMISETTI',
        roleLine: map.role_line || 'B.Tech ECE Graduate • Software & Conversational AI',
        heroHeadline: map.hero_headline || 'Crafting scalable software & AI.',
        tagline:
          map.tagline ||
          'Electronics & Communication Engineering graduate skilled in Java, Spring Boot, React, AWS, Dialogflow CX, Amazon Connect, IVR & Manual Testing.',
        email: map.email || 'dhanunjaivamisetti@gmail.com',
        phone: map.phone || '+91 9515072721',
        location: map.location || 'Hyderabad, Telangana, India',
        linkedin: map.linkedin || 'https://linkedin.com/in/dhanunjai-vamisetti-3b7778276',
        github: map.github || 'https://github.com/Dhanunujai123',
      });
    }

    // ---- ADMIN ONLY: PUT /api/admin/profile ----
    if (pathname === '/api/admin/profile' && method === 'PUT') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }
      const body = await readJsonBody(req);
      const allowedKeys = [
        ['fullName', 'full_name'],
        ['roleLine', 'role_line'],
        ['heroHeadline', 'hero_headline'],
        ['tagline', 'tagline'],
        ['email', 'email'],
        ['phone', 'phone'],
        ['location', 'location'],
        ['linkedin', 'linkedin'],
        ['github', 'github'],
      ];
      const upsert = db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      );
      for (const [jsonKey, dbKey] of allowedKeys) {
        if (typeof body[jsonKey] === 'string') {
          upsert.run(dbKey, body[jsonKey].trim().slice(0, 500));
        }
      }
      return sendJson(res, 200, { success: true });
    }

    // ---- ADMIN ONLY: POST /api/admin/profile-photo ----
    if (pathname === '/api/admin/profile-photo' && method === 'POST') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }

      const body = await readJsonBody(req, 3 * 1024 * 1024);
      const dataUrl = String(body.dataUrl || '');
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return sendJson(res, 400, {
          error: 'Please upload a valid PNG, JPG, or WebP image (max 2MB).',
        });
      }

      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 2 * 1024 * 1024) {
        return sendJson(res, 400, { error: 'Image must be 2MB or smaller.' });
      }

      const uploadsDir = path.join(PUBLIC_DIR, 'uploads');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      // Remove any previous profile image files
      for (const oldExt of ['png', 'jpg', 'webp']) {
        const oldPath = path.join(uploadsDir, `profile.${oldExt}`);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }

      const filename = `profile.${ext}`;
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);
      const publicUrl = `/uploads/${filename}?v=${Date.now()}`;

      db.prepare(
        "INSERT INTO settings (key, value) VALUES ('profile_image', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).run(publicUrl);

      return sendJson(res, 200, { success: true, profileImage: publicUrl });
    }

    // ---- ADMIN ONLY: DELETE /api/admin/profile-photo ----
    if (pathname === '/api/admin/profile-photo' && method === 'DELETE') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }
      const uploadsDir = path.join(PUBLIC_DIR, 'uploads');
      for (const ext of ['png', 'jpg', 'webp']) {
        const filePath = path.join(uploadsDir, `profile.${ext}`);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
      db.prepare("DELETE FROM settings WHERE key = 'profile_image'").run();
      return sendJson(res, 200, { success: true });
    }

    // ---- PUBLIC API: GET /api/resume ----
    if (pathname === '/api/resume' && method === 'GET') {
      const row = db.prepare("SELECT value FROM settings WHERE key = 'resume_url'").get();
      const fileRow = db.prepare("SELECT value FROM settings WHERE key = 'resume_filename'").get();
      const resumeUrl = row ? row.value : '';
      return sendJson(res, 200, {
        hasResume: Boolean(resumeUrl),
        resumeUrl,
        fileName: fileRow ? fileRow.value : 'Dhanunjai_Vamisetti_Resume.pdf',
      });
    }

    // ---- ADMIN ONLY: POST /api/admin/resume ----
    if (pathname === '/api/admin/resume' && method === 'POST') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }
      const body = await readJsonBody(req, 7 * 1024 * 1024);
      const dataUrl = String(body.dataUrl || '');
      const fileName = String(body.fileName || 'Dhanunjai_Vamisetti_Resume.pdf')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 80);
      const match = dataUrl.match(/^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return sendJson(res, 400, { error: 'Please upload a valid PDF file (max 5MB).' });
      }
      const buffer = Buffer.from(match[1], 'base64');
      if (buffer.length > 5 * 1024 * 1024) {
        return sendJson(res, 400, { error: 'Resume PDF must be 5MB or smaller.' });
      }
      const uploadsDir = path.join(PUBLIC_DIR, 'uploads');
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      fs.writeFileSync(path.join(uploadsDir, 'resume.pdf'), buffer);
      const publicUrl = `/uploads/resume.pdf?v=${Date.now()}`;
      const upsert = db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      );
      upsert.run('resume_url', publicUrl);
      upsert.run('resume_filename', fileName);
      return sendJson(res, 200, { success: true, resumeUrl: publicUrl, fileName });
    }

    // ---- ADMIN ONLY: DELETE /api/admin/resume ----
    if (pathname === '/api/admin/resume' && method === 'DELETE') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }
      const resumePath = path.join(PUBLIC_DIR, 'uploads', 'resume.pdf');
      if (fs.existsSync(resumePath)) fs.unlinkSync(resumePath);
      db.prepare("DELETE FROM settings WHERE key IN ('resume_url', 'resume_filename')").run();
      return sendJson(res, 200, { success: true });
    }

    // ---- PUBLIC API: GET /api/credentials ----
    if (pathname === '/api/credentials' && method === 'GET') {
      const rows = db
        .prepare('SELECT id, kind, meta, title, description FROM credentials ORDER BY id ASC')
        .all();
      return sendJson(res, 200, { credentials: rows });
    }

    // ---- ADMIN ONLY: POST /api/credentials ----
    if (pathname === '/api/credentials' && method === 'POST') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only owner can add credentials.' });
      }
      const body = await readJsonBody(req);
      const allowedKinds = new Set(['education', 'internship', 'certification']);
      const kind = allowedKinds.has(body.kind) ? body.kind : 'certification';
      const meta = String(body.meta || '').trim().slice(0, 80);
      const title = String(body.title || '').trim().slice(0, 140);
      const description = String(body.description || '').trim().slice(0, 500);
      if (!meta || !title) {
        return sendJson(res, 400, { error: 'Subtitle/Meta and Title are required.' });
      }
      const result = db
        .prepare('INSERT INTO credentials (kind, meta, title, description) VALUES (?, ?, ?, ?)')
        .run(kind, meta, title, description);
      return sendJson(res, 201, {
        credential: { id: Number(result.lastInsertRowid), kind, meta, title, description },
      });
    }

    // ---- ADMIN ONLY: DELETE /api/credentials/:id ----
    const credIdMatch = pathname.match(/^\/api\/credentials\/(\d+)$/);
    if (credIdMatch && method === 'DELETE') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only owner can delete credentials.' });
      }
      const id = Number(credIdMatch[1]);
      db.prepare('DELETE FROM credentials WHERE id = ?').run(id);
      return sendJson(res, 200, { success: true });
    }

    // ---- PUBLIC API: GET /api/skills ----
    if (pathname === '/api/skills' && method === 'GET') {
      const rows = db.prepare('SELECT id, name, group_key, highlight FROM skills ORDER BY id ASC').all();
      return sendJson(res, 200, {
        skills: rows.map((r) => ({
          id: r.id,
          name: r.name,
          group: r.group_key,
          highlight: Boolean(r.highlight),
        })),
      });
    }

    // ---- ADMIN ONLY: POST /api/skills ----
    if (pathname === '/api/skills' && method === 'POST') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only owner can add skills.' });
      }
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim().slice(0, 48);
      const allowedGroups = new Set(['ai', 'lang', 'backend', 'cloud']);
      const group = allowedGroups.has(body.group) ? body.group : 'cloud';
      const highlight = body.highlight ? 1 : 0;
      if (!name) {
        return sendJson(res, 400, { error: 'Skill name is required.' });
      }
      const result = db
        .prepare('INSERT INTO skills (name, group_key, highlight) VALUES (?, ?, ?)')
        .run(name, group, highlight);
      return sendJson(res, 201, {
        skill: { id: Number(result.lastInsertRowid), name, group, highlight: Boolean(highlight) },
      });
    }

    // ---- ADMIN ONLY: DELETE /api/skills/:id ----
    const skillIdMatch = pathname.match(/^\/api\/skills\/(\d+)$/);
    if (skillIdMatch && method === 'DELETE') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only owner can delete skills.' });
      }
      const id = Number(skillIdMatch[1]);
      db.prepare('DELETE FROM skills WHERE id = ?').run(id);
      return sendJson(res, 200, { success: true });
    }

    // ---- PUBLIC API: GET /api/projects ----
    if (pathname === '/api/projects' && method === 'GET') {
      const rows = db
        .prepare('SELECT * FROM projects ORDER BY sort_order ASC, id DESC')
        .all();
      return sendJson(res, 200, { projects: rows.map(formatProjectRow) });
    }

    // ---- PUBLIC API: POST /api/contact ----
    if (pathname === '/api/contact' && method === 'POST') {
      if (isRateLimited(contactAttempts, ip, 10, 15 * 60 * 1000)) {
        return sendJson(res, 429, {
          error: 'Too many requests. Please try again in a few minutes.',
        });
      }

      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const mobile = String(body.mobile || '').trim();
      const email = String(body.email || '').trim();
      const company = String(body.company || '').trim().slice(0, 100);
      const subject = String(body.subject || '').trim().slice(0, 80);
      const message = String(body.message || '').trim();

      if (name.length < 2 || name.length > 80) {
        return sendJson(res, 400, {
          error: 'Please enter your valid full name (2–80 characters).',
        });
      }

      if (mobile) {
        const digitsOnly = mobile.replace(/[\s\-+()]/g, '');
        if (!/^\d{10,15}$/.test(digitsOnly)) {
          return sendJson(res, 400, {
            error: 'Please enter a valid 10–15 digit phone number.',
          });
        }
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
        return sendJson(res, 400, {
          error: 'Please enter a valid work email address.',
        });
      }

      if (message.length > 1000) {
        return sendJson(res, 400, {
          error: 'Message must be under 1000 characters.',
        });
      }

      db.prepare(
        'INSERT INTO contacts (name, mobile, email, company, subject, message) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(name, mobile, email, company, subject, message);

      return sendJson(res, 201, {
        success: true,
        message: 'Thank you! Your message has been sent securely to Dhanunjai.',
      });
    }

    // ---- ADMIN AUTH: POST /api/admin/login ----
    if (pathname === '/api/admin/login' && method === 'POST') {
      if (isRateLimited(loginAttempts, ip, 6, 15 * 60 * 1000)) {
        return sendJson(res, 429, {
          error: 'Too many login attempts. Please wait 15 minutes.',
        });
      }

      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');

      const validUser = timingSafeMatch(username, ADMIN_USERNAME);
      const validPass = timingSafeMatch(password, ADMIN_PASSWORD);

      if (!validUser || !validPass) {
        return sendJson(res, 401, { error: 'Invalid username or password.' });
      }

      loginAttempts.delete(ip);
      const token = signSession(username);
      const isHttps =
        req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted;
      const cookieFlags = [
        `${COOKIE_NAME}=${encodeURIComponent(token)}`,
        'HttpOnly',
        'SameSite=Strict',
        'Path=/',
        `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
        isHttps ? 'Secure' : '',
      ]
        .filter(Boolean)
        .join('; ');

      return sendJson(
        res,
        200,
        { success: true, username },
        { 'Set-Cookie': cookieFlags }
      );
    }

    // ---- ADMIN AUTH: POST /api/admin/logout ----
    if (pathname === '/api/admin/logout' && method === 'POST') {
      return sendJson(
        res,
        200,
        { success: true },
        {
          'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
        }
      );
    }

    // ---- ADMIN AUTH: GET /api/admin/me ----
    if (pathname === '/api/admin/me' && method === 'GET') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { authenticated: false });
      }
      return sendJson(res, 200, { authenticated: true, username: admin.u });
    }

    // ---- ADMIN ONLY: GET /api/admin/contacts ----
    if (pathname === '/api/admin/contacts' && method === 'GET') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }
      const contacts = db
        .prepare('SELECT id, name, mobile, email, company, subject, message, created_at FROM contacts ORDER BY id DESC')
        .all();
      return sendJson(res, 200, { contacts });
    }

    // ---- ADMIN ONLY: DELETE /api/admin/contacts/:id ----
    const deleteContactMatch = pathname.match(/^\/api\/admin\/contacts\/(\d+)$/);
    if (deleteContactMatch && method === 'DELETE') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Owner login required.' });
      }
      const id = Number(deleteContactMatch[1]);
      db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
      return sendJson(res, 200, { success: true });
    }

    // ---- ADMIN ONLY: POST /api/projects ----
    if (pathname === '/api/projects' && method === 'POST') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only Dhanunjai can add projects.' });
      }

      const body = await readJsonBody(req);
      const category = String(body.category || '').trim();
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const rawTags = Array.isArray(body.tags)
        ? body.tags
        : String(body.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
      const tags = rawTags.slice(0, 8).map((t) => String(t).slice(0, 32));
      const github = validateUrl(body.github);
      const live = validateUrl(body.live);

      if (!category || !title || !description) {
        return sendJson(res, 400, {
          error: 'Category, title, and description are required.',
        });
      }
      if (github === null || live === null) {
        return sendJson(res, 400, {
          error: 'GitHub and Live URLs must start with http:// or https://.',
        });
      }

      const result = db
        .prepare(
          'INSERT INTO projects (category, title, description, tags, github_url, live_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0)'
        )
        .run(category, title, description, JSON.stringify(tags), github, live);

      const created = db
        .prepare('SELECT * FROM projects WHERE id = ?')
        .get(result.lastInsertRowid);
      return sendJson(res, 201, { project: formatProjectRow(created) });
    }

    // ---- ADMIN ONLY: PUT /api/projects/:id ----
    const projectIdMatch = pathname.match(/^\/api\/projects\/(\d+)$/);
    if (projectIdMatch && method === 'PUT') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only Dhanunjai can edit projects.' });
      }

      const id = Number(projectIdMatch[1]);
      const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
      if (!existing) {
        return sendJson(res, 404, { error: 'Project not found.' });
      }

      const body = await readJsonBody(req);
      const category = String(body.category || '').trim();
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const rawTags = Array.isArray(body.tags)
        ? body.tags
        : String(body.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
      const tags = rawTags.slice(0, 8).map((t) => String(t).slice(0, 32));
      const github = validateUrl(body.github);
      const live = validateUrl(body.live);

      if (!category || !title || !description) {
        return sendJson(res, 400, {
          error: 'Category, title, and description are required.',
        });
      }
      if (github === null || live === null) {
        return sendJson(res, 400, {
          error: 'GitHub and Live URLs must start with http:// or https://.',
        });
      }

      db.prepare(
        'UPDATE projects SET category = ?, title = ?, description = ?, tags = ?, github_url = ?, live_url = ? WHERE id = ?'
      ).run(category, title, description, JSON.stringify(tags), github, live, id);

      const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
      return sendJson(res, 200, { project: formatProjectRow(updated) });
    }

    // ---- ADMIN ONLY: DELETE /api/projects/:id ----
    if (projectIdMatch && method === 'DELETE') {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Unauthorized. Only Dhanunjai can delete projects.' });
      }
      const id = Number(projectIdMatch[1]);
      db.prepare('DELETE FROM projects WHERE id = ?').run(id);
      return sendJson(res, 200, { success: true });
    }

    // ---- STATIC FILES ----
    if (method === 'GET' || method === 'HEAD') {
      return serveStaticFile(pathname, res);
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Request payload too large.' });
    }
    if (err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Invalid JSON request body.' });
    }
    console.error('Server error:', err);
    return sendJson(res, 500, { error: 'Internal server error.' });
  }
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Portfolio server running at http://localhost:${PORT}`);
  });
}

module.exports = handleRequest;
