const Collection = require("../models/Collection");
const Request = require("../models/Request");

// ✅ Create Collection
exports.createCollection = async (req, res) => {
  try {
    const { name, description, parentId } = req.body || {};
    const ownerId = req.user.id;
    if (parentId != null && (typeof parentId !== "string" || !await Collection.exists({ _id: parentId, ownerId }))) {
      return res.status(404).json({ error: "Parent collection not found" });
    }
    const collection = await Collection.create({ ownerId, name, description, parentId });
    res.json(collection);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Get All Collections
exports.getCollections = async (req, res) => {
  try {
    const collections = await Collection.find({ ownerId: req.user.id });

    // attach requests inside each collection
    const result = await Promise.all(
      collections.map(async (col) => {
        const requests = await Request.find({ collectionId: col._id, ownerId: req.user.id });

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
exports.getRequests = async (req, res) => {
  const ownerId = req.user.id;
  const collectionId = req.params.id;
  if (!await Collection.exists({ ownerId, _id: collectionId })) {
    return res.status(404).json({ error: "Collection not found" });
  }
  res.json(await Request.find({ ownerId, collectionId }));
};

exports.deleteCollection = async (req, res) => {
  try {
    const deleted = await Collection.findOneAndDelete({ _id: req.params.id, ownerId: req.user.id });
    if (!deleted) return res.status(404).json({ error: "Collection not found" });
    res.json({ message: "Collection deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};