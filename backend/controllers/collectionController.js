const Collection = require("../models/Collection");
const Request = require("../models/Request");

// ✅ Create Collection
exports.createCollection = async (req, res) => {
  try {
    const collection = await Collection.create(req.body);
    res.json(collection);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Get All Collections
exports.getCollections = async (req, res) => {
  try {
    const collections = await Collection.find();

    // attach requests inside each collection
    const result = await Promise.all(
      collections.map(async (col) => {
        const requests = await Request.find({ collectionId: col._id });

        return {
          ...col.toObject(),
          requests,
        };
      })
    );

    res.json(result);

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Delete Collection
exports.deleteCollection = async (req, res) => {
  try {
    await Collection.findByIdAndDelete(req.params.id);
    res.json({ message: "Collection deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};