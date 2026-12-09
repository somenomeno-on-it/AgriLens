const jwt = require("jsonwebtoken");
const Agent = require("../models/Agent");
const AuthUser = require("../models/AuthUser");
const Customer = require("../models/Customer");
const FarmerProfile = require("../models/FarmerProfile");
const { getJwtSecret } = require("../utils/jwtSecret");
const { normalizeAgentRegions } = require("./regionScope");

const roleProfiles = { farmer: FarmerProfile, agent: Agent, customer: Customer };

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

  const Profile = roleProfiles[role];
  const [account, profile] = await Promise.all([
    AuthUser.exists({ userId, role }),
    Profile?.findOne({ userId }).select("assignedRegions isSuspended").lean(),
  ]);
  if (!account) {
    return res.status(401).json({ message: "Account is unavailable" });
  }
  if (Profile && (!profile || profile.isSuspended)) {
    return res.status(403).json({ message: "Account is unavailable or suspended" });
  }
  const regions = normalizeAgentRegions(profile?.assignedRegions);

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

