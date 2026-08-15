const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const TrafficPolice = require("../models/TrafficPolice");
const Junction = require("../models/Junction");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// ---- Register a traffic police account (e.g. done by an admin/station) ----
router.post("/register", async (req, res) => {
  try {
    const { name, badgeId, password, junctionIds } = req.body;

    if (!name || !badgeId || !password) {
      return res.status(400).json({ message: "Name, badgeId, and password are required" });
    }

    const existing = await TrafficPolice.findOne({ badgeId });
    if (existing) {
      return res.status(409).json({ message: "An account with this badge ID already exists" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const officer = await TrafficPolice.create({
      name,
      badgeId,
      password: hashed,
      junctions: junctionIds || [],
    });

    res.status(201).json({
      message: "Traffic police account created",
      officer: { id: officer._id, name: officer.name, badgeId: officer.badgeId },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during registration" });
  }
});

// ---- Traffic police login ----
router.post("/login", async (req, res) => {
  try {
    const { badgeId, password } = req.body;
    const officer = await TrafficPolice.findOne({ badgeId }).populate("junctions");
    if (!officer) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const match = await bcrypt.compare(password, officer.password);
    if (!match) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: officer._id, role: "police", name: officer.name },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      officer: { id: officer._id, name: officer.name, junctions: officer.junctions },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during login" });
  }
});

// ---- Create a junction (predefined signal/checkpoint) ----
router.post("/junctions", requireAuth(), async (req, res) => {
  try {
    const { name, lat, lng, radiusMeters } = req.body;
    if (!name || lat == null || lng == null) {
      return res.status(400).json({ message: "name, lat, and lng are required" });
    }
    const junction = await Junction.create({ name, lat, lng, radiusMeters });
    res.status(201).json({ junction });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error while creating junction" });
  }
});

// ---- List all junctions ----
router.get("/junctions", requireAuth(), async (req, res) => {
  try {
    const junctions = await Junction.find();
    res.json({ junctions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error while fetching junctions" });
  }
});

module.exports = router;
