const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dataDir = process.env.VERCEL
  ? '/tmp/portfolio-data'
  : path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'portfolio.db');
const db = new DatabaseSync(dbPath);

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

// Seed initial credentials if table is empty
const credCountRow = db.prepare('SELECT COUNT(*) AS count FROM credentials').get();
if (credCountRow.count === 0) {
  const insertCred = db.prepare(
    'INSERT INTO credentials (kind, meta, title, description) VALUES (?, ?, ?, ?)'
  );
  const initialCreds = [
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
  for (const [kind, meta, title, desc] of initialCreds) {
    insertCred.run(kind, meta, title, desc);
  }
}

// Seed initial technical skills if table is empty
const skillCountRow = db.prepare('SELECT COUNT(*) AS count FROM skills').get();
if (skillCountRow.count === 0) {
  const insertSkill = db.prepare(
    'INSERT INTO skills (name, group_key, highlight) VALUES (?, ?, ?)'
  );
  const initialSkills = [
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
  for (const [name, groupKey, highlight] of initialSkills) {
    insertSkill.run(name, groupKey, highlight);
  }
}

// Ensure company & subject columns exist on older contacts tables
const contactCols = db.prepare('PRAGMA table_info(contacts)').all().map((c) => c.name);
if (!contactCols.includes('company')) {
  db.exec("ALTER TABLE contacts ADD COLUMN company TEXT DEFAULT ''");
}
if (!contactCols.includes('subject')) {
  db.exec("ALTER TABLE contacts ADD COLUMN subject TEXT DEFAULT ''");
}

// Auto-register bundled profile photo & resume PDF if present on disk
const upsertSetting = db.prepare(
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING'
);
const uploadsDir = path.join(__dirname, 'public', 'uploads');
for (const ext of ['jpg', 'png', 'webp']) {
  if (fs.existsSync(path.join(uploadsDir, `profile.${ext}`))) {
    upsertSetting.run('profile_image', `/uploads/profile.${ext}`);
    break;
  }
}
if (fs.existsSync(path.join(uploadsDir, 'resume.pdf'))) {
  upsertSetting.run('resume_url', '/uploads/resume.pdf');
  upsertSetting.run('resume_filename', 'Dhanunjai_Vamisetti_Resume.pdf');
}

// Seed initial projects from resume if table is empty
const countRow = db.prepare('SELECT COUNT(*) AS count FROM projects').get();
if (countRow.count === 0) {
  const insert = db.prepare(`
    INSERT INTO projects (category, title, description, tags, github_url, live_url, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const initialProjects = [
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

  for (const p of initialProjects) {
    insert.run(
      p.category,
      p.title,
      p.description,
      JSON.stringify(p.tags),
      p.github_url,
      p.live_url,
      p.sort_order
    );
  }
}

module.exports = db;
