const jwt = require("jsonwebtoken");
const Agent = require("../models/Agent");
const { normalizeAgentRegions } = require("./regionScope");

function getJwtSecret() {
  return process.env.JWT_SECRET || "change-this-jwt-secret";
}

function extractToken(req) {
  const authHeader = req.header("authorization") || req.header("Authorization");
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(" ");
  if (!scheme || !token || scheme.toLowerCase() !== "bearer") return null;
  return token.trim();
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ message: "Missing bearer token" });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  const userId = payload?.sub ? String(payload.sub) : "";
  const role = payload?.role ? String(payload.role).toLowerCase() : "";
  if (!userId || !["farmer", "agent", "admin", "customer"].includes(role)) {
    return res.status(401).json({ message: "Invalid token payload" });
  }

  let regions = [];
  if (role === "agent") {
    const agent = await Agent.findOne({ userId }).select("assignedRegions isSuspended").lean();
    if (!agent || agent.isSuspended) {
      return res.status(403).json({ message: "Agent account is unavailable" });
    }
    regions = normalizeAgentRegions(agent.assignedRegions);
  }

  req.user = {
    id: userId,
    role,
    regions,
    assignedRegions: regions.map(({ upazila }) => upazila),
  };
  return next();
}

function requireFarmer(req, res, next) {
  if (!req.user || req.user.role !== "farmer") {
    return res.status(403).json({ message: "Farmer role required" });
  }
  next();
}

function requireAgent(req, res, next) {
  if (!req.user || req.user.role !== "agent") {
    return res.status(403).json({ message: "Agent role required" });
  }
  next();
}

function requireCustomer(req, res, next) {
  if (!req.user || req.user.role !== "customer") {
    return res.status(403).json({ message: "Customer role required" });
  }
  next();
}

module.exports = {
  requireAuth,
  requireFarmer,
  requireAgent,
  requireCustomer,
};

