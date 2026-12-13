const dns = require('node:dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require("dotenv").config();

const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const app = require("./app");
const { connectDB, closeDB } = require("./config/db");
const events = require("./utils/events");

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set and at least 32 characters long.");
  }

  await connectDB();

  const server = http.createServer(app);
  const io = new Server(server);

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error("Authentication token required"));
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const room = "general";
    socket.join(room);
    console.log(`[SOCKET] ${socket.user.username} connected`);

    socket.emit("chat:history", []);
    socket.on("chat:message", async (payload, callback) => {
      try {
        const message = typeof payload?.message === "string" ? payload.message.trim() : "";
        if (!message || message.length > 1000) {
          if (typeof callback === "function") callback({ ok: false, message: "Message must be 1–1000 characters." });
          return;
        }

        const chatMessage = {
          userId: socket.user.userId,
          username: socket.user.username,
          room,
          message,
          createdAt: new Date()
        };
        const result = await require("./config/db").getDB()
          .collection("chatMessages").insertOne(chatMessage);
        const savedMessage = { ...chatMessage, _id: result.insertedId };
        io.to(room).emit("chat:message", savedMessage);
        events.emit("chat:message", { username: socket.user.username, room });
        if (typeof callback === "function") callback({ ok: true });
      } catch (error) {
        console.error("[SOCKET ERROR]", error);
        if (typeof callback === "function") callback({ ok: false, message: "Could not send message." });
      }
    });

    socket.on("disconnect", () => console.log(`[SOCKET] ${socket.user.username} disconnected`));
  });

  const port = process.env.PORT || 5000;
  server.listen(port, () => console.log(`SecureConnect server running on port ${port}`));

  const shutdown = async () => {
    server.close();
    await closeDB();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
