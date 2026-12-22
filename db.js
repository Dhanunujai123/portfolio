const fs = require('node:fs');
const path = require('node:path');

const dataDir = process.env.VERCEL
  ? '/tmp/portfolio-data'
  : path.join(__dirname, 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const INITIAL_PROJECTS = [
  {
    category: 'Backend & API Integration',
    title: 'OTP Verification System via SMS',
    description:
      'Built a secure 6-digit OTP authentication workflow using Java and Spring Boot with Twilio API integration, RESTful APIs, country-code support, and real-time backend validation.\n• Integrated Twilio Programmable SMS API for instant global OTP delivery with international country-code routing.\n• Designed RESTful Spring Boot endpoints for OTP generation, time-bound expiration, and tamper-safe verification.\n• Implemented real-time backend validation, retry throttling, and structured JSON error responses for seamless client integration.',
    tags: ['Java', 'Spring Boot', 'Twilio API', 'REST API', 'Authentication'],
    github_url: 'https://github.com/Dhanunujai123',
    live_url: '',
    sort_order: 1,
  },
  {
    category: 'Core Java & Database',
    title: 'Hospital Management System',
    description:
      'Enhanced a modular management system for patients, doctors, and appointments featuring full CRUD operations with JDBC and MySQL for real-time data storage and retrieval.\n• Architected clean OOP modules separating patient records, doctor schedules, and appointment bookings.\n• Built prepared-statement JDBC queries connected to MySQL to prevent SQL injection and ensure transactional integrity.\n• Streamlined real-time record lookup, updates, and appointment status tracking for faster clinical administration.',
    tags: ['Core Java', 'JDBC', 'MySQL', 'OOP', 'CRUD'],
    github_url: 'https://github.com/Dhanunujai123',
    live_url: '',
    sort_order: 2,
  },
  {
    category: 'Hardware & Communication',
    title: 'Arduino Li-Fi Morse Code System',
    description:
      'Developed a light-based wireless data transmission system using Arduino, LEDs, and photodiodes to encode text into Morse code signals and decode them at the receiver.\n• Engineered an Arduino transmitter that encodes alphanumeric text into high-speed modulated LED light pulses.\n• Built a photodiode-based optical receiver circuit that captures light variations and decodes Morse signals back into readable text.\n• Explored practical RF-free Li-Fi applications for interference-sensitive hospital environments and underwater communication.',
    tags: ['Arduino', 'Li-Fi', 'Photodiodes', 'Embedded C', 'Wireless'],
    github_url: 'https://github.com/Dhanunujai123',
    live_url: '',
    sort_order: 3,
  },
];

const INITIAL_SKILLS = [
  ['Dialogflow CX', 'ai', 1],
  ['Amazon Connect', 'ai', 1],
  ['Amazon Lex', 'ai', 1],
  ['IVR', 'ai', 1],
  ['Manual Testing', 'ai', 1],
  ['Core Java', 'lang', 0],
  ['Python', 'lang', 0],
  ['SQL', 'lang', 0],
  ['JavaScript', 'lang', 0],
  ['TypeScript', 'lang', 0],
  ['OOP & Collections', 'lang', 0],
  ['Multithreading', 'lang', 0],
  ['Exception Handling', 'lang', 0],
  ['Spring Boot', 'backend', 0],
  ['Spring Framework', 'backend', 0],
  ['Hibernate ORM', 'backend', 0],
  ['JDBC', 'backend', 0],
  ['Servlets & JSP', 'backend', 0],
  ['REST APIs', 'backend', 0],
  ['Node.js', 'backend', 0],
  ['React.js', 'cloud', 0],
  ['Angular.js', 'cloud', 0],
  ['HTML5 & CSS3', 'cloud', 0],
  ['Bootstrap 5', 'cloud', 0],
  ['AWS', 'cloud', 1],
  ['SAP ABAP', 'cloud', 0],
  ['SAP HANA', 'cloud', 0],
  ['GitHub', 'cloud', 0],
  ['Eclipse & STS', 'cloud', 0],
  ['VS Code', 'cloud', 0],
];

const INITIAL_CREDENTIALS = [
  [
    'education',
    '2020 – 2024 • CGPA: 7.56',
    'B.Tech, Electronics & Communication Engineering',
    'Sri Vasavi Engineering College, Tadepalligudem. Built strong foundations in embedded communication, signal systems, and software engineering.',
  ],
  [
    'internship',
    'Internship • AICTE',
    'Emerging Technologies (AI & Cloud)',
    'Hands-on exposure to artificial intelligence concepts, conversational workflows, and cloud platforms through AICTE.',
  ],
  [
    'certification',
    'Verified Credential • 360 digrii',
    'Java Full Stack Completion Certificate',
    'Completed intensive Java Full Stack training covering Core Java, JDBC, Servlets, JSP, Spring Boot, SQL, and frontend web technologies.',
  ],
  [
    'certification',
    'Verified Credential • APSSDC',
    'Andhra Pradesh State Skill Development Corporation',
    'Certified technical skill development program completion.',
  ],
  [
    'certification',
    'Verified Credential • AICTE Sponsored',
    'Space Club & Purple Techno Solutions',
    'AICTE-sponsored technical workshop and project certification.',
  ],
  [
    'certification',
    'Verified Credential • Edunet',
    'Edunet Foundation Certificate of Completion',
    'Successfully completed technical upskilling program with Edunet Foundation.',
  ],
  [
    'education',
    '2018 – 2020 • CGPA: 9.61',
    'Higher Secondary (Intermediate)',
    'AKRG Junior College, Nallajerla — graduated with 9.61 CGPA.',
  ],
  [
    'education',
    '2017 – 2018 • CGPA: 9.8',
    'Secondary School Certificate (SSC)',
    'ZPPH School, Singarajupalem — graduated with 9.8 CGPA.',
  ],
];

function detectBundledAssets() {
  const defaults = {};
  const uploadsDir = path.join(__dirname, 'public', 'uploads');
  for (const ext of ['jpg', 'png', 'webp']) {
    if (fs.existsSync(path.join(uploadsDir, `profile.${ext}`))) {
      defaults.profile_image = `/uploads/profile.${ext}`;
      break;
    }
  }
  if (fs.existsSync(path.join(uploadsDir, 'resume.pdf'))) {
    defaults.resume_url = '/uploads/resume.pdf';
    defaults.resume_filename = 'Dhanunjai_Vamisetti_Resume.pdf';
  }
  return defaults;
}

function createSqliteStore() {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(path.join(dataDir, 'portfolio.db'));

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      github_url TEXT DEFAULT '',
      live_url TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT DEFAULT '',
      email TEXT NOT NULL,
      company TEXT DEFAULT '',
      subject TEXT DEFAULT '',
      message TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      group_key TEXT NOT NULL DEFAULT 'cloud',
      highlight INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS credentials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL DEFAULT 'education',
      meta TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const contactCols = db.prepare('PRAGMA table_info(contacts)').all().map((c) => c.name);
  if (!contactCols.includes('company')) db.exec("ALTER TABLE contacts ADD COLUMN company TEXT DEFAULT ''");
  if (!contactCols.includes('subject')) db.exec("ALTER TABLE contacts ADD COLUMN subject TEXT DEFAULT ''");

  const upsertSetting = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING'
  );
  for (const [k, v] of Object.entries(detectBundledAssets())) {
    upsertSetting.run(k, v);
  }

  if (db.prepare('SELECT COUNT(*) AS count FROM projects').get().count === 0) {
    const ins = db.prepare(
      'INSERT INTO projects (category, title, description, tags, github_url, live_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const p of INITIAL_PROJECTS) {
      ins.run(p.category, p.title, p.description, JSON.stringify(p.tags), p.github_url, p.live_url, p.sort_order);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS count FROM skills').get().count === 0) {
    const ins = db.prepare('INSERT INTO skills (name, group_key, highlight) VALUES (?, ?, ?)');
    for (const [n, g, h] of INITIAL_SKILLS) ins.run(n, g, h);
  }

  if (db.prepare('SELECT COUNT(*) AS count FROM credentials').get().count === 0) {
    const ins = db.prepare('INSERT INTO credentials (kind, meta, title, description) VALUES (?, ?, ?, ?)');
    for (const [k, m, t, d] of INITIAL_CREDENTIALS) ins.run(k, m, t, d);
  }

  return {
    getSettingsMap() {
      const rows = db.prepare('SELECT key, value FROM settings').all();
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    },
    setSetting(key, value) {
      db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      ).run(key, value);
    },
    deleteSettings(keys) {
      const stmt = db.prepare('DELETE FROM settings WHERE key = ?');
      for (const k of keys) stmt.run(k);
    },
    getProjects() {
      return db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, id DESC').all();
    },
    getProjectById(id) {
      return db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    },
    createProject({ category, title, description, tags, github, live }) {
      const res = db
        .prepare('INSERT INTO projects (category, title, description, tags, github_url, live_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0)')
        .run(category, title, description, JSON.stringify(tags), github, live);
      return db.prepare('SELECT * FROM projects WHERE id = ?').get(res.lastInsertRowid);
    },
    updateProject(id, { category, title, description, tags, github, live }) {
      db.prepare('UPDATE projects SET category = ?, title = ?, description = ?, tags = ?, github_url = ?, live_url = ? WHERE id = ?')
        .run(category, title, description, JSON.stringify(tags), github, live, id);
      return db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    },
    deleteProject(id) {
      db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    },
    getSkills() {
      return db.prepare('SELECT id, name, group_key, highlight FROM skills ORDER BY id ASC').all();
    },
    createSkill({ name, group, highlight }) {
      const res = db.prepare('INSERT INTO skills (name, group_key, highlight) VALUES (?, ?, ?)').run(name, group, highlight ? 1 : 0);
      return { id: Number(res.lastInsertRowid), name, group, highlight: Boolean(highlight) };
    },
    deleteSkill(id) {
      db.prepare('DELETE FROM skills WHERE id = ?').run(id);
    },
    getCredentials() {
      return db.prepare('SELECT id, kind, meta, title, description FROM credentials ORDER BY id ASC').all();
    },
    createCredential({ kind, meta, title, description }) {
      const res = db.prepare('INSERT INTO credentials (kind, meta, title, description) VALUES (?, ?, ?, ?)').run(kind, meta, title, description);
      return { id: Number(res.lastInsertRowid), kind, meta, title, description };
    },
    deleteCredential(id) {
      db.prepare('DELETE FROM credentials WHERE id = ?').run(id);
    },
    getContacts() {
      return db.prepare('SELECT id, name, mobile, email, company, subject, message, created_at FROM contacts ORDER BY id DESC').all();
    },
    createContact({ name, mobile, email, company, subject, message }) {
      db.prepare('INSERT INTO contacts (name, mobile, email, company, subject, message) VALUES (?, ?, ?, ?, ?, ?)')
        .run(name, mobile, email, company, subject, message);
    },
    deleteContact(id) {
      db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
    },
  };
}

function createJsonStore() {
  const jsonPath = path.join(dataDir, 'portfolio.json');
  function load() {
    if (fs.existsSync(jsonPath)) {
      try {
        return JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      } catch {
        // Re-seed if corrupt
      }
    }
    const seeded = {
      nextId: 100,
      settings: detectBundledAssets(),
      projects: INITIAL_PROJECTS.map((p, i) => ({
        id: i + 1,
        ...p,
        tags: JSON.stringify(p.tags),
        created_at: new Date().toISOString(),
      })),
      skills: INITIAL_SKILLS.map(([name, group_key, highlight], i) => ({
        id: i + 1,
        name,
        group_key,
        highlight,
      })),
      credentials: INITIAL_CREDENTIALS.map(([kind, meta, title, description], i) => ({
        id: i + 1,
        kind,
        meta,
        title,
        description,
      })),
      contacts: [],
    };
    save(seeded);
    return seeded;
  }
  function save(state) {
    fs.writeFileSync(jsonPath, JSON.stringify(state));
  }

  return {
    getSettingsMap() {
      return { ...load().settings };
    },
    setSetting(key, value) {
      const s = load();
      s.settings[key] = value;
      save(s);
    },
    deleteSettings(keys) {
      const s = load();
      for (const k of keys) delete s.settings[k];
      save(s);
    },
    getProjects() {
      return load().projects.slice().sort((a, b) => a.sort_order - b.sort_order || b.id - a.id);
    },
    getProjectById(id) {
      return load().projects.find((p) => p.id === id);
    },
    createProject({ category, title, description, tags, github, live }) {
      const s = load();
      const item = {
        id: ++s.nextId,
        category,
        title,
        description,
        tags: JSON.stringify(tags),
        github_url: github,
        live_url: live,
        sort_order: 0,
        created_at: new Date().toISOString(),
      };
      s.projects.unshift(item);
      save(s);
      return item;
    },
    updateProject(id, { category, title, description, tags, github, live }) {
      const s = load();
      const p = s.projects.find((x) => x.id === id);
      if (!p) return null;
      p.category = category;
      p.title = title;
      p.description = description;
      p.tags = JSON.stringify(tags);
      p.github_url = github;
      p.live_url = live;
      save(s);
      return p;
    },
    deleteProject(id) {
      const s = load();
      s.projects = s.projects.filter((p) => p.id !== id);
      save(s);
    },
    getSkills() {
      return load().skills;
    },
    createSkill({ name, group, highlight }) {
      const s = load();
      const item = { id: ++s.nextId, name, group_key: group, highlight: highlight ? 1 : 0 };
      s.skills.push(item);
      save(s);
      return { id: item.id, name, group, highlight: Boolean(highlight) };
    },
    deleteSkill(id) {
      const s = load();
      s.skills = s.skills.filter((x) => x.id !== id);
      save(s);
    },
    getCredentials() {
      return load().credentials;
    },
    createCredential({ kind, meta, title, description }) {
      const s = load();
      const item = { id: ++s.nextId, kind, meta, title, description };
      s.credentials.push(item);
      save(s);
      return item;
    },
    deleteCredential(id) {
      const s = load();
      s.credentials = s.credentials.filter((x) => x.id !== id);
      save(s);
    },
    getContacts() {
      return load().contacts;
    },
    createContact({ name, mobile, email, company, subject, message }) {
      const s = load();
      s.contacts.unshift({
        id: ++s.nextId,
        name,
        mobile,
        email,
        company,
        subject,
        message,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      });
      save(s);
    },
    deleteContact(id) {
      const s = load();
      s.contacts = s.contacts.filter((x) => x.id !== id);
      save(s);
    },
  };
}

let store;
try {
  store = createSqliteStore();
} catch {
  // Fallback for serverless runtimes (e.g., Vercel) where node:sqlite is unavailable
  store = createJsonStore();
}

module.exports = store;
