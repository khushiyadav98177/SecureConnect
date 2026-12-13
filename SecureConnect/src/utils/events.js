const EventEmitter = require("events");

const appEvents = new EventEmitter();

appEvents.on("user:registered", ({ userId, email }) => {
  console.log(`[EVENT] New user registered: ${email} (${userId})`);
});

appEvents.on("user:logged-in", ({ email }) => {
  console.log(`[EVENT] User logged in: ${email}`);
});

appEvents.on("note:created", ({ userId, noteId }) => {
  console.log(`[EVENT] Note created by ${userId}: ${noteId}`);
});

appEvents.on("chat:message", ({ username, room }) => {
  console.log(`[EVENT] Chat message from ${username} in room ${room}`);
});

module.exports = appEvents;
