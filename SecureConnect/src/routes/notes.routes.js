const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");
const events = require("../utils/events");

const router = express.Router();
router.use(authenticateToken);

function toObjectId(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

router.get("/", async (req, res, next) => {
  try {
    const notes = await getDB().collection("notes")
      .find({ ownerId: req.user.userId })
      .sort({ updatedAt: -1 })
      .toArray();
    res.json(notes);
  } catch (error) { next(error); }
});

router.post("/", async (req, res, next) => {
  try {
    const { title, content } = req.body;
    if (typeof title !== "string" || !title.trim() || typeof content !== "string") {
      return res.status(400).json({ message: "Title and content are required." });
    }

    const note = {
      title: title.trim(),
      content: content.trim(),
      ownerId: req.user.userId,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await getDB().collection("notes").insertOne(note);
    events.emit("note:created", { userId: req.user.userId, noteId: result.insertedId.toString() });
    res.status(201).json({ ...note, _id: result.insertedId });
  } catch (error) { next(error); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const id = toObjectId(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid note ID." });
    const { title, content } = req.body;
    if (typeof title !== "string" || !title.trim() || typeof content !== "string") {
      return res.status(400).json({ message: "Title and content are required." });
    }

    const result = await getDB().collection("notes").findOneAndUpdate(
      { _id: id, ownerId: req.user.userId },
      { $set: { title: title.trim(), content: content.trim(), updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!result) return res.status(404).json({ message: "Note not found." });
    res.json(result);
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = toObjectId(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid note ID." });
    const result = await getDB().collection("notes").deleteOne({ _id: id, ownerId: req.user.userId });
    if (!result.deletedCount) return res.status(404).json({ message: "Note not found." });
    res.json({ message: "Note deleted successfully." });
  } catch (error) { next(error); }
});

module.exports = router;
