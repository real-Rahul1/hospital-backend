const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema(
  {
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
    },
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },
    origin: {
      lat: Number,
      lng: Number,
      label: String,
    },
    destination: {
      lat: Number,
      lng: Number,
      label: String, // e.g. name of the destination hospital
    },
    // GeoJSON-ish array of [lng, lat] points describing the fastest route
    routeGeometry: {
      type: [[Number]],
      default: [],
    },
    distanceMeters: { type: Number, default: 0 },
    durationSeconds: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["active", "completed", "cancelled"],
      default: "active",
    },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Trip", tripSchema);
