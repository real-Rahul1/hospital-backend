const express = require("express");
const Driver = require("../models/Driver");
const Trip = require("../models/Trip");
const { requireAuth } = require("../middleware/auth");
const { getFastestRoute } = require("../utils/routing");

module.exports = function (io) {
  const router = express.Router();

  // ---- Hospital sets a destination for one of its ambulances ----
  // Body: { driverId, destination: { lat, lng, label } }
  router.post("/", requireAuth("hospital"), async (req, res) => {
    try {
      const { driverId, destination } = req.body;

      if (!driverId || !destination || !destination.lat || !destination.lng) {
        return res.status(400).json({ message: "driverId and destination lat/lng are required" });
      }

      const driver = await Driver.findOne({ _id: driverId, hospital: req.user.id });
      if (!driver) {
        return res.status(404).json({ message: "Driver not found" });
      }
      if (!driver.currentLocation || driver.currentLocation.lat == null) {
        return res.status(400).json({ message: "Driver has no known location yet" });
      }

      const origin = { lat: driver.currentLocation.lat, lng: driver.currentLocation.lng };
      const route = await getFastestRoute(origin, destination);

      const trip = await Trip.create({
        driver: driver._id,
        hospital: req.user.id,
        origin: { ...origin, label: "Current location" },
        destination,
        routeGeometry: route.geometry,
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
        status: "active",
      });

      driver.activeTrip = trip._id;
      driver.status = "en_route";
      await driver.save();

      // Push the assigned route straight to the driver's device in real time.
      io.to(`driver_${driver._id}`).emit("route:assigned", {
        tripId: trip._id,
        destination,
        geometry: route.geometry,
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
      });

      res.status(201).json({ message: "Trip created", trip });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server error while creating trip" });
    }
  });

  // ---- Mark a trip as completed ----
  router.patch("/:id/complete", requireAuth("hospital"), async (req, res) => {
    try {
      const trip = await Trip.findOne({ _id: req.params.id, hospital: req.user.id });
      if (!trip) {
        return res.status(404).json({ message: "Trip not found" });
      }

      trip.status = "completed";
      trip.completedAt = new Date();
      await trip.save();

      await Driver.findByIdAndUpdate(trip.driver, {
        status: "idle",
        activeTrip: null,
      });

      res.json({ message: "Trip marked as completed", trip });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server error while completing trip" });
    }
  });

  return router;
};
