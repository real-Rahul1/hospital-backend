const mongoose = require("mongoose");

// A traffic junction / signal point that traffic police monitor.
// When an ambulance's live location comes within `radiusMeters` of a
// junction that lies on its active route, we emit an alert to any
// police client subscribed to that junction.
const junctionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    radiusMeters: { type: Number, default: 300 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Junction", junctionSchema);
