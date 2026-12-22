const mongoose = require("mongoose");

const envSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, immutable: true, index: true },
  name: String,
  variables: {
    type: Map,
    of: String
  }
});

module.exports = mongoose.model("Environment", envSchema);