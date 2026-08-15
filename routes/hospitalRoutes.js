const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Hospital = require("../models/Hospital");
const Driver = require("../models/Driver");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// ---- Register a hospital ----
router.post("/register", async (req, res) => {
  try {
    const { name, certificationId, email, password } = req.body;

    if (!name || !password) {
      return res.status(400).json({ message: "Name and password are required" });
    }

    const existing = email ? await Hospital.findOne({ email }) : null;
    if (existing) {
      return res.status(409).json({ message: "Hospital with this email already exists" });
    }

    const hashed = await bcrypt.hash(password, 10);

    const hospital = await Hospital.create({
      name,
      certificationId: certificationId || null,
      isCertified: Boolean(certificationId),
      email,
      password: hashed,
    });

    res.status(201).json({
      message: "Hospital registered successfully",
      hospital: {
        id: hospital._id,
        name: hospital.name,
        isCertified: hospital.isCertified,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during registration" });
  }
});

// ---- Hospital login ----
router.post("/login", async (req, res) => {
  try {
    const { email, name, password } = req.body;

    const hospital = await Hospital.findOne(email ? { email } : { name });
    if (!hospital) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const match = await bcrypt.compare(password, hospital.password);
    if (!match) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: hospital._id, role: "hospital", name: hospital.name },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      hospital: { id: hospital._id, name: hospital.name, isCertified: hospital.isCertified },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during login" });
  }
});

// ---- Register an ambulance driver under this hospital ----
router.post("/drivers", requireAuth("hospital"), async (req, res) => {
  try {
    const { name, vehicleNumber, contact } = req.body;

    if (!name || !vehicleNumber || !contact) {
      return res.status(400).json({ message: "Name, vehicle number, and contact are required" });
    }

    const driver = await Driver.create({
      hospital: req.user.id,
      name,
      vehicleNumber,
      contact,
    });

    // The hospital shares this link with the driver -- it doubles as the
    // driver's login, no separate password needed.
    const driverLink = `${process.env.DRIVER_ORIGIN}/track?token=${driver.accessToken}`;

    res.status(201).json({
      message: "Driver registered successfully",
      driver: {
        id: driver._id,
        name: driver.name,
        vehicleNumber: driver.vehicleNumber,
        contact: driver.contact,
        status: driver.status,
      },
      driverLink,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error while registering driver" });
  }
});

// ---- List all ambulances belonging to this hospital ----
router.get("/drivers", requireAuth("hospital"), async (req, res) => {
  try {
    const drivers = await Driver.find({ hospital: req.user.id }).select(
      "name vehicleNumber contact status currentLocation activeTrip"
    );
    res.json({ drivers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error while fetching drivers" });
  }
});

// ---- Get a single ambulance's current state ----
router.get("/drivers/:id", requireAuth("hospital"), async (req, res) => {
  try {
    const driver = await Driver.findOne({ _id: req.params.id, hospital: req.user.id });
    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }
    res.json({ driver });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error while fetching driver" });
  }
});

module.exports = router;
