const path = require("path");
const os = require("os");

function getUploadsRoot() {
  if (process.env.NETLIFY === "true") {
    return path.join(os.tmpdir(), "agrilens-uploads");
  }
  return path.join(__dirname, "..", "uploads");
}

module.exports = { getUploadsRoot };
