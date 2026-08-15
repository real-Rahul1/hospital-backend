require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const hospitalRoutes = require("./routes/hospitalRoutes");
const driverRoutes = require("./routes/driverRoutes");
const policeRoutes = require("./routes/policeRoutes");
const buildTripRoutes = require("./routes/tripRoutes");
const registerSocketHandlers = require("./sockets/index");

const app = express();
const server = http.createServer(app);

// Allow the three separate frontends (hospital, driver, police) to connect.
const allowedOrigins = [
  process.env.CLIENT_ORIGIN,
  process.env.DRIVER_ORIGIN,
  process.env.POLICE_ORIGIN,
].filter(Boolean);

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());

const io = new Server(server, {
  cors: { origin: allowedOrigins, credentials: true },
});

app.use("/api/hospitals", hospitalRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/police", policeRoutes);
app.use("/api/trips", buildTripRoutes(io));

app.get("/health", (req, res) => res.json({ status: "ok" }));

registerSocketHandlers(io);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});
