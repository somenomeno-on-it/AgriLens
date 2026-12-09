const { randomBytes } = require("node:crypto");

const developmentSecret = randomBytes(32).toString("hex");

function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === "production" &&
      (!secret || secret.length < 32 || secret === "change-this-jwt-secret")) {
    throw new Error("Production requires a private JWT_SECRET of at least 32 characters.");
  }
  return secret || developmentSecret;
}

module.exports = { getJwtSecret };
