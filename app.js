/* =========================================
   CHATVAULT — MAIN APPLICATION
========================================= */

const SUPABASE_URL = "https://dzkdcrpcltqfatmazlpt.supabase.co";
const SUPABASE_KEY = "sb_publishable_FXv-e1b3nPaAXjJqGQeRoQ_eaqyK9vf";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

/* =========================================
   ELEMENT HELPERS
========================================= */

const getElement = (id) => document.getElementById(id);

function showMessage(element, message) {
  if (element) element.textContent = message;
}

function getDisplayName(person) {
  return person?.display_name || person?.username || "User";
}

function getInitial(person) {
  return getDisplayName(person).charAt(0).toUpperCase();
}

function normalizeFriend(person) {
  return {
    ...person,
    friend_id: person.friend_id || person.id
  };
}

/* =========================================
   NAVIGATION
========================================= */

const navItems = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".app-section");
const pageTitle = getElement("pageTitle");

function openSection(tabName) {
  const target = getElement(tabName);
  if (!target) return;

  sections.forEach(section => {
    section.classList.remove("active");
  });

  navItems.forEach(item => {
    item.classList.remove("active");
  });

  target.classList.add("active");

  const activeButton = document.querySelector(
    `.nav-item[data-tab="${tabName}"]`
  );

  if (activeButton) {
    activeButton.classList.add("active");

    if (pageTitle) {
      pageTitle.textContent = activeButton.textContent
        .trim()
        .replace(/^[^\w]+/, "");
    }
  }
}

navItems.forEach(button => {
  button.addEventListener("click", () => {
    openSection(button.dataset.tab);
  });
});

/* =========================================
   THEME
========================================= */

const themeToggle = getElement("appThemeToggle");

let savedTheme = "light";

try {
  savedTheme = localStorage.getItem("chatvault-theme") || "light";
} catch (error) {
  console.warn("Theme storage unavailable.");
}

if (savedTheme === "dark") {
  document.body.classList.add("dark");
}

function updateThemeButton() {
  if (!themeToggle) return;

  themeToggle.textContent =
    document.body.classList.contains("dark") ? "☀️" : "🌙";
}

updateThemeButton();

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark");

    const theme = document.body.classList.contains("dark")
      ? "dark"
      : "light";

    try {
      localStorage.setItem("chatvault-theme", theme);
    } catch (error) {
      console.warn("Could not save theme.");
    }

    updateThemeButton();
  });
}

/* =========================================
   CURRENT USER
========================================= */

let currentUser = null;
let currentChatFriend = null;
let chatSubscription = null;
let presenceHeartbeat = null;
let friendsRefreshTimer = null;

let connectionCheckTimer = null;
let connectionOverlay = null;
let connectionAvailable = navigator.onLine;


let miniGameTimer = null;
let miniGameScore = 0;
let miniGameTime = 30;

function createConnectionOverlay() {
  if (connectionOverlay) return;

  connectionOverlay = document.createElement("div");
  connectionOverlay.id = "connectionOverlay";

  Object.assign(connectionOverlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "99999",
    background: "rgba(20, 17, 30, 0.97)",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    overflowY: "auto",
    color: "#ffffff"
  });

  connectionOverlay.innerHTML = `
    <div style="width:100%;max-width:420px;text-align:center">

      <div style="font-size:42px">🌐</div>

      <h2>Connection lost</h2>

      <p style="color:#d0c5e8;line-height:1.6">
        ChatVault needs an internet connection.
        Play a quick game while you wait!
      </p>

      <p id="connectionStatusText"
         style="color:#c2a7f2">
        Waiting for connection...
      </p>

      <div style="
        background:#282238;
        border:1px solid #574477;
        border-radius:18px;
        padding:20px;
        margin-top:20px;
      ">

        <h2 style="color:#c9adff;margin-top:0">
          ⭐ Star Catcher
        </h2>

        <p style="color:#d0c5e8">
          Catch as many stars as possible in 30 seconds!
        </p>

        <div style="
          display:flex;
          justify-content:space-around;
          margin:15px 0;
          font-weight:bold;
        ">
          <span>Score: <span id="gameScore">0</span></span>
          <span>Time: <span id="gameTime">30</span>s</span>
        </div>

        <div id="gameArea" style="
          position:relative;
          height:190px;
          background:#191526;
          border:1px solid #8063ad;
          border-radius:14px;
          overflow:hidden;
        ">
          <button id="starTarget" style="
            position:absolute;
            display:none;
            border:0;
            background:transparent;
            font-size:34px;
            cursor:pointer;
          ">⭐</button>

          <p id="gameInstructions" style="
            position:absolute;
            inset:0;
            display:flex;
            align-items:center;
            justify-content:center;
            color:#c9bddc;
          ">
            Press Start Game to play!
          </p>
        </div>

        <button id="startMiniGame" style="
          margin-top:16px;
          width:100%;
          padding:13px;
          border:0;
          border-radius:10px;
          background:#9875df;
          color:white;
          font-weight:bold;
          cursor:pointer;
        ">
          Start Game
        </button>

      </div>

      <p style="
        font-size:12px;
        color:#a99bbf;
        margin-top:18px;
      ">
        Your ChatVault messages and account remain safe.
      </p>

    </div>
  `;

  document.body.appendChild(connectionOverlay);

  const startButton = getElement("startMiniGame");

  if (startButton) {
    startButton.addEventListener("click", startMiniGame);
  }

  const star = getElement("starTarget");

  if (star) {
    star.addEventListener("click", catchStar);
  }
}

function startMiniGame() {
  clearInterval(miniGameTimer);

  miniGameScore = 0;
  miniGameTime = 30;

  showMessage(getElement("gameScore"), "0");
  showMessage(getElement("gameTime"), "30");

  const instructions = getElement("gameInstructions");
  const star = getElement("starTarget");
  const startButton = getElement("startMiniGame");

  if (!star || !instructions || !startButton) return;

  instructions.style.display = "none";
  star.style.display = "block";
  startButton.disabled = true;
  startButton.textContent = "Game Running...";

  moveStar();

  miniGameTimer = setInterval(() => {
    miniGameTime--;

    showMessage(getElement("gameTime"), String(miniGameTime));

    if (miniGameTime <= 0) {
      endMiniGame();
    }
  }, 1000);
}

function moveStar() {
  const area = getElement("gameArea");
  const star = getElement("starTarget");

  if (!area || !star) return;

  const maxX = Math.max(0, area.clientWidth - 45);
  const maxY = Math.max(0, area.clientHeight - 45);

  star.style.left = Math.floor(Math.random() * maxX) + "px";
  star.style.top = Math.floor(Math.random() * maxY) + "px";
}

function catchStar() {
  if (miniGameTime <= 0) return;

  miniGameScore++;

  showMessage(
    getElement("gameScore"),
    String(miniGameScore)
  );

  moveStar();
}

function endMiniGame() {
  clearInterval(miniGameTimer);
  miniGameTimer = null;

  const star = getElement("starTarget");
  const instructions = getElement("gameInstructions");
  const startButton = getElement("startMiniGame");

  if (star) star.style.display = "none";

  if (instructions) {
    instructions.style.display = "flex";
    instructions.textContent =
      "Game over! You caught " + miniGameScore + " stars! ⭐";
  }

  if (startButton) {
    startButton.disabled = false;
    startButton.textContent = "Play Again";
  }
}

function stopMiniGame() {
  clearInterval(miniGameTimer);
  miniGameTimer = null;
}

function showOfflineScreen() {
  createConnectionOverlay();

  connectionOverlay.style.display = "flex";
  connectionAvailable = false;
}

function hideOfflineScreen() {
  stopMiniGame();

  if (connectionOverlay) {
    connectionOverlay.style.display = "none";
  }

  connectionAvailable = true;
}

async function checkInternetConnection() {
  if (!navigator.onLine) {
    showOfflineScreen();
    return false;
  }

  if (!currentUser) return false;

  try {
    const { error } = await supabaseClient
      .from("profiles")
      .select("id")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (error) throw error;

    const wasOffline = !connectionAvailable;

    hideOfflineScreen();

    if (wasOffline) {
      await updateMyPresence(true);

      await Promise.all([
        loadFriendsList(),
        loadFriendRequests(),
        loadOutgoingFriendRequests(),
        loadSuggestedFriends()
      ]);

      if (currentChatFriend) {
        await loadChatMessages();
        subscribeToChatMessages();
      }
    }

    return true;
  } catch (error) {
    console.warn("Internet connection unavailable:", error.message);
    showOfflineScreen();
    return false;
  }
}

window.addEventListener("offline", showOfflineScreen);

window.addEventListener("online", async () => {
  const statusText = getElement("connectionStatusText");

  if (statusText) {
    statusText.textContent = "Reconnecting...";
  }

  await checkInternetConnection();
});

function startConnectionMonitor() {
  if (connectionCheckTimer) {
    clearInterval(connectionCheckTimer);
  }

  connectionCheckTimer = setInterval(() => {
    checkInternetConnection();
  }, 20000);

  checkInternetConnection();
}

async function updateMyPresence(isOnline) {
  if (!currentUser) return;

  const { error } = await supabaseClient
    .from("profiles")
    .update({
      is_online: isOnline,
      last_seen: new Date().toISOString()
    })
    .eq("id", currentUser.id);

  if (error) {
    console.error("Presence update error:", error.message);
  }
}

function startPresenceHeartbeat() {
  if (presenceHeartbeat) clearInterval(presenceHeartbeat);
  if (friendsRefreshTimer) clearInterval(friendsRefreshTimer);

  // Refresh your online status every 30 seconds.
  presenceHeartbeat = setInterval(() => {
    updateMyPresence(true);
  }, 30000);

  // Refresh friends' displayed status every 30 seconds.
  friendsRefreshTimer = setInterval(() => {
    loadFriendsList();
  }, 30000);
}

function getFriendPresence(friend) {
  const lastSeen = friend.last_seen
    ? new Date(friend.last_seen).getTime()
    : 0;

  const recentlyActive =
    lastSeen && Date.now() - lastSeen < 90000;

  if (friend.is_online && recentlyActive) {
    return "🟢 Online";
  }

  if (lastSeen) {
    return "⚪ Last seen " +
      new Date(lastSeen).toLocaleString();
  }

  return "⚪ Offline";
}
async function loadApp() {
  const {
    data: { session },
    error
  } = await supabaseClient.auth.getSession();

  if (error || !session) {
    window.location.href = "index.html";
    return;
  }

currentUser = session.user;

createConnectionOverlay();

if (!navigator.onLine) {
  showOfflineScreen();
} else {
  await checkInternetConnection();
}

startConnectionMonitor();

await updateMyPresence(true);
startPresenceHeartbeat();
  const { data: profile, error: profileError } =
    await supabaseClient
      .from("profiles")
      .select("username, display_name")
      .eq("id", currentUser.id)
      .maybeSingle();

  if (profileError) {
    console.error("Profile error:", profileError.message);
  }

  const username =
    profile?.username ||
    currentUser.user_metadata?.username ||
    "New user";

  const displayName =
    profile?.display_name || username;

  showMessage(getElement("sidebarName"), displayName);
  showMessage(getElement("sidebarUsername"), "@" + username);
  showMessage(getElement("sidebarAvatar"), displayName.charAt(0).toUpperCase());

  // Load the existing app features after authentication.
  await Promise.all([
    loadFriendsList(),
    loadFriendRequests(),
    loadOutgoingFriendRequests(),
    loadSuggestedFriends()
  ]);
}

/* =========================================
   LOG OUT
========================================= */

const logoutButton = getElement("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    await updateMyPresence(false);

if (presenceHeartbeat) clearInterval(presenceHeartbeat);
if (friendsRefreshTimer) clearInterval(friendsRefreshTimer);
if (presenceHeartbeat) clearInterval(presenceHeartbeat);
if (friendsRefreshTimer) clearInterval(friendsRefreshTimer);
const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert(error.message);
      logoutButton.disabled = false;
      return;
    }

    window.location.href = "index.html";
  });
}

/* =========================================
   FIND FRIENDS
========================================= */

const friendSearch = getElement("friendSearch");
const findFriendsButton = getElement("findFriendsButton");
const peopleSearchPanel = getElement("peopleSearchPanel");
const peopleSearchResults = getElement("peopleSearchResults");

if (findFriendsButton) {
  findFriendsButton.addEventListener("click", () => {
    if (peopleSearchPanel) {
      peopleSearchPanel.hidden = false;
      peopleSearchPanel.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }

    if (friendSearch) friendSearch.focus();
  });
}

/* =========================================
   USER SEARCH
========================================= */

if (friendSearch && peopleSearchResults) {
  let searchNumber = 0;

  friendSearch.addEventListener("input", async () => {
    const term = friendSearch.value.trim();
    const thisSearch = ++searchNumber;

    if (term.length < 2) {
      showMessage(
        peopleSearchResults,
        "Type at least 2 characters to search."
      );
      return;
    }

    showMessage(peopleSearchResults, "Searching...");

    const { data, error } = await supabaseClient.rpc(
      "search_chatvault_users",
      { search_term: term }
    );

    if (thisSearch !== searchNumber) return;
 
    if (error) {
      console.error("Search error:", error);
      showMessage(peopleSearchResults, "Could not search users.");
      return;
    }

    peopleSearchResults.replaceChildren();

    if (!data || data.length === 0) {
      showMessage(peopleSearchResults, "No users found.");
      return;
    }

    data.forEach(person => {
      const card = document.createElement("div");
      card.className = "friend-card";

      const avatar = document.createElement("div");
      avatar.className = "friend-avatar";
      avatar.textContent = getInitial(person);

      const info = document.createElement("div");
      info.className = "friend-card-info";

      const name = document.createElement("strong");
      name.textContent = getDisplayName(person);

      const username = document.createElement("small");
      username.textContent = "@" + person.username;

      const addButton = document.createElement("button");
      addButton.className = "primary-button";
      addButton.textContent = "Add Friend";

      addButton.addEventListener("click", async () => {
        addButton.disabled = true;
        addButton.textContent = "Sending...";

        const { error } = await supabaseClient.rpc(
          "send_friend_request",
          { target_user_id: person.id }
        );

        if (error) {
          console.error(error);
          alert(error.message);
          addButton.disabled = false;
          addButton.textContent = "Add Friend";
          return;
        }

        addButton.textContent = "Request Sent";

        await loadOutgoingFriendRequests();
        await loadSuggestedFriends();
      });

      info.append(name, username);
      card.append(avatar, info, addButton);
      peopleSearchResults.appendChild(card);
    });
  });
}

/* =========================================
   INCOMING FRIEND REQUESTS
========================================= */

async function loadFriendRequests() {
  const container = getElement("friendRequests");
  const count = getElement("requestCount");

  if (!container) return;

  const { data, error } = await supabaseClient.rpc(
    "get_incoming_friend_requests"
  );

  if (error) {
    console.error("Incoming requests error:", error);
    showMessage(container, "Could not load requests.");
    return;
  }

  const requests = data || [];

  showMessage(count, String(requests.length));
  container.replaceChildren();

  if (requests.length === 0) {
    showMessage(container, "No new friend requests yet.");
    return;
  }

  requests.forEach(request => {
    const card = document.createElement("div");
    card.className = "friend-card";

    const info = document.createElement("div");
    info.className = "friend-card-info";

    const name = document.createElement("strong");
    name.textContent = getDisplayName(request);

    const username = document.createElement("small");
    username.textContent = "@" + request.username;

    const accept = document.createElement("button");
    accept.className = "primary-button";
    accept.textContent = "Accept";

    const decline = document.createElement("button");
    decline.className = "secondary-button";
    decline.textContent = "Decline";

    accept.addEventListener("click", async () => {
      accept.disabled = true;
      decline.disabled = true;

      const { error } = await supabaseClient.rpc(
        "respond_to_friend_request",
        {
          request_id: request.request_id,
          new_status: "accepted"
        }
      );

      if (error) {
        console.error(error);
        alert(error.message);
        accept.disabled = false;
        decline.disabled = false;
        return;
      }

      await loadFriendRequests();
      await loadFriendsList();
      await loadSuggestedFriends();
    });

    decline.addEventListener("click", async () => {
      accept.disabled = true;
      decline.disabled = true;

      const { error } = await supabaseClient.rpc(
        "respond_to_friend_request",
        {
          request_id: request.request_id,
          new_status: "declined"
        }
      );

      if (error) {
        console.error(error);
        alert(error.message);
        accept.disabled = false;
        decline.disabled = false;
        return;
      }

      await loadFriendRequests();
      await loadSuggestedFriends();
    });

    info.append(name, username);
    card.append(info, accept, decline);
    container.appendChild(card);
  });
}

/* =========================================
   MY FRIENDS
========================================= */

async function loadFriendsList() {
  const container = getElement("friendsList");
  const count = getElement("friendsCount");

  if (!container) return;

  const { data, error } = await supabaseClient.rpc(
  "get_my_friends_with_presence"
);

  if (error) {
    console.error("Friends error:", error);
    showMessage(container, "Could not load your friends.");
    return;
  }

  const friends = (data || []).map(normalizeFriend);

  showMessage(count, String(friends.length));
  container.replaceChildren();

  if (friends.length === 0) {
    showMessage(
      container,
      "Your friends will appear here when you accept requests."
    );
    return;
  }

  friends.forEach(friend => {
    const card = document.createElement("div");
    card.className = "friend-card friend-open-chat";

    const avatar = document.createElement("div");
    avatar.className = "friend-avatar";
    avatar.textContent = getInitial(friend);

    const info = document.createElement("div");
    info.className = "friend-card-info";

    const name = document.createElement("strong");
    name.textContent = getDisplayName(friend);

   const username = document.createElement("small");
username.textContent = "@" + friend.username;

const presence = document.createElement("small");
const lastSeen = friend.last_seen
  ? new Date(friend.last_seen).getTime()
  : 0;

const isOnline =
  friend.is_online &&
  lastSeen &&
  Date.now() - lastSeen < 90000;

presence.className = isOnline
  ? "friend-presence online"
  : "friend-presence offline";

presence.textContent = getFriendPresence(friend);
info.append(name, username, presence);
    card.append(avatar, info);

    card.addEventListener("click", () => {
      openPrivateChat(friend);
    });

    container.appendChild(card);
  });
}

/* =========================================
   OUTGOING FRIEND REQUESTS
========================================= */

async function loadOutgoingFriendRequests() {
  const container = getElement("outgoingFriendRequests");

  if (!container) return;

  const { data, error } = await supabaseClient.rpc(
    "get_outgoing_friend_requests"
  );

  if (error) {
    console.error("Outgoing requests error:", error);
    showMessage(container, "Could not load sent requests.");
    return;
  }

  const requests = data || [];
  container.replaceChildren();

  if (requests.length === 0) {
    showMessage(container, "No pending sent requests.");
    return;
  }

  requests.forEach(person => {
    const card = document.createElement("div");
    card.className = "friend-card";

    const info = document.createElement("div");
    info.className = "friend-card-info";

    const name = document.createElement("strong");
    name.textContent = getDisplayName(person);

    const username = document.createElement("small");
    username.textContent = "@" + person.username;

    const status = document.createElement("small");
    status.textContent = "Request pending";

    const cancelButton = document.createElement("button");
    cancelButton.className = "secondary-button";
    cancelButton.textContent = "Cancel Request";

    cancelButton.addEventListener("click", async () => {
      cancelButton.disabled = true;
      cancelButton.textContent = "Cancelling...";

      const { data, error } = await supabaseClient.rpc(
        "cancel_friend_request",
        { request_id: person.request_id }
      );

      if (error || !data) {
        console.error("Cancel request error:", error);
        alert(error?.message || "Could not cancel this request.");
        cancelButton.disabled = false;
        cancelButton.textContent = "Cancel Request";
        return;
      }

      await loadOutgoingFriendRequests();
      await loadSuggestedFriends();
    });

    info.append(name, username, status);
    card.append(info, cancelButton);
    container.appendChild(card);
  });
}

/* =========================================
   SUGGESTED FRIENDS
========================================= */

async function loadSuggestedFriends() {
  const container = getElement("suggestedFriends");

  if (!container) return;

  const { data, error } = await supabaseClient.rpc(
    "get_suggested_users"
  );

  if (error) {
    console.error("Suggestions error:", error);
    showMessage(container, "Could not load suggested friends.");
    return;
  }

  const people = data || [];
  container.replaceChildren();

  if (people.length === 0) {
    showMessage(container, "No suggestions available yet.");
    return;
  }

  people.forEach(person => {
    const card = document.createElement("div");
    card.className = "friend-card";

    const avatar = document.createElement("div");
    avatar.className = "friend-avatar";
    avatar.textContent = getInitial(person);

    const info = document.createElement("div");
    info.className = "friend-card-info";

    const name = document.createElement("strong");
    name.textContent = getDisplayName(person);

    const username = document.createElement("small");
    username.textContent = "@" + person.username;

    const addButton = document.createElement("button");
    addButton.className = "secondary-button";
    addButton.textContent = "Add Friend";

    addButton.addEventListener("click", async () => {
      addButton.disabled = true;
      addButton.textContent = "Sending...";

      const { error } = await supabaseClient.rpc(
        "send_friend_request",
        { target_user_id: person.id }
      );

      if (error) {
        console.error(error);
        alert(error.message);
        addButton.disabled = false;
        addButton.textContent = "Add Friend";
        return;
      }

      addButton.textContent = "Request Sent";

      await loadOutgoingFriendRequests();
      await loadSuggestedFriends();
    });

    info.append(name, username);
    card.append(avatar, info, addButton);
    container.appendChild(card);
  });
}

/* =========================================
   PRIVATE CHAT
========================================= */

async function openPrivateChat(friend) {
  if (!currentUser) return;

  currentChatFriend = normalizeFriend(friend);

  if (!currentChatFriend.friend_id) {
    alert("Could not identify this friend.");
    currentChatFriend = null;
    return;
  }

  openSection("messages");

  const empty = getElement("chatEmpty");
  const privateChat = getElement("privateChat");

  if (empty) empty.hidden = true;
  if (privateChat) privateChat.hidden = false;

  showMessage(
    getElement("chatPersonName"),
    getDisplayName(friend)
  );

  showMessage(
    getElement("chatPersonUsername"),
    "@" + friend.username
  );

  showMessage(
    getElement("chatPersonAvatar"),
    getInitial(friend)
  );

  await loadChatMessages();
  subscribeToChatMessages();
}

/* =========================================
   LOAD CHAT MESSAGES
========================================= */

async function loadChatMessages() {
  if (!currentChatFriend || !currentUser) return;

  const container = getElement("chatMessages");
  if (!container) return;

  const friendId = currentChatFriend.friend_id;
  const myId = currentUser.id;

  const { data, error } = await supabaseClient
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${myId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${myId})`
    )
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Message loading error:", error);
    showMessage(container, "Could not load messages.");
    return;
  }

  container.replaceChildren();

  (data || []).forEach(message => {
    const bubble = document.createElement("div");

    bubble.className =
      message.sender_id === myId
        ? "message-bubble sent"
        : "message-bubble received";

    const content = document.createElement("div");
    content.textContent = message.content;

    const timestamp = document.createElement("small");
    timestamp.className = "message-time";

    timestamp.textContent = message.created_at
      ? new Date(message.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        })
      : "";

    bubble.append(content, timestamp);
    container.appendChild(bubble);
  });

  container.scrollTop = container.scrollHeight;
}

/* =========================================
   SEND MESSAGE
========================================= */

const messageForm = getElement("messageForm");

if (messageForm) {
  messageForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentChatFriend || !currentUser) return;

if (!connectionAvailable || !navigator.onLine) {
  showOfflineScreen();
  alert("You need an internet connection to send messages.");
  return;
}

    const input = getElement("messageInput");
    if (!input) return;

    const content = input.value.trim();
    if (!content) return;

    const submitButton = messageForm.querySelector(
      'button[type="submit"]'
    );

    if (submitButton) submitButton.disabled = true;

    const { error } = await supabaseClient
      .from("messages")
      .insert({
        sender_id: currentUser.id,
        receiver_id: currentChatFriend.friend_id,
        content
      });

    if (error) {
      console.error("Send message error:", error);
      alert(error.message);
      if (submitButton) submitButton.disabled = false;
      return;
    }

    input.value = "";

    await loadChatMessages();

    if (submitButton) submitButton.disabled = false;
    input.focus();
  });
}

/* =========================================
   BACK TO FRIENDS
========================================= */

const backToFriends = getElement("backToFriends");

if (backToFriends) {
  backToFriends.addEventListener("click", async () => {
    if (chatSubscription) {
      await supabaseClient.removeChannel(chatSubscription);
      chatSubscription = null;
    }

    currentChatFriend = null;

    const privateChat = getElement("privateChat");
    const chatEmpty = getElement("chatEmpty");

    if (privateChat) privateChat.hidden = true;
    if (chatEmpty) chatEmpty.hidden = false;

    openSection("friends");
  });
}

/* =========================================
   REALTIME CHAT UPDATES
========================================= */

function subscribeToChatMessages() {
  if (chatSubscription) {
    supabaseClient.removeChannel(chatSubscription);
    chatSubscription = null;
  }

  if (!currentChatFriend || !currentUser) return;

  const friendId = currentChatFriend.friend_id;
  const myId = currentUser.id;

  chatSubscription = supabaseClient
    .channel("chat-" + myId + "-" + friendId)

    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `receiver_id=eq.${myId}`
      },
      payload => {
        const message = payload.new;

        if (message.sender_id === friendId) {
          loadChatMessages();
        }
      }
    )

    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `receiver_id=eq.${friendId}`
      },
      payload => {
        const message = payload.new;

        if (message.sender_id === myId) {
          loadChatMessages();
        }
      }
    )

    .subscribe(status => {
      console.log("Chat realtime status:", status);
    });
}

/* =========================================
   AUTHENTICATION STATE
========================================= */

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    window.location.href = "index.html";
  }
});

/* =========================================
   START CHATVAULT
========================================= */

loadApp().catch(error => {
  console.error("ChatVault startup error:", error);
});
