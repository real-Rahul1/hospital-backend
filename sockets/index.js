const Driver = require("../models/Driver");
const Junction = require("../models/Junction");
const { distanceMeters } = require("../utils/routing");

// Cache junctions in memory and refresh periodically, so we don't hit
// the DB on every single location update from every driver.
let junctionCache = [];
async function refreshJunctionCache() {
  try {
    junctionCache = await Junction.find();
  } catch (err) {
    console.error("Failed to refresh junction cache:", err.message);
  }
}
refreshJunctionCache();
setInterval(refreshJunctionCache, 60 * 1000);

function registerSocketHandlers(io) {
  io.on("connection", (socket) => {
    // ---- Driver identifies itself and joins its private room ----
    // Client should emit this right after connecting.
    socket.on("driver:join", ({ driverId }) => {
      if (!driverId) return;
      socket.join(`driver_${driverId}`);
      socket.data.driverId = driverId;
    });

    // ---- Hospital dashboard subscribes to updates for its own ambulances ----
    socket.on("hospital:join", ({ hospitalId }) => {
      if (!hospitalId) return;
      socket.join(`hospital_${hospitalId}`);
    });

    // ---- Traffic police client subscribes to specific junction(s) ----
    socket.on("police:join", ({ junctionIds }) => {
      (junctionIds || []).forEach((id) => socket.join(`junction_${id}`));
    });

    // ---- Core event: driver's device streams its live location ----
    // Payload: { driverId, lat, lng, speedKmph }
    socket.on("driver:location", async (payload) => {
      const { driverId, lat, lng, speedKmph } = payload || {};
      if (!driverId || lat == null || lng == null) return;

      try {
        const driver = await Driver.findByIdAndUpdate(
          driverId,
          {
            currentLocation: {
              lat,
              lng,
              speedKmph: speedKmph || 0,
              updatedAt: new Date(),
            },
          },
          { new: true }
        );

        if (!driver) return;

        // 1. Push the update to that ambulance's hospital dashboard.
        io.to(`hospital_${driver.hospital}`).emit("ambulance:update", {
          driverId: driver._id,
          lat,
          lng,
          speedKmph: speedKmph || 0,
          status: driver.status,
          updatedAt: driver.currentLocation.updatedAt,
        });

        // 2. Only ambulances actively en route matter for traffic alerts.
        if (driver.status !== "en_route") return;

        // 3. Check proximity to every known junction. For a hackathon-scale
        // deployment (dozens of junctions, a handful of ambulances) this
        // simple loop is fine; at larger scale you'd use a geospatial index.
        for (const junction of junctionCache) {
          const dist = distanceMeters(
            { lat, lng },
            { lat: junction.lat, lng: junction.lng }
          );
          if (dist <= junction.radiusMeters) {
            io.to(`junction_${junction._id}`).emit("traffic_alert", {
              driverId: driver._id,
              vehicleNumber: driver.vehicleNumber,
              junctionId: junction._id,
              junctionName: junction.name,
              distanceMeters: Math.round(dist),
              message: `Ambulance ${driver.vehicleNumber} is approaching ${junction.name}`,
            });
          }
        }
      } catch (err) {
        console.error("Error handling driver:location:", err.message);
      }
    });

    socket.on("disconnect", () => {
      // No explicit cleanup needed -- rooms are dropped automatically.
    });
  });
}

module.exports = registerSocketHandlers;
