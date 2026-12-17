const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dataDir = path.join(__dirname, 'data');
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
    mobile TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`);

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
        'Built a secure 6-digit OTP authentication workflow using Java and Spring Boot with Twilio API integration, RESTful APIs, country-code support, and real-time backend validation.',
      tags: ['Java', 'Spring Boot', 'Twilio API', 'REST API'],
      github_url: 'https://github.com/Dhanunujai123',
      live_url: '',
      sort_order: 1,
    },
    {
      category: 'Core Java & Database',
      title: 'Hospital Management System',
      description:
        'Enhanced a modular management system for patients, doctors, and appointments featuring full CRUD operations with JDBC and MySQL for real-time data storage and retrieval.',
      tags: ['Core Java', 'JDBC', 'MySQL', 'OOP'],
      github_url: 'https://github.com/Dhanunujai123',
      live_url: '',
      sort_order: 2,
    },
    {
      category: 'Hardware & Communication',
      title: 'Arduino Li-Fi Morse Code System',
      description:
        'Developed a light-based wireless data transmission system using Arduino, LEDs, and photodiodes to encode text into Morse code signals and decode them at the receiver.',
      tags: ['Arduino', 'Li-Fi', 'Sensors', 'Embedded'],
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
