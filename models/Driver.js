const mongoose = require("mongoose");
const crypto = require("crypto");

const driverSchema = new mongoose.Schema(
  {
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    contact: {
      type: String,
      required: true,
      trim: true,
    },
    // Unique token used to build the driver's personal tracking link.
    // No password needed on driver side -- the link itself is the credential.
    accessToken: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomBytes(16).toString("hex"),
    },
    status: {
      type: String,
      enum: ["idle", "en_route", "arrived", "offline"],
      default: "offline",
    },
    currentLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      speedKmph: { type: Number, default: 0 },
      updatedAt: { type: Date, default: null },
    },
    activeTrip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Driver", driverSchema);
