const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const events = require("../utils/events");

const router = express.Router();

function validEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post("/signup", async (req, res, next) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !validEmail(email) || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        message: "Provide username, valid email and password (minimum 6 characters)."
      });
    }

    const users = getDB().collection("users");
    const normalizedEmail = email.trim().toLowerCase();
    if (await users.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = {
      username: username.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "user",
      createdAt: new Date()
    };
    const result = await users.insertOne(user);

    events.emit("user:registered", { userId: result.insertedId.toString(), email: normalizedEmail });
    return res.status(201).json({
      message: "User registered successfully.",
      user: { id: result.insertedId, username: user.username, email: user.email, role: user.role }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email is already registered." });
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!validEmail(email) || typeof password !== "string") {
      return res.status(400).json({ message: "Valid email and password are required." });
    }

    const user = await getDB().collection("users").findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign(
      { userId: user._id.toString(), email: user.email, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
    );

    events.emit("user:logged-in", { email: user.email });
    return res.json({
      message: "Login successful.",
      token,
      user: { id: user._id, username: user.username, email: user.email, role: user.role }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
