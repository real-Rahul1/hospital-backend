const jwt = require("jsonwebtoken");

// Generic verifier: checks the token and confirms it was issued for the
// expected role (hospital / police), attaching the payload to req.user.
function requireAuth(role) {
  return function (req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (role && decoded.role !== role) {
        return res.status(403).json({ message: "Forbidden for this role" });
      }
      req.user = decoded;
      next();
    } catch (err) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
  };
}

// Verifies a driver's access token (sent as a query param or header)
// instead of a JWT, since drivers authenticate via their unique link.
async function requireDriverToken(req, res, next) {
  const Driver = require("../models/Driver");
  const token = req.query.token || req.headers["x-driver-token"];

  if (!token) {
    return res.status(401).json({ message: "Driver access token required" });
  }

  const driver = await Driver.findOne({ accessToken: token });
  if (!driver) {
    return res.status(401).json({ message: "Invalid driver token" });
  }

  req.driver = driver;
  next();
}

module.exports = { requireAuth, requireDriverToken };
