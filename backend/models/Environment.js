const mongoose = require("mongoose");

const envSchema = new mongoose.Schema({
  name: String,
  variables: {
    type: Map,
    of: String
  }
});

module.exports = mongoose.model("Environment", envSchema);