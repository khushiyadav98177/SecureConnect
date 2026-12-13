const express = require("express");
const path = require("path");
const authRoutes = require("./routes/auth.routes");
const notesRoutes = require("./routes/notes.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "SecureConnect API is running." });
});

app.use("/api/auth", authRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/admin", adminRoutes);

app.use(express.static(path.join(__dirname, "../public")));

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

app.use((error, req, res, next) => {
  console.error("[ERROR]", error);
  res.status(500).json({ message: "Internal server error." });
});

module.exports = app;
