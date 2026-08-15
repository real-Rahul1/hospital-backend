const express = require("express");
const { requireDriverToken } = require("../middleware/auth");
const Trip = require("../models/Trip");

const router = express.Router();

// ---- Driver fetches their own profile + any active trip via their link token ----
router.get("/me", requireDriverToken, async (req, res) => {
  try {
    const trip = req.driver.activeTrip
      ? await Trip.findById(req.driver.activeTrip)
      : null;

    res.json({
      driver: {
        id: req.driver._id,
        name: req.driver.name,
        vehicleNumber: req.driver.vehicleNumber,
        status: req.driver.status,
      },
      activeTrip: trip,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error while fetching driver profile" });
  }
});

module.exports = router;
