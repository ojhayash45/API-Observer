const mongoose = require("mongoose");

const requestSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, immutable: true, index: true },
  name: String,
  method: String,
  url: String,
  headers: Object,
  queryParams: Object,
  body: Object,
  collectionId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Collection",
}
}, { timestamps: true });

module.exports = mongoose.model("Request", requestSchema);
