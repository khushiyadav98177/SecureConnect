let token = localStorage.getItem("sc_token");
let currentUser = JSON.parse(localStorage.getItem("sc_user") || "null");
let authMode = "login";
let socket;

const $ = (id) => document.getElementById(id);
const api = async (path, options = {}) => {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
};
function message(id, text, error = false) {
  $(id).textContent = text;
  $(id).classList.toggle("error", error);
}
function setMode(mode) {
  authMode = mode;
  document.querySelectorAll(".tab").forEach(button => button.classList.toggle("active", button.dataset.mode === mode));
  $("usernameLabel").classList.toggle("hidden", mode !== "signup");
  $("authSubmit").textContent = mode === "signup" ? "Create account" : "Login securely";
  $("password").autocomplete = mode === "signup" ? "new-password" : "current-password";
}
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => setMode(button.dataset.mode)));

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const body = { email: $("email").value, password: $("password").value };
    if (authMode === "signup") body.username = $("username").value;
    const result = await api(`/api/auth/${authMode === "signup" ? "signup" : "login"}`, {
      method: "POST", body: JSON.stringify(body)
    });
    if (authMode === "signup") {
      message("authMessage", "Account created. Please log in.");
      setMode("login");
      return;
    }
    token = result.token;
    currentUser = result.user;
    localStorage.setItem("sc_token", token);
    localStorage.setItem("sc_user", JSON.stringify(currentUser));
    showWorkspace();
  } catch (error) { message("authMessage", error.message, true); }
});

function showWorkspace() {
  if (!token || !currentUser) return;
  $("authPanel").classList.add("hidden");
  $("workspace").classList.remove("hidden");
  $("status").textContent = `Logged in as ${currentUser.username}`;
  $("welcomeName").textContent = `Welcome, ${currentUser.username}`;
  $("adminPanel").classList.toggle("hidden", currentUser.role !== "admin");
  loadNotes();
  connectChat();
}
$("logout").addEventListener("click", () => {
  if (socket) socket.disconnect();
  token = null; currentUser = null;
  localStorage.removeItem("sc_token"); localStorage.removeItem("sc_user");
  $("workspace").classList.add("hidden"); $("authPanel").classList.remove("hidden");
  $("status").textContent = "Not logged in";
});

async function loadNotes() {
  try {
    const notes = await api("/api/notes");
    $("notesList").innerHTML = "";
    notes.forEach(note => renderNote(note));
  } catch (error) { message("noteMessage", error.message, true); }
}
function renderNote(note) {
  const article = document.createElement("article"); article.className = "note";
  const title = document.createElement("h4"); title.textContent = note.title;
  const content = document.createElement("p"); content.textContent = note.content;
  const edit = document.createElement("button"); edit.className = "secondary"; edit.textContent = "Edit";
  const remove = document.createElement("button"); remove.className = "secondary"; remove.textContent = "Delete";
  edit.addEventListener("click", async () => {
    const nextTitle = prompt("Edit note title:", note.title);
    if (nextTitle === null) return;
    const nextContent = prompt("Edit note content:", note.content);
    if (nextContent === null) return;
    try {
      await api(`/api/notes/${note._id}`, { method: "PUT", body: JSON.stringify({ title: nextTitle, content: nextContent }) });
      loadNotes();
    } catch (error) { message("noteMessage", error.message, true); }
  });
  remove.addEventListener("click", async () => {
    if (!confirm("Delete this note?")) return;
    try { await api(`/api/notes/${note._id}`, { method: "DELETE" }); loadNotes(); }
    catch (error) { message("noteMessage", error.message, true); }
  });
  article.append(title, content, edit, remove); $("notesList").append(article);
}
$("noteForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/api/notes", { method: "POST", body: JSON.stringify({
      title: $("noteTitle").value, content: $("noteContent").value
    }) });
    $("noteForm").reset(); message("noteMessage", "Note saved successfully."); loadNotes();
  } catch (error) { message("noteMessage", error.message, true); }
});

function connectChat() {
  if (socket) socket.disconnect();
  socket = io({ auth: { token } });
  socket.on("connect_error", error => message("chatMessage", error.message, true));
  socket.on("chat:message", addChatMessage);
  socket.on("chat:history", () => {});
}
function addChatMessage(item) {
  const line = document.createElement("p"); line.className = "chat-line";
  const name = document.createElement("strong"); name.textContent = item.username;
  const time = document.createElement("time"); time.textContent = new Date(item.createdAt).toLocaleTimeString();
  const text = document.createElement("span"); text.textContent = `: ${item.message}`;
  line.append(name, time, text); $("chatMessages").append(line);
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
}
$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!socket || !socket.connected) return message("chatMessage", "Chat is not connected.", true);
  socket.emit("chat:message", { message: $("chatInput").value }, (result) => {
    if (!result?.ok) message("chatMessage", result?.message || "Message failed.", true);
    else message("chatMessage", "");
  });
  $("chatInput").value = "";
});
$("loadUsers").addEventListener("click", async () => {
  try { $("usersOutput").textContent = JSON.stringify(await api("/api/admin/users"), null, 2); }
  catch (error) { $("usersOutput").textContent = error.message; }
});

if (token && currentUser) showWorkspace();
