const mongoose = require("mongoose");

const trafficPoliceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    badgeId: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    // The junction(s) this officer/station is responsible for.
    junctions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Junction",
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("TrafficPolice", trafficPoliceSchema);
