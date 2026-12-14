const STORAGE_KEY = "xchat_nordic_prototype_v1";

const DEFAULT_CHATS = [
  {
    id: "dm_elena",
    type: "dm",
    name: "Elena Rostova",
    handle: "@elena",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Elena",
    online: true,
    pinned: true,
    muted: false,
    unread: 1,
    messages: [
      {
        id: "m1",
        sender: "Elena Rostova",
        outgoing: false,
        text: "Hey! Just tested the Nordic Glass layout—super clean and fast.",
        time: "10:14 AM",
        read: true,
        reactions: ["🔥"]
      }
    ]
  },
  {
    id: "grp_design",
    type: "group",
    name: "Design Ops 🚀",
    handle: "4 members",
    members: ["You", "Elena Rostova", "Alex Rivers", "Maya Lin"],
    avatar: "https://api.dicebear.com/9.x/shapes/svg?seed=DesignOps",
    online: true,
    pinned: true,
    muted: false,
    unread: 2,
    messages: [
      {
        id: "m2",
        sender: "Alex Rivers",
        outgoing: false,
        text: "End-to-end encryption keys are verified across all group members.",
        time: "11:02 AM",
        read: true,
        reactions: ["👍", "🔒"]
      },
      {
        id: "m3",
        sender: "Maya Lin",
        outgoing: false,
        text: "Can someone drop the final prototype link here?",
        time: "11:05 AM",
        read: false,
        reactions: []
      }
    ]
  },
  {
    id: "dm_alex",
    type: "dm",
    name: "Alex Rivers",
    handle: "@alex",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Alex",
    online: false,
    pinned: false,
    muted: false,
    unread: 0,
    messages: [
      {
        id: "m4",
        sender: "You",
        outgoing: true,
        text: "Let's test group creation and voice notes next.",
        time: "Yesterday",
        read: true,
        reactions: ["❤️"]
      }
    ]
  }
];

let state = {
  user: null,
  chats: [],
  activeChatId: "dm_elena",
  filter: "all",
  search: "",
  replyTo: null,
  theme: "light",
  keyFingerprint: "Generating..."
};

// DOM References
const authScreen = document.getElementById("auth-screen");
const workspace = document.getElementById("app-workspace");
const authForm = document.getElementById("auth-form");
const authTabs = document.querySelectorAll(".auth-tab");
const signupFields = document.getElementById("signup-fields");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authError = document.getElementById("auth-error");

let authMode = "login";

// Generate real local Web Crypto AES-GCM key fingerprint
async function generateE2EEFingerprint() {
  try {
    const key = await window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
    const raw = await window.crypto.subtle.exportKey("raw", key);
    const bytes = Array.from(new Uint8Array(raw)).slice(0, 12);
    state.keyFingerprint = bytes
      .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
      .join("-");
  } catch {
    state.keyFingerprint = "48A9-927C-81B0-52EE-E2EE";
  }
  document.getElementById("e2ee-fingerprint").textContent = state.keyFingerprint;
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      user: state.user,
      chats: state.chats,
      activeChatId: state.activeChatId,
      theme: state.theme
    })
  );
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    state.user = parsed.user || null;
    state.chats = parsed.chats?.length ? parsed.chats : structuredClone(DEFAULT_CHATS);
    state.activeChatId = parsed.activeChatId || state.chats[0].id;
    state.theme = parsed.theme || "light";
  } else {
    state.chats = structuredClone(DEFAULT_CHATS);
  }
  applyTheme();
}

function applyTheme() {
  document.body.classList.toggle("theme-dark", state.theme === "dark");
}

// AUTH HANDLERS
authTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    authTabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    authMode = tab.dataset.authMode;
    signupFields.classList.toggle("hidden", authMode === "login");
    authSubmitBtn.textContent =
      authMode === "login" ? "Sign In to xChat" : "Create Encrypted Account";
    authError.classList.add("hidden");
  });
});

authForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value.trim();
  const nameInput = document.getElementById("auth-name").value.trim();
  const handleInput = document.getElementById("auth-username").value.trim();

  if (!email || password.length < 6) {
    authError.textContent = "Please enter a valid email and at least 6 characters.";
    authError.classList.remove("hidden");
    return;
  }

  const derivedName = nameInput || email.split("@")[0];
  const derivedHandle = handleInput
    ? handleInput.startsWith("@")
      ? handleInput
      : `@${handleInput}`
    : `@${derivedName.toLowerCase().replace(/[^a-z0-9]/g, "")}`;

  completeLogin({
    name: derivedName,
    handle: derivedHandle,
    email,
    avatar: `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(derivedName)}`
  });
});

document.getElementById("demo-login-btn").addEventListener("click", () => {
  completeLogin({
    name: "Abhay",
    handle: "@abhay",
    email: "abhay@xchat.dev",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Abhay"
  });
});

function completeLogin(user) {
  state.user = user;
  saveState();
  enterWorkspace();
}

function enterWorkspace() {
  authScreen.classList.add("hidden");
  workspace.classList.remove("hidden");

  document.getElementById("my-display-name").textContent = state.user.name;
  document.getElementById("my-handle").textContent = state.user.handle;
  document.getElementById("my-avatar").src = state.user.avatar;

  generateE2EEFingerprint();
  renderChatList();
  renderActiveChat();
}

// RENDER SIDEBAR CHAT LIST
function renderChatList() {
  const container = document.getElementById("chat-list");
  container.innerHTML = "";

  const filtered = state.chats.filter((chat) => {
    const matchesSearch =
      chat.name.toLowerCase().includes(state.search) ||
      chat.handle.toLowerCase().includes(state.search);
    if (!matchesSearch) return false;
    if (state.filter === "unread") return chat.unread > 0;
    if (state.filter === "groups") return chat.type === "group";
    if (state.filter === "pinned") return chat.pinned;
    return true;
  });

  filtered.forEach((chat) => {
    const lastMsg = chat.messages[chat.messages.length - 1];
    const item = document.createElement("div");
    item.className = `chat-item ${chat.id === state.activeChatId ? "active" : ""}`;
    item.innerHTML = `
      <div class="avatar-wrap">
        <img src="${chat.avatar}" alt="${chat.name}" class="avatar" />
        <span class="status-dot ${chat.online ? "online" : "offline"}"></span>
      </div>
      <div class="chat-item-body">
        <div class="chat-item-top">
          <span class="chat-item-name">${chat.pinned ? "📌 " : ""}${chat.name}</span>
          <span class="chat-item-time">${lastMsg ? lastMsg.time : ""}</span>
        </div>
        <div class="chat-item-bottom">
          <span class="chat-item-preview">${lastMsg ? lastMsg.text : "Encrypted chat ready"}</span>
          ${chat.unread > 0 ? `<span class="unread-badge">${chat.unread}</span>` : ""}
        </div>
      </div>
    `;
    item.addEventListener("click", () => {
      state.activeChatId = chat.id;
      chat.unread = 0;
      state.replyTo = null;
      workspace.classList.add("mobile-chat-open");
      saveState();
      renderChatList();
      renderActiveChat();
    });
    container.appendChild(item);
  });
}

// RENDER ACTIVE CONVERSATION
function renderActiveChat() {
  const chat = state.chats.find((c) => c.id === state.activeChatId) || state.chats[0];
  if (!chat) return;

  document.getElementById("active-chat-avatar").src = chat.avatar;
  document.getElementById("active-chat-name").textContent = chat.name;
  document.getElementById("active-chat-status").textContent =
    chat.type === "group"
      ? `${chat.members.length} members • End-to-End Encrypted`
      : chat.online
      ? "Online • E2EE Verified"
      : "Last seen recently";

  const dot = document.getElementById("active-chat-dot");
  dot.className = `status-dot ${chat.online ? "online" : "offline"}`;

  // Update Right Info Drawer
  document.getElementById("drawer-avatar").src = chat.avatar;
  document.getElementById("drawer-name").textContent = chat.name;
  document.getElementById("drawer-subtitle").textContent = chat.handle;
  document.getElementById("mute-toggle").checked = Boolean(chat.muted);

  const membersSec = document.getElementById("group-members-section");
  const memberList = document.getElementById("drawer-member-list");
  if (chat.type === "group") {
    membersSec.classList.remove("hidden");
    memberList.innerHTML = chat.members.map((m) => `<li>• ${m}</li>`).join("");
  } else {
    membersSec.classList.add("hidden");
  }

  // Reply preview bar
  const replyBar = document.getElementById("reply-preview-bar");
  if (state.replyTo) {
    replyBar.classList.remove("hidden");
    document.getElementById("reply-to-sender").textContent = state.replyTo.sender;
    document.getElementById("reply-to-text").textContent = state.replyTo.text;
  } else {
    replyBar.classList.add("hidden");
  }

  // Render Messages
  const feed = document.getElementById("message-feed");
  feed.innerHTML = "";

  chat.messages.forEach((msg) => {
    const row = document.createElement("div");
    row.className = `msg-row ${msg.outgoing ? "outgoing" : "incoming"}`;

    const reactionBadges = msg.reactions?.length
      ? `<span>${msg.reactions.join(" ")}</span>`
      : "";

    row.innerHTML = `
      ${chat.type === "group" && !msg.outgoing ? `<span class="msg-sender-label">${msg.sender}</span>` : ""}
      <div class="msg-bubble">
        ${
          msg.replyTo
            ? `<div class="quoted-box"><strong>${msg.replyTo.sender}:</strong> ${msg.replyTo.text}</div>`
            : ""
        }
        <div>${msg.isVoice ? `<span class="waveform-pill">▶️ ▂▅▇▃▆▅▂ 0:14</span>` : msg.text}</div>
        <div class="msg-meta">
          <span>${msg.time}</span>
          ${msg.outgoing ? `<span class="read-ticks">${msg.read ? "✓✓" : "✓"}</span>` : ""}
          ${reactionBadges}
        </div>
      </div>
      <div class="msg-actions-bar">
        <button type="button" class="mini-action-btn" data-react="❤️">❤️</button>
        <button type="button" class="mini-action-btn" data-react="🔥">🔥</button>
        <button type="button" class="mini-action-btn" data-reply="true">Reply</button>
      </div>
    `;

    row.querySelectorAll("[data-react]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const emoji = btn.dataset.react;
        msg.reactions = msg.reactions || [];
        if (!msg.reactions.includes(emoji)) msg.reactions.push(emoji);
        saveState();
        renderActiveChat();
      });
    });

    row.querySelector("[data-reply]").addEventListener("click", () => {
      state.replyTo = { sender: msg.sender, text: msg.text };
      renderActiveChat();
      document.getElementById("message-input").focus();
    });

    feed.appendChild(row);
  });

  feed.scrollTop = feed.scrollHeight;
}

// SEND MESSAGE + SIMULATED ENCRYPTED REPLY
function sendMessage(customText = null, isVoice = false) {
  const input = document.getElementById("message-input");
  const text = customText ?? input.value.trim();
  if (!text) return;

  const chat = state.chats.find((c) => c.id === state.activeChatId);
  if (!chat) return;

  const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const newMsg = {
    id: `msg_${Date.now()}`,
    sender: "You",
    outgoing: true,
    text,
    isVoice,
    time: now,
    read: false,
    replyTo: state.replyTo,
    reactions: []
  };

  chat.messages.push(newMsg);
  if (!customText) input.value = "";
  state.replyTo = null;
  saveState();
  renderChatList();
  renderActiveChat();

  // Simulated typing & E2EE reply
  const statusEl = document.getElementById("active-chat-status");
  const responder = chat.type === "group" ? chat.members[1] || "Member" : chat.name;
  statusEl.textContent = `${responder} is typing...`;

  setTimeout(() => {
    newMsg.read = true;
    chat.messages.push({
      id: `msg_${Date.now() + 1}`,
      sender: responder,
      outgoing: false,
      text: isVoice
        ? "Got your encrypted voice note! Loud and clear."
        : `Encrypted reply received: "${text}" 🔒`,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      read: true,
      reactions: []
    });
    saveState();
    renderChatList();
    renderActiveChat();
  }, 1100);
}

document.getElementById("send-msg-btn").addEventListener("click", () => sendMessage());
document.getElementById("message-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendMessage();
});

document.getElementById("voice-note-btn").addEventListener("click", () => {
  sendMessage("Voice Note (0:14)", true);
});

document.getElementById("attach-file-btn").addEventListener("click", () => {
  sendMessage("📄 Encrypted_Spec_v1.pdf (1.8 MB)");
});

document.getElementById("quick-emoji-btn").addEventListener("click", () => {
  const input = document.getElementById("message-input");
  input.value += " 🚀";
  input.focus();
});

document.getElementById("cancel-reply-btn").addEventListener("click", () => {
  state.replyTo = null;
  renderActiveChat();
});

// FILTERS & SEARCH
document.querySelectorAll(".filter-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".filter-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    state.filter = pill.dataset.filter;
    renderChatList();
  });
});

document.getElementById("chat-search-input").addEventListener("input", (e) => {
  state.search = e.target.value.toLowerCase();
  renderChatList();
});

// HEADER CONTROLS
document.getElementById("theme-toggle-btn").addEventListener("click", () => {
  state.theme = state.theme === "light" ? "dark" : "light";
  applyTheme();
  saveState();
});

document.getElementById("toggle-info-btn").addEventListener("click", () => {
  workspace.classList.toggle("info-closed");
});

document.getElementById("close-info-btn").addEventListener("click", () => {
  workspace.classList.add("info-closed");
});

document.getElementById("mobile-back-btn").addEventListener("click", () => {
  workspace.classList.remove("mobile-chat-open");
});

document.getElementById("pin-chat-btn").addEventListener("click", () => {
  const chat = state.chats.find((c) => c.id === state.activeChatId);
  if (chat) {
    chat.pinned = !chat.pinned;
    saveState();
    renderChatList();
  }
});

document.getElementById("mute-toggle").addEventListener("change", (e) => {
  const chat = state.chats.find((c) => c.id === state.activeChatId);
  if (chat) {
    chat.muted = e.target.checked;
    saveState();
  }
});

document.getElementById("clear-chat-btn").addEventListener("click", () => {
  const chat = state.chats.find((c) => c.id === state.activeChatId);
  if (chat) {
    chat.messages = [];
    saveState();
    renderChatList();
    renderActiveChat();
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  state.user = null;
  saveState();
  workspace.classList.add("hidden");
  authScreen.classList.remove("hidden");
});

// MODALS: GROUP, NEW DM, CALL
document.getElementById("open-group-modal-btn").addEventListener("click", () => {
  const boxList = document.getElementById("group-member-checkboxes");
  const contacts = state.chats.filter((c) => c.type === "dm");
  boxList.innerHTML = contacts
    .map(
      (c) => `
      <label class="checkbox-item">
        <input type="checkbox" value="${c.name}" checked />
        <span>${c.name} (${c.handle})</span>
      </label>
    `
    )
    .join("");
  document.getElementById("group-modal").classList.remove("hidden");
});

document.getElementById("create-group-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const groupName = document.getElementById("new-group-name").value.trim();
  const selected = Array.from(
    document.querySelectorAll("#group-member-checkboxes input:checked")
  ).map((el) => el.value);

  if (!groupName) return;

  const newGroup = {
    id: `grp_${Date.now()}`,
    type: "group",
    name: groupName,
    handle: `${selected.length + 1} members`,
    members: ["You", ...selected],
    avatar: `https://api.dicebear.com/9.x/shapes/svg?seed=${encodeURIComponent(groupName)}`,
    online: true,
    pinned: false,
    muted: false,
    unread: 0,
    messages: [
      {
        id: `m_${Date.now()}`,
        sender: "System",
        outgoing: false,
        text: `Group "${groupName}" created with End-to-End Encryption 🔒`,
        time: "Just now",
        read: true,
        reactions: []
      }
    ]
  };

  state.chats.unshift(newGroup);
  state.activeChatId = newGroup.id;
  document.getElementById("new-group-name").value = "";
  document.getElementById("group-modal").classList.add("hidden");
  saveState();
  renderChatList();
  renderActiveChat();
});

document.getElementById("open-new-chat-btn").addEventListener("click", () => {
  document.getElementById("new-chat-modal").classList.remove("hidden");
});

document.getElementById("new-dm-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("new-dm-name").value.trim();
  const handle = document.getElementById("new-dm-handle").value.trim();
  if (!name || !handle) return;

  const newDm = {
    id: `dm_${Date.now()}`,
    type: "dm",
    name,
    handle: handle.startsWith("@") || handle.includes("@") ? handle : `@${handle}`,
    avatar: `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
    online: true,
    pinned: false,
    muted: false,
    unread: 0,
    messages: []
  };

  state.chats.unshift(newDm);
  state.activeChatId = newDm.id;
  document.getElementById("new-dm-name").value = "";
  document.getElementById("new-dm-handle").value = "";
  document.getElementById("new-chat-modal").classList.add("hidden");
  saveState();
  renderChatList();
  renderActiveChat();
});

function openCallModal(mode) {
  const chat = state.chats.find((c) => c.id === state.activeChatId);
  if (!chat) return;
  document.getElementById("call-avatar").src = chat.avatar;
  document.getElementById("call-target-name").textContent = `${mode} Call • ${chat.name}`;
  document.getElementById("call-modal").classList.remove("hidden");
}

document.getElementById("voice-call-btn").addEventListener("click", () => openCallModal("Voice"));
document.getElementById("video-call-btn").addEventListener("click", () => openCallModal("Video"));
document.getElementById("end-call-btn").addEventListener("click", () => {
  document.getElementById("call-modal").classList.add("hidden");
});

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById(btn.dataset.closeModal).classList.add("hidden");
  });
});

// INIT
loadState();
if (state.user) {
  enterWorkspace();
}
