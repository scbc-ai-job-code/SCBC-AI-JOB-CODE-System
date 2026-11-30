require('dotenv').config();
const express = require('express');
const session = require('express-session');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'crp_node',
  connectionLimit: 5,
});

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 },
}));

const attempts = new Map(); // simple login throttle: 5 tries per minute per IP
function throttled(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  attempts.set(ip, list);
  return list.length > 5;
}
const needLogin = (req, res, next) =>
  req.session.user ? next() : res.status(401).json({ error: 'Please log in.' });

app.post('/api/login', async (req, res) => {
  if (throttled(req.ip)) return res.status(429).json({ error: 'Too many attempts. Wait one minute.' });
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) return res.status(422).json({ error: 'Enter your email and password.' });
  const [rows] = await pool.query('SELECT id, name, email, role, password_hash FROM users WHERE email = ?', [email]);
  const ok = rows.length && (await bcrypt.compare(password, rows[0].password_hash));
  if (!ok) return res.status(401).json({ error: 'Email or password is wrong.' });
  req.session.regenerate(() => {
    req.session.user = { id: rows[0].id, name: rows[0].name, role: rows[0].role };
    res.json({ ok: true });
  });
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/me', needLogin, (req, res) => res.json(req.session.user));

app.get('/api/job-codes', needLogin, async (req, res) => {
  const [rows] = await pool.query('SELECT id, division, code, name FROM job_codes ORDER BY sort_order');
  res.json(rows);
});

app.get('/dashboard', (req, res) =>
  req.session.user ? res.sendFile(path.join(__dirname, 'views', 'dashboard.html')) : res.redirect('/login.html'));
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error. Check the terminal.' });
});

async function ensureDemoUser() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM users');
  if (n === 0) {
    const hash = await bcrypt.hash('password', 10);
    await pool.query('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)',
      ['Demo Admin', 'admin@crp.test', hash, 'admin']);
    console.log('Demo user created: admin@crp.test / password (fake, for development only)');
  }
}

ensureDemoUser()
  .then(() => app.listen(process.env.PORT || 3000, () =>
    console.log(`CRP running at http://localhost:${process.env.PORT || 3000}`)))
  .catch((e) => { console.error('Start failed. Did you run seed_job_codes.py and start MySQL?\n', e.message); process.exit(1); });
