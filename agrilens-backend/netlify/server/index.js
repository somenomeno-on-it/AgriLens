const http = require("node:http");
const { onStart, onShutdown } = require("@netlify/server");
const mongoose = require("mongoose");
const { app, connectDb } = require("../../server");

onStart(async () => {
  await connectDb();
});

onShutdown(async ({ drained }) => {
  await drained;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
});

module.exports = http.createServer(app);
