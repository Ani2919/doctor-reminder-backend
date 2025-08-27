// index.js
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());

// ===== Demo user (1-day project) =====
const demoUser = {
  id: 1,
  name: "Anika",
  email: "anika@demo.com",
  // password is "anika123"
  passwordHash: bcrypt.hashSync("anika123", 8),
};

// ===== In-memory data =====
let reminders = [];
let appointments = [];

// ===== Auth helpers =====
function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "2d" });
}
function authRequired(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, email }
    next();
  } catch (e) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// ===== Routes =====
app.get("/", (_, res) => res.send("Doctor Appointment & Medicine Reminder API 🚀"));

// --- Auth ---
app.post("/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  if (email !== demoUser.email) return res.status(401).json({ error: "Invalid credentials" });
  const ok = bcrypt.compareSync(password, demoUser.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = signToken(demoUser);
  res.json({ token, user: { id: demoUser.id, name: demoUser.name, email: demoUser.email } });
});

// --- Reminders (GET is public for demo; write ops require auth) ---
app.get("/reminders", (_, res) => res.json(reminders));

app.post("/reminders", authRequired, (req, res) => {
  const { medicine, time } = req.body || {};
  if (!medicine || !time) return res.status(400).json({ error: "Please provide medicine and time" });
  const reminder = { id: reminders.length + 1, medicine, time };
  reminders.push(reminder);
  res.status(201).json({ message: "Reminder added successfully", reminder });
});

app.put("/reminders/:id", authRequired, (req, res) => {
  const id = parseInt(req.params.id);
  const r = reminders.find((x) => x.id === id);
  if (!r) return res.status(404).json({ error: "Reminder not found" });
  const { medicine, time } = req.body || {};
  if (typeof medicine === "string" && medicine.trim()) r.medicine = medicine.trim();
  if (typeof time === "string" && time.trim()) r.time = time.trim();
  res.json({ message: "Reminder updated successfully", reminder: r });
});

app.delete("/reminders/:id", authRequired, (req, res) => {
  const id = parseInt(req.params.id);
  const idx = reminders.findIndex((x) => x.id === id);
  if (idx === -1) return res.status(404).json({ error: "Reminder not found" });
  const deleted = reminders.splice(idx, 1)[0];
  res.json({ message: "Reminder deleted", deleted });
});

// --- Appointments (GET public; write ops require auth) ---
app.get("/appointments", (_, res) => res.json(appointments));

app.post("/appointments", authRequired, (req, res) => {
  const { patient, doctor, date, time } = req.body || {};
  if (!patient || !doctor || !date || !time) return res.status(400).json({ error: "Please provide patient, doctor, date, and time" });
  // simple conflict check
  const clash = appointments.find(a => a.doctor.toLowerCase() === doctor.toLowerCase() && a.date === date && a.time === time);
  if (clash) return res.status(409).json({ error: "This slot is already booked for that doctor" });
  const appt = { id: appointments.length + 1, patient, doctor, date, time };
  appointments.push(appt);
  res.status(201).json({ message: "Appointment added successfully", appointment: appt });
});

app.delete("/appointments/:id", authRequired, (req, res) => {
  const id = parseInt(req.params.id);
  const idx = appointments.findIndex(a => a.id === id);
  if (idx === -1) return res.status(404).json({ error: "Appointment not found" });
  const deleted = appointments.splice(idx, 1)[0];
  res.json({ message: "Appointment deleted", deleted });
});

// ===== Start =====
app.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
