const mongoose = require("mongoose");

const collectionSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, immutable: true, index: true },
  name: {
    type: String,
    required: true,
  },
  description: String,

  // Optional: for future (folders / nesting)
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Collection",
    default: null,
  },

}, { timestamps: true });

module.exports = mongoose.model("Collection", collectionSchema);