const path = require("path");
const { unlink } = require("node:fs/promises");
const { isObjectIdOrHexString } = require("mongoose");
const Produce = require("../models/Produce");

function ownedListingFilter(req) {
  return { _id: req.params.id, farmerId: req.user.id, isRemoved: { $ne: true } };
}

async function requireOwnedListingForUpload(req, res, next) {
  if (!isObjectIdOrHexString(req.params.id) || !(await Produce.exists(ownedListingFilter(req)))) {
    return res.status(404).json({ message: "Listing not found" });
  }
  return next();
}

async function discardUploadedFiles(files) {
  await Promise.allSettled(files.map((file) => unlink(file.path)));
}

async function uploadProducePhotos(req, res) {
  const files = req.files || [];
  if (!files.length) {
    return res.status(400).json({ message: "No files were uploaded" });
  }

  try {
    const baseDir = path.join(__dirname, "..");
    const photoPaths = files.map((file) => path.relative(baseDir, file.path).split(path.sep).join("/"));
    const listing = await Produce.findOneAndUpdate(
      ownedListingFilter(req),
      { $push: { photos: { $each: photoPaths } } },
      { new: true }
    );
    if (!listing) {
      await discardUploadedFiles(files);
      return res.status(404).json({ message: "Listing not found" });
    }
    return res.json(listing);
  } catch (err) {
    await discardUploadedFiles(files);
    return res.status(500).json({ message: "Failed to upload photos" });
  }
}

async function removeProducePhoto(req, res) {
  try {
    const { photoUrl } = req.body;

    if (typeof photoUrl !== "string" || !photoUrl.trim()) {
      return res.status(400).json({ message: "photoUrl is required" });
    }
    if (!isObjectIdOrHexString(req.params.id)) {
      return res.status(404).json({ message: "Listing not found" });
    }

    const listing = await Produce.findOneAndUpdate(
      ownedListingFilter(req), { $pull: { photos: photoUrl } }, { new: true }
    );
    if (!listing) {
      return res.status(404).json({ message: "Listing not found" });
    }
    return res.json(listing);
  } catch (err) {
    return res
      .status(500)
      .json({ message: "Failed to remove photo", error: err.message });
  }
}

module.exports = {
  requireOwnedListingForUpload,
  uploadProducePhotos,
  removeProducePhoto,
};

