const mongoose = require("mongoose");

const collectionSchema = new mongoose.Schema({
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

  userId: String, // for auth later
}, { timestamps: true });

module.exports = mongoose.model("Collection", collectionSchema);