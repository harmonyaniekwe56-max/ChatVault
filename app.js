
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

  // Load conversations whenever Messages is opened
  if (tabName === "messages") {
    loadConversations();
  }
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

/* =========================================
   CHATVAULT — OFFLINE ARCADE
========================================= */

let arcadeFrame = null;
let arcadeGame = null;
let arcadeScore = 0;
let arcadeRunning = false;
let arcadeLastTime = 0;
let arcadeKeys = {};
let arcadeSnakeTimer = 0;
let arcadeGameOver = false;

const ARCADE_WIDTH = 360;
const ARCADE_HEIGHT = 420;

function createConnectionOverlay() {
  if (connectionOverlay) return;

  connectionOverlay = document.createElement("div");
  connectionOverlay.id = "connectionOverlay";

  Object.assign(connectionOverlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "99999",
    background: "#171421",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    padding: "18px",
    overflowY: "auto",
    color: "white"
  });

  connectionOverlay.innerHTML = `
    <div style="width:100%;max-width:520px;text-align:center">

      <div style="font-size:38px">🌐</div>
      <h2>You're offline</h2>

      <p style="color:#c9bddc">
        ChatVault needs internet to work.
        Enjoy the Offline Arcade while you reconnect.
      </p>

      <p id="connectionStatusText" style="color:#c2a7f2">
        Waiting for connection...
      </p>

      <div id="arcadeMenu">
        <h2 style="color:#c2a7f2">🎮 Offline Arcade</h2>
        <p>Choose a game to play.</p>

        <div style="
          display:grid;
          grid-template-columns:repeat(2,minmax(0,1fr));
          gap:12px;
          margin:20px 0;
        ">
          <button class="arcade-choice" data-game="snake">🐍 Snake</button>
          <button class="arcade-choice" data-game="blocks">🧩 Block Puzzle</button>
          <button class="arcade-choice" data-game="space">🚀 Space Defender</button>
          <button class="arcade-choice" data-game="runner">🏃 Endless Runner</button>
        </div>
      </div>

      <div id="arcadePlay" style="display:none">

        <h2 id="arcadeGameTitle" style="color:#c2a7f2"></h2>

        <div style="
          display:flex;
          justify-content:space-between;
          margin:12px 4px;
          font-weight:bold;
        ">
          <span>Score: <span id="arcadeScore">0</span></span>
          <span id="arcadeStatus">Playing</span>
        </div>

        <canvas id="arcadeCanvas"
          width="360"
          height="420"
          style="
            display:block;
            width:100%;
            max-width:360px;
            margin:auto;
            background:#211c30;
            border:2px solid #8063ad;
            border-radius:14px;
            touch-action:none;
          ">
        </canvas>

        <p id="arcadeInstructions"
           style="color:#d0c5e8;font-size:13px">
        </p>

        <div style="
          display:flex;
          justify-content:center;
          gap:8px;
          flex-wrap:wrap;
          margin-top:12px;
        ">
          <button id="arcadeRestart">↻ Restart</button>
          <button id="arcadeBack">← Games</button>
        </div>

        <div id="arcadeTouchControls" style="
          display:flex;
          justify-content:center;
          gap:12px;
          margin-top:14px;
          flex-wrap:wrap;
        ">
          <button data-control="left">◀</button>
          <button data-control="up">▲</button>
          <button data-control="down">▼</button>
          <button data-control="right">▶</button>
          <button data-control="fire">●</button>
        </div>
      </div>

      <p style="font-size:12px;color:#a99bbf;margin-top:18px">
        Your account and messages are not available offline.
      </p>

    </div>
  `;

  document.body.appendChild(connectionOverlay);

  const style = document.createElement("style");
  style.id = "arcadeStyles";

  style.textContent = `
    .arcade-choice,
    #arcadeRestart,
    #arcadeBack,
    #arcadeTouchControls button {
      border:0;
      border-radius:12px;
      padding:15px 10px;
      background:#302644;
      color:white;
      font-weight:bold;
      cursor:pointer;
      font-size:14px;
    }

    .arcade-choice:hover,
    #arcadeRestart:hover,
    #arcadeBack:hover,
    #arcadeTouchControls button:hover {
      background:#9875df;
    }

    #arcadeRestart,
    #arcadeBack {
      padding:11px 18px;
    }

    #arcadeTouchControls button {
      min-width:55px;
      min-height:45px;
      user-select:none;
    }
  `;

  document.head.appendChild(style);

  connectionOverlay.querySelectorAll(".arcade-choice").forEach(button => {
    button.addEventListener("click", () => {
      startArcadeGame(button.dataset.game);
    });
  });

  getElement("arcadeRestart").addEventListener("click", () => {
    startArcadeGame(arcadeGame);
  });

  getElement("arcadeBack").addEventListener("click", showArcadeMenu);

  connectionOverlay.querySelectorAll("[data-control]").forEach(button => {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      arcadeKeys[button.dataset.control] = true;
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(eventName => {
      button.addEventListener(eventName, () => {
        arcadeKeys[button.dataset.control] = false;
      });
    });
  });
} 
function showOfflineScreen() {
  connectionAvailable = false;

  createConnectionOverlay();

  if (connectionOverlay) {
    connectionOverlay.style.display = "flex";
  }

  const status = getElement("connectionStatusText");

  if (status) {
    status.textContent = "You're offline. Reconnecting...";
  }

  stopMiniGame();
}

function hideOfflineScreen() {
  stopMiniGame();

  if (connectionOverlay) {
    connectionOverlay.style.display = "none";
  }

  connectionAvailable = true;
}

/* =========================================
   ARCADE NAVIGATION
========================================= */

function showArcadeMenu() {
  stopMiniGame();

  getElement("arcadeMenu").style.display = "block";
  getElement("arcadePlay").style.display = "none";
}

function stopMiniGame() {
  arcadeRunning = false;

  if (arcadeFrame) {
    cancelAnimationFrame(arcadeFrame);
    arcadeFrame = null;
  }

  arcadeKeys = {};
}

function updateArcadeScore() {
  const score = getElement("arcadeScore");
  if (score) score.textContent = arcadeScore;
}

function finishArcadeGame() {
  arcadeGameOver = true;
  arcadeRunning = false;

  const status = getElement("arcadeStatus");
  if (status) status.textContent = "Game Over";
}

function startArcadeGame(game) {
  stopMiniGame();

  arcadeScore = 0;
  arcadeGameOver = false;
  arcadeLastTime = 0;
  arcadeSnakeTimer = 0;
  arcadeGame = game;
  arcadeRunning = true;
  getElement("arcadeMenu").style.display = "none";
  getElement("arcadePlay").style.display = "block";

  const titles = {
    snake: "🐍 Snake",
    blocks: "🧩 Block Puzzle",
    space: "🚀 Space Defender",
    runner: "🏃 Endless Runner"
  };

  const instructions = {
    snake: "Use arrow keys or the buttons to eat the food.",
    blocks: "Use ← → to move, ↑ to rotate and ↓ to drop.",
    space: "Use ← → to move and SPACE to shoot.",
    runner: "Press SPACE or ▲ to jump over obstacles."
  };

  getElement("arcadeGameTitle").textContent = titles[game];
  getElement("arcadeInstructions").textContent = instructions[game];
  getElement("arcadeStatus").textContent = "Playing";

  updateArcadeScore();

  if (game === "snake") initSnake();
  if (game === "blocks") initBlocks();
  if (game === "space") initSpace();
  if (game === "runner") initRunner();

  arcadeFrame = requestAnimationFrame(arcadeLoop);
}

/* =========================================
   CANVAS HELPERS
========================================= */

function arcadeCanvas() {
  return getElement("arcadeCanvas");
}

function arcadeContext() {
  return arcadeCanvas().getContext("2d");
}

function arcadeBackground(ctx) {
  ctx.fillStyle = "#211c30";
  ctx.fillRect(0, 0, ARCADE_WIDTH, ARCADE_HEIGHT);
}

function arcadeText(ctx, text, x, y, size = 20) {
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${size}px Arial`;
  ctx.fillText(text, x, y);
}

/* =========================================
   SNAKE
========================================= */

let snake = [];
let snakeDirection = { x: 1, y: 0 };
let snakeFood = {};

function initSnake() {
  snake = [
    { x: 7, y: 8 },
    { x: 6, y: 8 },
    { x: 5, y: 8 }
  ];

  snakeDirection = { x: 1, y: 0 };
  placeSnakeFood();
}

function placeSnakeFood() {
  snakeFood = {
    x: Math.floor(Math.random() * 17) + 1,
    y: Math.floor(Math.random() * 17) + 1
  };
}

function updateSnake(dt) {
  arcadeSnakeTimer += dt;

  if (arcadeSnakeTimer < 120) return;

  arcadeSnakeTimer = 0;

  if (arcadeKeys.left && snakeDirection.x !== 1)
    snakeDirection = { x: -1, y: 0 };

  if (arcadeKeys.right && snakeDirection.x !== -1)
    snakeDirection = { x: 1, y: 0 };

  if (arcadeKeys.up && snakeDirection.y !== 1)
    snakeDirection = { x: 0, y: -1 };

  if (arcadeKeys.down && snakeDirection.y !== -1)
    snakeDirection = { x: 0, y: 1 };

  const head = {
    x: snake[0].x + snakeDirection.x,
    y: snake[0].y + snakeDirection.y
  };

  if (
    head.x < 0 || head.x >= 18 ||
    head.y < 0 || head.y >= 18 ||
    snake.some(part => part.x === head.x && part.y === head.y)
  ) {
    finishArcadeGame();
    return;
  }

  snake.unshift(head);

  if (head.x === snakeFood.x && head.y === snakeFood.y) {
    arcadeScore += 10;
    updateArcadeScore();
    placeSnakeFood();
  } else {
    snake.pop();
  }
}

function drawSnake(ctx) {
  arcadeBackground(ctx);

  ctx.fillStyle = "#ffcb65";
  ctx.fillRect(snakeFood.x * 20, snakeFood.y * 20, 17, 17);

  snake.forEach((part, index) => {
    ctx.fillStyle = index === 0 ? "#c2a7f2" : "#9875df";
    ctx.fillRect(part.x * 20, part.y * 20, 17, 17);
  });
}

/* =========================================
   BLOCK PUZZLE
========================================= */

let blockGrid = [];
let fallingBlock = null;

const blockShapes = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]]
];

function initBlocks() {
  blockGrid = Array.from({ length: 20 }, () => Array(10).fill(0));
  spawnBlock();
}

function spawnBlock() {
  const shape = blockShapes[
    Math.floor(Math.random() * blockShapes.length)
  ].map(row => [...row]);

  fallingBlock = {
    shape,
    x: 3,
    y: 0,
    timer: 0
  };

  if (blockCollision(0, 0, shape)) finishArcadeGame();
}

function blockCollision(dx, dy, shape = fallingBlock.shape) {
  return shape.some((row, y) =>
    row.some((cell, x) => {
      if (!cell) return false;

      const nx = fallingBlock.x + x + dx;
      const ny = fallingBlock.y + y + dy;

      return nx < 0 || nx >= 10 || ny >= 20 ||
        (ny >= 0 && blockGrid[ny][nx]);
    })
  );
}

function rotateBlock(shape) {
  return shape[0].map((_, index) =>
    shape.map(row => row[index]).reverse()
  );
}

function lockBlock() {
  fallingBlock.shape.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        const gy = fallingBlock.y + y;
        if (gy >= 0) blockGrid[gy][fallingBlock.x + x] = 1;
      }
    });
  });

  let cleared = 0;

  blockGrid = blockGrid.filter(row => {
    if (row.every(Boolean)) {
      cleared++;
      return false;
    }
    return true;
  });

  while (blockGrid.length < 20) {
    blockGrid.unshift(Array(10).fill(0));
  }

  arcadeScore += cleared * 100;
  updateArcadeScore();

  spawnBlock();
}

function updateBlocks(dt) {
  if (arcadeKeys.left) {
    arcadeKeys.left = false;
    if (!blockCollision(-1, 0)) fallingBlock.x--;
  }

  if (arcadeKeys.right) {
    arcadeKeys.right = false;
    if (!blockCollision(1, 0)) fallingBlock.x++;
  }

  if (arcadeKeys.up) {
    arcadeKeys.up = false;
    const rotated = rotateBlock(fallingBlock.shape);
    if (!blockCollision(0, 0, rotated)) fallingBlock.shape = rotated;
  }

  if (arcadeKeys.down) {
    arcadeKeys.down = false;
    if (!blockCollision(0, 1)) fallingBlock.y++;
  }

  fallingBlock.timer += dt;

  if (fallingBlock.timer > 550) {
    fallingBlock.timer = 0;

    if (!blockCollision(0, 1)) {
      fallingBlock.y++;
    } else {
      lockBlock();
    }
  }
}

function drawBlocks(ctx) {
  arcadeBackground(ctx);

  const cell = 19;
  const offsetX = 85;
  const offsetY = 20;

  ctx.strokeStyle = "#403653";

  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 10; x++) {
      ctx.strokeRect(offsetX + x * cell, offsetY + y * cell, cell, cell);

      if (blockGrid[y][x]) {
        ctx.fillStyle = "#9875df";
        ctx.fillRect(offsetX + x * cell + 1, offsetY + y * cell + 1, cell - 2, cell - 2);
      }
    }
  }

  fallingBlock.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        ctx.fillStyle = "#c2a7f2";
        ctx.fillRect(
          offsetX + (fallingBlock.x + x) * cell + 1,
          offsetY + (fallingBlock.y + y) * cell + 1,
          cell - 2,
          cell - 2
        );
      }
    });
  });
}

/* =========================================
   SPACE DEFENDER
========================================= */

let spaceShip = {};
let spaceBullets = [];
let spaceEnemies = [];
let spaceSpawnTimer = 0;

function initSpace() {
  spaceShip = { x: 165, y: 365 };
  spaceBullets = [];
  spaceEnemies = [];
  spaceSpawnTimer = 0;
}

function updateSpace(dt) {
  if (arcadeKeys.left) spaceShip.x -= 4;
  if (arcadeKeys.right) spaceShip.x += 4;

  spaceShip.x = Math.max(12, Math.min(320, spaceShip.x));

  if (arcadeKeys.fire || arcadeKeys.space) {
    if (!spaceBullets.length ||
        spaceBullets[spaceBullets.length - 1].y < spaceShip.y - 45) {
      spaceBullets.push({ x: spaceShip.x + 12, y: spaceShip.y });
    }
  }

  spaceBullets.forEach(b => b.y -= 6);
  spaceBullets = spaceBullets.filter(b => b.y > 0);

  spaceSpawnTimer += dt;

  if (spaceSpawnTimer > 1000) {
    spaceSpawnTimer = 0;

    spaceEnemies.push({
      x: Math.random() * 320 + 10,
      y: -20
    });
  }

  spaceEnemies.forEach(enemy => enemy.y += 1.8);

  spaceBullets.forEach(bullet => {
    spaceEnemies.forEach(enemy => {
      if (
        Math.abs(bullet.x - enemy.x) < 18 &&
        Math.abs(bullet.y - enemy.y) < 18 &&
        !enemy.hit
      ) {
        enemy.hit = true;
        bullet.y = -100;
        arcadeScore += 10;
        updateArcadeScore();
      }
    });
  });

  spaceEnemies = spaceEnemies.filter(enemy => {
    if (enemy.hit) return false;

    if (enemy.y > 390) {
      finishArcadeGame();
      return false;
    }

    return true;
  });
}

function drawSpace(ctx) {
  arcadeBackground(ctx);

  ctx.fillStyle = "#c2a7f2";
  ctx.beginPath();
  ctx.moveTo(spaceShip.x, spaceShip.y);
  ctx.lineTo(spaceShip.x + 24, spaceShip.y + 30);
  ctx.lineTo(spaceShip.x - 24, spaceShip.y + 30);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffcf70";

  spaceBullets.forEach(b => {
    ctx.fillRect(b.x, b.y, 5, 12);
  });

  ctx.fillStyle = "#ff718c";

  spaceEnemies.forEach(enemy => {
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, 12, 0, Math.PI * 2);
    ctx.fill();
  });
}

/* =========================================
   ENDLESS RUNNER
========================================= */

let runner = {};
let runnerObstacles = [];
let runnerTimer = 0;

function initRunner() {
  runner = {
    x: 65,
    y: 335,
    velocity: 0,
    jumping: false
  };

  runnerObstacles = [];
  runnerTimer = 0;
}

function updateRunner(dt) {
  if ((arcadeKeys.up || arcadeKeys.space) && !runner.jumping) {
    runner.velocity = -11;
    runner.jumping = true;
  }

  runner.y += runner.velocity;
  runner.velocity += 0.55;

  if (runner.y >= 335) {
    runner.y = 335;
    runner.velocity = 0;
    runner.jumping = false;
  }

  runnerTimer += dt;

  if (runnerTimer > 1300) {
    runnerTimer = 0;

    runnerObstacles.push({
      x: 370,
      width: 22,
      height: 35
    });
  }

  runnerObstacles.forEach(obstacle => {
    obstacle.x -= 4;
  });

  runnerObstacles = runnerObstacles.filter(obstacle => {
    if (obstacle.x < -30) {
      arcadeScore += 1;
      updateArcadeScore();
      return false;
    }

    const hit =
      runner.x + 25 > obstacle.x &&
      runner.x - 15 < obstacle.x + obstacle.width &&
      runner.y + 25 > 380 - obstacle.height;

    if (hit) finishArcadeGame();

    return true;
  });
}

function drawRunner(ctx) {
  arcadeBackground(ctx);

  ctx.fillStyle = "#a78be9";
  ctx.fillRect(0, 380, 360, 3);

  ctx.fillStyle = "#c2a7f2";
  ctx.fillRect(runner.x, runner.y, 25, 40);

  ctx.fillStyle = "#ff718c";

  runnerObstacles.forEach(obstacle => {
    ctx.fillRect(
      obstacle.x,
      380 - obstacle.height,
      obstacle.width,
      obstacle.height
    );
  });

  arcadeText(ctx, "RUN!", 145, 70, 22);
}

/* =========================================
   ARCADE GAME LOOP
========================================= */

function arcadeLoop(timestamp) {
  if (!arcadeRunning) return;

  const dt = Math.min(timestamp - (arcadeLastTime || timestamp), 50);
  arcadeLastTime = timestamp;

  const ctx = arcadeContext();

  if (arcadeGame === "snake") {
    updateSnake(dt);
    drawSnake(ctx);
  }

  if (arcadeGame === "blocks") {
    updateBlocks(dt);
    drawBlocks(ctx);
  }

  if (arcadeGame === "space") {
    updateSpace(dt);
    drawSpace(ctx);
  }

  if (arcadeGame === "runner") {
    updateRunner(dt);
    drawRunner(ctx);
  }

  if (arcadeGameOver) {
    ctx.fillStyle = "rgba(15,10,25,0.75)";
    ctx.fillRect(0, 160, 360, 100);

    arcadeText(ctx, "GAME OVER", 105, 205, 25);
    arcadeText(ctx, "Score: " + arcadeScore, 125, 238, 18);
  }

  if (arcadeRunning) {
    arcadeFrame = requestAnimationFrame(arcadeLoop);
  }
}

/* =========================================
   KEYBOARD CONTROLS
========================================= */

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if (
    ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
      .includes(key)
  ) {
    event.preventDefault();
  }

  if (key === "arrowleft" || key === "a") arcadeKeys.left = true;
  if (key === "arrowright" || key === "d") arcadeKeys.right = true;
  if (key === "arrowup" || key === "w") arcadeKeys.up = true;
  if (key === "arrowdown" || key === "s") arcadeKeys.down = true;
  if (key === " " || key === "enter") {
    arcadeKeys.space = true;
    arcadeKeys.fire = true;
  }
});

window.addEventListener("keyup", event => {
  const key = event.key.toLowerCase();

  if (key === "arrowleft" || key === "a") arcadeKeys.left = false;
  if (key === "arrowright" || key === "d") arcadeKeys.right = false;
  if (key === "arrowup" || key === "w") arcadeKeys.up = false;
  if (key === "arrowdown" || key === "s") arcadeKeys.down = false;

  if (key === " " || key === "enter") {
    arcadeKeys.space = false;
    arcadeKeys.fire = false;
  }
});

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

window.addEventListener("offline", () => {
  showOfflineScreen();
});

window.addEventListener("online", async () => {
  const isConnected = await checkInternetConnection();

  if (!isConnected) return;

  await Promise.all([
    loadFriendsList(),
    loadFriendRequests(),
    loadOutgoingFriendRequests(),
    loadSuggestedFriends()
  ]);

  await updateMyPresence(true);

  if (currentChatFriend) {
    await loadChatMessages();
    subscribeToChatMessages();
  }
});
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

function startConnectionMonitor() {
  if (connectionCheckTimer) {
    clearInterval(connectionCheckTimer);
  }

  connectionCheckTimer = setInterval(() => {
    if (!navigator.onLine) {
      showOfflineScreen();
    }
  }, 10000);
}

async function loadApp() {
  try {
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
    }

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
    showMessage(
      getElement("sidebarAvatar"),
      displayName.charAt(0).toUpperCase()
    );

    startConnectionMonitor();

    if (navigator.onLine) {
      await Promise.all([
        loadFriendsList(),
        loadFriendRequests(),
        loadOutgoingFriendRequests(),
        loadSuggestedFriends()
      ]);

      await updateMyPresence(true);
      startPresenceHeartbeat();
    }

  } catch (error) {
    console.error("ChatVault startup error:", error);
  }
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
if (connectionCheckTimer) clearInterval(connectionCheckTimer);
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
   const { data: userData } = await supabaseClient.auth.getUser();

console.log("CURRENT LOGGED-IN USER:", userData.user?.id);
console.log("INCOMING FRIEND REQUESTS:", data);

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
  const onlineContainer = getElement("onlineFriends");

  if (!container) return;

  const { data, error } = await supabaseClient.rpc(
    "get_my_friends_with_presence"
  );

  if (error) {
    console.error("Friends error:", error);
    showMessage(container, "Could not load your friends.");

    if (onlineContainer) {
      showMessage(onlineContainer, "Could not load online friends.");
    }
    return;
  }

  const friends = (data || []).map(normalizeFriend);

  showMessage(count, String(friends.length));
  container.replaceChildren();

  if (onlineContainer) {
    onlineContainer.replaceChildren();
  }

  const onlineFriends = friends.filter(friend => {
    const lastSeen = friend.last_seen
      ? new Date(friend.last_seen).getTime()
      : 0;

    return Boolean(
      friend.is_online &&
      lastSeen &&
      Date.now() - lastSeen < 90000
    );
  });

  if (onlineContainer) {
    if (onlineFriends.length === 0) {
      showMessage(
        onlineContainer,
        "Your online friends will appear here."
      );
    } else {
      onlineFriends.forEach(friend => {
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

        const status = document.createElement("small");
        status.className = "friend-presence online";
        status.textContent = "🟢 Online";

        info.append(name, username, status);
        card.append(avatar, info);

        card.addEventListener("click", () => {
          openPrivateChat(friend);
        });

        onlineContainer.appendChild(card);
      });
    }
  }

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
    presence.className = "friend-presence";
    presence.textContent = getFriendPresence(friend);

    const actions = document.createElement("div");
    actions.className = "friend-actions";

    const chatButton = document.createElement("button");
    chatButton.className = "primary-button";
    chatButton.textContent = "Message";

    chatButton.addEventListener("click", event => {
      event.stopPropagation();
      openPrivateChat(friend);
    });

    const removeButton = document.createElement("button");
    removeButton.className = "secondary-button";
    removeButton.textContent = "Remove Friend";

    removeButton.addEventListener("click", async event => {
      event.stopPropagation();

      const confirmed = confirm(
        "Remove " + getDisplayName(friend) +
        " from your friends?"
      );

      if (!confirmed) return;

      removeButton.disabled = true;
      removeButton.textContent = "Removing...";

      const { data: removed, error: removeError } =
        await supabaseClient.rpc(
          "remove_chatvault_friend",
          { target_friend_id: friend.friend_id }
        );

      if (removeError || !removed) {
        console.error("Remove friend error:", removeError);
        alert(removeError?.message || "Could not remove this friend.");

        removeButton.disabled = false;
        removeButton.textContent = "Remove Friend";
        return;
      }

      if (
        currentChatFriend &&
        currentChatFriend.friend_id === friend.friend_id
      ) {
        if (chatSubscription) {
          await supabaseClient.removeChannel(chatSubscription);
          chatSubscription = null;
        }

        currentChatFriend = null;

        const privateChat = getElement("privateChat");
        const chatEmpty = getElement("chatEmpty");

        if (privateChat) privateChat.hidden = true;
        if (chatEmpty) chatEmpty.hidden = false;
      }

      await loadFriendsList();
      await loadSuggestedFriends();
    });

    actions.append(chatButton, removeButton);
    info.append(name, username, presence);
    card.append(avatar, info, actions);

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

/* =====================================
   OPEN STORY CREATOR
===================================== */

const openStoryCreator = getElement("openStoryCreator");

if (openStoryCreator) {
  openStoryCreator.addEventListener("click", () => {
    window.location.href = "story-creator.html";
  });
}


/* =========================================
   CHATVAULT — LOAD STORIES FEED
========================================= */

async function loadChatVaultStories() {
  const myStories = document.getElementById("myStoryCard");
  const friendsStories = document.getElementById("friendsStories");
  const publicStories = document.getElementById("publicStories");

  if (!myStories && !friendsStories && !publicStories) return;

  const containers = [myStories, friendsStories, publicStories]
    .filter(Boolean);

  containers.forEach(container => {
    container.innerHTML = "<p>Loading stories...</p>";
  });

  try {
    const { data, error } = await supabaseClient.rpc(
      "get_chatvault_stories"
    );

    if (error) throw error;

    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const currentUserId = userData.user?.id;

    if (!currentUserId) {
      throw new Error("Please sign in to view stories.");
    }

    myStories.innerHTML = "";
    friendsStories.innerHTML = "";
    publicStories.innerHTML = "";

    const stories = data || [];

    if (!stories.length) {
      myStories.innerHTML =
        '<p class="stories-empty">You have not posted a story yet.</p>';

      friendsStories.innerHTML =
        '<p class="stories-empty">Your friends have not posted stories yet.</p>';

      publicStories.innerHTML =
        '<p class="stories-empty">No public stories available yet.</p>';

      return;
    }

    for (const story of stories) {
      const { data: signedData, error: signedError } =
        await supabaseClient.storage
          .from("chatvault-stories")
          .createSignedUrl(story.media_url, 3600);

      if (signedError) {
        console.error("Story media error:", signedError);
        continue;
      }

      const card = document.createElement("div");
      card.className = "story-feed-card";

      const avatar = document.createElement("div");
      avatar.className = "story-feed-avatar";

      const media = document.createElement(
        story.media_type === "video" ? "video" : "img"
      );

      media.src = signedData.signedUrl;

      if (story.media_type === "video") {
        media.muted = true;
        media.playsInline = true;
      }

      avatar.appendChild(media);

      const name = document.createElement("strong");
      name.textContent =
        story.user_id === currentUserId
          ? "Your story"
          : story.display_name || story.username || "ChatVault user";

      card.append(avatar, name);

      if (story.user_id === currentUserId) {
        myStories.appendChild(card);
      } else if (story.privacy === "everyone") {
        publicStories.appendChild(card);
      } else {
        friendsStories.appendChild(card);
      }
    }

    if (!myStories.children.length) {
      myStories.innerHTML =
        '<p class="stories-empty">You have not posted a story yet.</p>';
    }

    if (!friendsStories.children.length) {
      friendsStories.innerHTML =
        '<p class="stories-empty">Your friends have not posted stories yet.</p>';
    }

    if (!publicStories.children.length) {
      publicStories.innerHTML =
        '<p class="stories-empty">No public stories available yet.</p>';
    }

  } catch (error) {
    console.error("Stories loading error:", error);

    containers.forEach(container => {
      container.innerHTML =
        '<p class="stories-empty">Could not load stories. Please refresh.</p>';
    });
  }
}

/* Refresh the feed when the Stories section is opened */
document.addEventListener("DOMContentLoaded", () => {
  loadChatVaultStories();
});

/* =========================================
   CHATVAULT — STORIES FEED AND VIEWER
========================================= */

let chatVaultStories = [];
let currentStoryIndex = 0;
let storyTimer = null;
let storyStartedAt = 0;
let storyElapsed = 0;
let storyDuration = 5000;

const STORY_BUCKET = "chatvault-stories";

async function loadChatVaultStories() {
  const myStories = document.getElementById("myStoryCard");
  const friendsStories = document.getElementById("friendsStories");
  const publicStories = document.getElementById("publicStories");

  if (!myStories || !friendsStories || !publicStories) return;

  myStories.innerHTML = '<p class="stories-empty">Loading...</p>';
  friendsStories.innerHTML = '<p class="stories-empty">Loading...</p>';
  publicStories.innerHTML = '<p class="stories-empty">Loading...</p>';

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const currentUserId = userData.user?.id;

    if (!currentUserId) {
      throw new Error("Please sign in to view stories.");
    }

    const { data, error } = await supabaseClient.rpc(
      "get_chatvault_stories"
    );

    if (error) throw error;

    chatVaultStories = [];

    for (const story of data || []) {
      const { data: mediaData, error: mediaError } =
        await supabaseClient.storage
          .from(STORY_BUCKET)
          .createSignedUrl(story.media_url, 3600);

      if (mediaError) {
        console.error("Story media error:", mediaError);
        continue;
      }

      let musicSignedUrl = null;

      if (story.music_url) {
        const { data: musicData, error: musicError } =
          await supabaseClient.storage
            .from(STORY_BUCKET)
            .createSignedUrl(story.music_url, 3600);

        if (!musicError) {
          musicSignedUrl = musicData.signedUrl;
        }
      }

      chatVaultStories.push({
        ...story,
        signedMediaUrl: mediaData.signedUrl,
        signedMusicUrl: musicSignedUrl
      });
    }

    myStories.innerHTML = "";
    friendsStories.innerHTML = "";
    publicStories.innerHTML = "";

    chatVaultStories.forEach((story, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "story-feed-card";

      const avatar = document.createElement("div");
      avatar.className = "story-feed-avatar";

      const media = document.createElement(
        story.media_type === "video" ? "video" : "img"
      );

      media.src = story.signedMediaUrl;

      if (story.media_type === "video") {
        media.muted = true;
        media.playsInline = true;
        media.preload = "metadata";
      } else {
        media.alt = "Story preview";
      }

      avatar.appendChild(media);

      const name = document.createElement("strong");

      name.textContent =
        story.user_id === currentUserId
          ? "Your story"
          : story.display_name || story.username || "ChatVault user";

      card.append(avatar, name);

      card.addEventListener("click", () => {
        openChatVaultStory(index);
      });

      if (story.user_id === currentUserId) {
        myStories.appendChild(card);
      } else if (story.privacy === "everyone") {
        publicStories.appendChild(card);
      } else {
        friendsStories.appendChild(card);
      }
    });

    if (!myStories.children.length) {
      myStories.innerHTML =
        '<p class="stories-empty">You have not posted a story yet.</p>';
    }

    if (!friendsStories.children.length) {
      friendsStories.innerHTML =
        '<p class="stories-empty">Your friends have not posted stories yet.</p>';
    }

    if (!publicStories.children.length) {
      publicStories.innerHTML =
        '<p class="stories-empty">No public stories available yet.</p>';
    }

  } catch (error) {
    console.error("Stories loading error:", error);

    myStories.innerHTML =
      '<p class="stories-empty">Could not load stories.</p>';

    friendsStories.innerHTML =
      '<p class="stories-empty">Could not load stories.</p>';

    publicStories.innerHTML =
      '<p class="stories-empty">Could not load stories.</p>';
  }
}

/* OPEN A STORY */

function openChatVaultStory(index) {
  if (index < 0 || index >= chatVaultStories.length) return;

  currentStoryIndex = index;

  const viewer = document.getElementById("storyViewer");

  if (!viewer) return;
 
  viewer.hidden = false;
  document.body.style.overflow = "hidden";

  showChatVaultStory();
}

/* DISPLAY THE CURRENT STORY */

function showChatVaultStory() {
  clearInterval(storyTimer);
const story = chatVaultStories[currentStoryIndex];

if (!story) {
  closeChatVaultStory();
  return;
}

updateStoryViewTracking(story);

  const mediaContainer =
    document.getElementById("storyViewerMedia");

  const name =
    document.getElementById("storyViewerName");

  const time =
    document.getElementById("storyViewerTime");

  const caption =
    document.getElementById("storyViewerCaption");

  const sticker =
    document.getElementById("storyViewerSticker");

  const music =
    document.getElementById("storyViewerMusic");

  const progress =
    document.getElementById("storyProgressBars");

  mediaContainer.innerHTML = "";

  name.textContent =
    story.display_name || story.username || "ChatVault user";

  time.textContent =
    new Date(story.created_at).toLocaleString();

  caption.textContent = story.caption || "";
  sticker.textContent = story.sticker || "";

  progress.innerHTML = "";

  chatVaultStories.forEach((item, index) => {
    const segment = document.createElement("div");
    segment.className = "story-progress-segment";

    const fill = document.createElement("div");
    fill.className = "story-progress-fill";

    if (index < currentStoryIndex) {
      fill.style.width = "100%";
    }

    segment.appendChild(fill);
    progress.appendChild(segment);
  });

  const currentFill =
    progress.children[currentStoryIndex]?.firstElementChild;

  const media = document.createElement(
    story.media_type === "video" ? "video" : "img"
  );

  media.src = story.signedMediaUrl;

  if (story.media_type === "video") {
    media.controls = true;
    media.autoplay = true;
    media.playsInline = true;

    media.addEventListener("ended", nextChatVaultStory);

    media.addEventListener("timeupdate", () => {
      if (media.duration && currentFill) {
        const percentage =
          (media.currentTime / media.duration) * 100;

        currentFill.style.width =
          `${Math.min(percentage, 100)}%`;
      }
    });

    media.addEventListener("loadedmetadata", () => {
      media.play().catch(() => {
        console.log("Video playback requires user interaction.");
      });
    });

  } else {
    media.alt = "ChatVault story";
  }

  mediaContainer.appendChild(media);

  if (story.music_url && story.signedMusicUrl) {
    music.src = story.signedMusicUrl;
    music.hidden = false;
    music.currentTime = 0;
  } else {
    music.pause();
    music.removeAttribute("src");
    music.hidden = true;
  }

  if (story.media_type === "image") {
    storyDuration = 5000;
    storyStartedAt = Date.now();
    storyElapsed = 0;

    storyTimer = setInterval(() => {
      storyElapsed = Date.now() - storyStartedAt;

      const percentage =
        Math.min((storyElapsed / storyDuration) * 100, 100);

      if (currentFill) {
        currentFill.style.width = `${percentage}%`;
      }

      if (storyElapsed >= storyDuration) {
        nextChatVaultStory();
      }
    }, 50);
  }

  loadStoryReactionSummary(story.story_id);
  loadStoryReplies(story.story_id);
}
/* NEXT STORY */

function nextChatVaultStory() {
  clearInterval(storyTimer);

  if (currentStoryIndex < chatVaultStories.length - 1) {
    currentStoryIndex++;
    showChatVaultStory();
  } else {
    closeChatVaultStory();
  }
}

/* PREVIOUS STORY */

function previousChatVaultStory() {
  clearInterval(storyTimer);

  if (currentStoryIndex > 0) {
    currentStoryIndex--;
    showChatVaultStory();
  } else {
    showChatVaultStory();
  }
}

/* CLOSE VIEWER */

function closeChatVaultStory() {
  clearInterval(storyTimer);

  const viewer = document.getElementById("storyViewer");
  const mediaContainer =
    document.getElementById("storyViewerMedia");
  const music =
    document.getElementById("storyViewerMusic");

  if (mediaContainer) {
    mediaContainer.querySelectorAll("video").forEach(video => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    });

    mediaContainer.innerHTML = "";
  }

  if (music) {
    music.pause();
    music.removeAttribute("src");
    music.load();
    music.hidden = true;
  }

  if (viewer) viewer.hidden = true;

  document.body.style.overflow = "";
}

/* VIEWER BUTTONS */

document.getElementById("closeStoryViewer")
  ?.addEventListener("click", closeChatVaultStory);

document.getElementById("nextStory")
  ?.addEventListener("click", nextChatVaultStory);

document.getElementById("previousStory")
  ?.addEventListener("click", previousChatVaultStory);

/* KEYBOARD NAVIGATION */

document.addEventListener("keydown", event => {
  const viewer = document.getElementById("storyViewer");

  if (!viewer || viewer.hidden) return;

  if (event.key === "Escape") {
    closeChatVaultStory();
  }

  if (event.key === "ArrowRight") {
    nextChatVaultStory();
  }

  if (event.key === "ArrowLeft") {
    previousChatVaultStory();
  }
});

/* LOAD STORIES WHEN THE PAGE IS READY */

document.addEventListener("DOMContentLoaded", () => {
  loadChatVaultStories();
});

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REACTIONS
========================================= */

async function loadStoryReactionSummary(storyId) {
  const summary = document.getElementById("storyReactionSummary");
  if (!summary) return;

  summary.textContent = "Loading reactions...";

  const { data, error } = await supabaseClient
    .from("story_reactions")
    .select("reaction")
    .eq("story_id", storyId);

  if (error) {
    console.error("Reaction summary error:", error);
    summary.textContent = "";
    return;
  }

  const counts = {};

  (data || []).forEach(item => {
    counts[item.reaction] = (counts[item.reaction] || 0) + 1;
  });

  summary.textContent = Object.entries(counts)
    .map(([emoji, count]) => `${emoji} ${count}`)
    .join("   ") || "No reactions yet.";
}

async function reactToChatVaultStory(reaction) {
  const story = chatVaultStories[currentStoryIndex];
  const status = document.getElementById("storyReactionStatus");

  if (!story || !status) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      status.textContent = "Please sign in first.";
      return;
    }

    if (story.user_id === userId) {
      status.textContent = "You cannot react to your own story.";
      return;
    }

    status.textContent = "Sending reaction...";

    const { error } = await supabaseClient
      .from("story_reactions")
      .upsert(
        {
          story_id: story.story_id,
          user_id: userId,
          reaction
        },
        {
          onConflict: "story_id,user_id"
        }
      );

    if (error) throw error;

    status.textContent = "Reaction sent! 💜";

    await loadStoryReactionSummary(story.story_id);

  } catch (error) {
    console.error("Story reaction error:", error);
    status.textContent = error.message || "Could not send reaction.";
  }
}

document.querySelectorAll("[data-story-reaction]")
  .forEach(button => {
    button.addEventListener("click", () => {
      reactToChatVaultStory(button.dataset.storyReaction);
    });
  });

/* =========================================
   CHATVAULT STORY REPLIES
========================================= */

async function loadStoryReplies(storyId) {
  const container = document.getElementById("storyRepliesList");

  if (!container) return;

  container.textContent = "Loading replies...";

  try {
    const { data, error } = await supabaseClient
      .from("story_replies")
      .select("id, user_id, message, created_at")
      .eq("story_id", storyId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    container.innerHTML = "";

    if (!data || data.length === 0) {
      container.textContent = "No replies yet.";
      return;
    }

    const { data: userData } =
      await supabaseClient.auth.getUser();

    const currentUserId = userData.user?.id;

    data.forEach(reply => {
      const item = document.createElement("div");
      item.className = "story-reply-item";

      const author = document.createElement("strong");
      author.textContent =
        reply.user_id === currentUserId
          ? "You"
          : "Story viewer";

      const message = document.createElement("span");
      message.textContent = reply.message;

      item.append(author, message);
      container.appendChild(item);
    });

  } catch (error) {
    console.error("Story replies error:", error);
    container.textContent = "Could not load replies.";
  }
}

async function sendStoryReply(event) {
  event.preventDefault();

  const story = chatVaultStories[currentStoryIndex];
  const input = document.getElementById("storyReplyInput");
  const status = document.getElementById("storyReplyStatus");

  if (!story || !input || !status) return;

  const message = input.value.trim();

  if (!message) return;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const userId = userData.user?.id;

    if (!userId) {
      throw new Error("Please sign in first.");
    }

    if (story.user_id === userId) {
      throw new Error("You cannot reply to your own story.");
    }

    status.textContent = "Sending...";

    const { error } = await supabaseClient
      .from("story_replies")
      .insert({
        story_id: story.story_id,
        user_id: userId,
        message
      });

    if (error) throw error;

    input.value = "";
    status.textContent = "Reply sent! 💜";

    await loadStoryReplies(story.story_id);

  } catch (error) {
    console.error("Story reply error:", error);
    status.textContent =
      error.message || "Could not send reply.";
  }
}

document.getElementById("storyReplyForm")
  ?.addEventListener("submit", sendStoryReply);

/* =========================================
   CHATVAULT — STORY VIEW TRACKING
========================================= */

async function updateStoryViewTracking(story) {
  const button = document.getElementById("toggleStoryViewers");
  const panel = document.getElementById("storyViewersPanel");

  if (!story || !button || !panel) return;

  panel.hidden = true;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const currentUserId = userData.user?.id;

    // Only the owner can open the viewers list.
    if (story.user_id !== currentUserId) {
      button.hidden = true;
      return;
    }

    button.hidden = false;

    const { error } = await supabaseClient.rpc(
      "record_chatvault_story_view",
      { target_story_id: story.story_id }
    );

    if (error) throw error;

  } catch (error) {
    console.error("Story view tracking error:", error);
  }
}

async function loadChatVaultStoryViewers() {
  const story = chatVaultStories[currentStoryIndex];

  const list = document.getElementById("storyViewersList");
  const count = document.getElementById("storyViewerCount");

  if (!story || !list || !count) return;

  list.textContent = "Loading viewers...";

  try {
    const { data, error } = await supabaseClient.rpc(
      "get_chatvault_story_viewers",
      { target_story_id: story.story_id }
    );

    if (error) throw error;

    const viewers = data || [];

    count.textContent = viewers.length;
    list.innerHTML = "";

    if (!viewers.length) {
      list.textContent = "No viewers yet.";
      return;
    }

    viewers.forEach(viewer => {
      const item = document.createElement("div");
      item.className = "story-viewer-person";

      const name = document.createElement("strong");
      name.textContent =
        viewer.display_name || viewer.username || "ChatVault user";

      const viewedAt = document.createElement("small");
      viewedAt.textContent =
        "Viewed " + new Date(viewer.viewed_at).toLocaleString();

      item.append(name, viewedAt);
      list.appendChild(item);
    });

  } catch (error) {
    console.error("Loading story viewers failed:", error);
    list.textContent = "Could not load viewers.";
  }
}

/* VIEWER BUTTON */

document.getElementById("toggleStoryViewers")
  ?.addEventListener("click", async () => {
    const panel = document.getElementById("storyViewersPanel");

    if (!panel) return;

    panel.hidden = !panel.hidden;

    if (!panel.hidden) {
      await loadChatVaultStoryViewers();
    }
  });
/* =========================================
   CHATVAULT — LOAD MESSAGE CONVERSATIONS
========================================= */


async function loadConversations() {
  const container = getElement("conversationList");

  if (!container || !currentUser) return;

  container.replaceChildren();

  const { data, error } = await supabaseClient.rpc(
    "get_my_friends_with_presence"
  );

  if (error) {
    console.error("Conversation list error:", error);
    showMessage(container, "Could not load conversations.");
    return;
  }

  const friends = (data || []).map(normalizeFriend);

  if (friends.length === 0) {
    showMessage(
      container,
      "Add friends to start your conversations."
    );
    return;
  }

  // Load recent messages in one request
  const myId = currentUser.id;

  const { data: messages, error: messageError } =
    await supabaseClient
      .from("messages")
      .select("sender_id, receiver_id, content, created_at")
      .or(`sender_id.eq.${myId},receiver_id.eq.${myId}`)
      .order("created_at", { ascending: false })
      .limit(500);

  if (messageError) {
    console.error("Recent messages error:", messageError);
  }

  // Find the latest message for each friend
  const latestMessages = new Map();

  (messages || []).forEach(message => {
    const friendId =
      message.sender_id === myId
        ? message.receiver_id
        : message.sender_id;

    if (!latestMessages.has(friendId)) {
      latestMessages.set(friendId, message);
    }
  });

  friends.forEach(friend => {
    const card = document.createElement("div");
    card.className = "conversation-card";

    const avatar = document.createElement("div");
    avatar.className = "conversation-avatar";
    avatar.textContent = getInitial(friend);

    const info = document.createElement("div");
    info.className = "conversation-info";

    const name = document.createElement("strong");
    name.textContent = getDisplayName(friend);

    const preview = document.createElement("small");
    preview.className = "conversation-preview";

    const latest = latestMessages.get(friend.friend_id);

    preview.textContent = latest
      ? (latest.sender_id === myId ? "You: " : "") +
        latest.content
      : getFriendPresence(friend);

    const details = document.createElement("small");
    details.className = "conversation-time";

    details.textContent = latest?.created_at
      ? new Date(latest.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        })
      : "";

    const status = document.createElement("span");
    status.className = "conversation-status";
    status.textContent = friend.is_online ? "🟢" : "⚪";

    info.append(name, preview, details);
    card.append(avatar, info, status);

    card.addEventListener("click", () => {
      openPrivateChat(friend);
    });

    container.appendChild(card);
  });
}

/* =========================================
   SEARCH CONVERSATIONS
========================================= */

const conversationSearch = getElement("conversationSearch");

if (conversationSearch) {
  conversationSearch.addEventListener("input", () => {
    const searchTerm = conversationSearch.value
      .trim()
      .toLowerCase();

    document.querySelectorAll(".conversation-card").forEach(card => {
      const text = card.textContent.toLowerCase();

      card.style.display = text.includes(searchTerm)
        ? "flex"
        : "none";
    });
  });
}
/* =====================================
   CHATVAULT LIGHT / DARK MODE
===================================== */

const chatVaultThemeButton =
  document.getElementById("appThemeToggle");

function applyChatVaultTheme(theme) {
  const isDark = theme === "dark";

  document.body.classList.toggle("dark", isDark);

  if (chatVaultThemeButton) {
    chatVaultThemeButton.textContent = isDark ? "☀️" : "🌙";
  }

  localStorage.setItem("chatvault-theme", theme);
}

const savedChatVaultTheme =
  localStorage.getItem("chatvault-theme") || "dark";

applyChatVaultTheme(savedChatVaultTheme);

chatVaultThemeButton?.addEventListener("click", () => {
  const isDark =
    document.body.classList.contains("dark");

  applyChatVaultTheme(isDark ? "light" : "dark");
});
/* =====================================
   CHATVAULT SIDEBAR NAVIGATION
===================================== */

document.addEventListener("click", function (event) {
  const navButton = event.target.closest(
    ".sidebar-nav .nav-item[data-tab]"
  );

  if (!navButton) return;

  event.preventDefault();

  const tabName = navButton.dataset.tab;

  if (typeof openSection === "function") {
    openSection(tabName);
  }
});

/* =====================================
   CHATVAULT DISCOVER FEED TABS
===================================== */

document.querySelectorAll(".discover-tab").forEach(button => {
  button.addEventListener("click", () => {

    const selectedFeed = button.dataset.feed;

    document.querySelectorAll(".discover-tab").forEach(tab => {
      tab.classList.remove("active");
    });

    button.classList.add("active");

    const yourTypeFeed = document.getElementById("yourTypeFeed");
    const followingFeed = document.getElementById("followingFeed");

    if (selectedFeed === "your-type") {
      yourTypeFeed.hidden = false;
      followingFeed.hidden = true;
    } else {
      yourTypeFeed.hidden = true;
      followingFeed.hidden = false;
    }

  });
});

/* =====================================
   CHATVAULT DISCOVER UPLOAD
===================================== */

const discoverUploadPanel =
  document.getElementById("discoverUploadPanel");

const openDiscoverUpload =
  document.getElementById("openDiscoverUpload");

const closeDiscoverUpload =
  document.getElementById("closeDiscoverUpload");

const discoverUploadForm =
  document.getElementById("discoverUploadForm");

const discoverMediaInput =
  document.getElementById("discoverMediaInput");

const discoverMediaPreview =
  document.getElementById("discoverMediaPreview");

const discoverCaption =
  document.getElementById("discoverCaption");

const discoverUploadStatus =
  document.getElementById("discoverUploadStatus");

openDiscoverUpload?.addEventListener("click", () => {
  discoverUploadPanel.hidden = false;
});

closeDiscoverUpload?.addEventListener("click", () => {
  discoverUploadPanel.hidden = true;
});

discoverMediaInput?.addEventListener("change", () => {
  const file = discoverMediaInput.files[0];

  discoverMediaPreview.innerHTML = "";

  if (!file) return;

  const url = URL.createObjectURL(file);

  if (file.type.startsWith("image/")) {
    const img = document.createElement("img");
    img.src = url;
    img.style.maxWidth = "100%";
    img.style.maxHeight = "300px";
    discoverMediaPreview.appendChild(img);

  } else if (file.type.startsWith("video/")) {
    const video = document.createElement("video");
    video.src = url;
    video.controls = true;
    video.style.maxWidth = "100%";
    video.style.maxHeight = "300px";
    discoverMediaPreview.appendChild(video);

  } else {
    discoverUploadStatus.textContent =
      "Please select an image or video.";
  }
});

discoverUploadForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const file = discoverMediaInput.files[0];

  if (!file) {
    discoverUploadStatus.textContent =
      "Choose a photo or video first.";
    return;
  }

  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    discoverUploadStatus.textContent =
      "Please log in before publishing.";
    return;
  }

  const mediaType = file.type.startsWith("image/")
    ? "photo"
    : file.type.startsWith("video/")
      ? "video"
      : null;

  if (!mediaType) {
    discoverUploadStatus.textContent =
      "Only photos and videos are supported.";
    return;
  }

  if (file.size > 100 * 1024 * 1024) {
    discoverUploadStatus.textContent =
      "The file is too large. Maximum size is 100 MB.";
    return;
  }

  const extension = file.name.split(".").pop().toLowerCase();

  const filePath =
    `${user.id}/${crypto.randomUUID()}.${extension}`;

  const publishButton =
    document.getElementById("publishDiscoverPost");

  publishButton.disabled = true;
  discoverUploadStatus.textContent = "Uploading...";

  try {
    const { data: uploadedFile, error: uploadError } =
      await supabaseClient.storage
        .from("discover-media")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false
        });

    if (uploadError) throw uploadError;

    const { data: publicUrlData } =
      supabaseClient.storage
        .from("discover-media")
        .getPublicUrl(uploadedFile.path);

    const { error: postError } =
      await supabaseClient
        .from("posts")
        .insert({
          user_id: user.id,
          media_url: publicUrlData.publicUrl,
          media_type: mediaType,
          caption: discoverCaption.value.trim(),
          visibility: "public"
        });

    if (postError) {
      await supabaseClient.storage
        .from("discover-media")
        .remove([filePath]);

      throw postError;
    }

    discoverUploadStatus.textContent =
      "Your post was published successfully! 💜";

    discoverUploadForm.reset();
    discoverMediaPreview.innerHTML = "";

    if (typeof loadDiscoverPosts === "function") {
      await loadDiscoverPosts();
    }

  } catch (error) {
    console.error("Discover upload error:", error);

    discoverUploadStatus.textContent =
      error.message || "Could not publish your post.";
  } finally {
    publishButton.disabled = false;
  }
});

/* =====================================
   CHATVAULT DISCOVER POST LOADER
===================================== */

async function loadDiscoverPosts() {
  const yourTypeFeed = document.getElementById("yourTypeFeed");
  const followingFeed = document.getElementById("followingFeed");

  if (!yourTypeFeed || !followingFeed) return;

  yourTypeFeed.innerHTML =
    '<p class="empty-hint">Loading posts...</p>';

  const { data, error } = await supabaseClient
    .from("posts")
    .select(`
      id,
      user_id,
      media_url,
      media_type,
      caption,
      created_at,
      profiles!posts_profile_fk (
        username,
        display_name
      )
    `)
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("Discover loading error:", error);
    yourTypeFeed.innerHTML =
      '<p class="empty-hint">Could not load Discover posts.</p>';
    return;
  }

  if (!data || data.length === 0) {
    yourTypeFeed.innerHTML =
      '<p class="empty-hint">No posts yet. Be the first to share something! 💜</p>';
    return;
  }

  yourTypeFeed.innerHTML = "";

const { data: likesData, error: likesError } =
  await supabaseClient
    .from("post_likes")
    .select("post_id, user_id");

if (likesError) {
  console.error("Discover likes error:", likesError);
}

const { data: { user } } =
  await supabaseClient.auth.getUser();

const postLikes = likesData || [];

  data.forEach(post => {
    const profile = post.profiles || {};
    const creatorName =
      profile.display_name || profile.username || "ChatVault User";

    const card = document.createElement("article");
    card.className = "discover-post";

    const media = document.createElement("div");
    media.className = "discover-post-media";

    if (post.media_type === "video") {
      const video = document.createElement("video");
      video.src = post.media_url;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      media.appendChild(video);
    } else {
      const img = document.createElement("img");
      img.src = post.media_url;
      img.alt = "Discover photo";
      img.loading = "lazy";
      media.appendChild(img);
    }

    const info = document.createElement("div");
    info.className = "discover-post-info";

    const creator = document.createElement("div");
    creator.className = "discover-creator";

    const creatorDetails = document.createElement("div");
    creatorDetails.className = "discover-creator-details";

    const name = document.createElement("strong");
    name.textContent = creatorName;

    const username = document.createElement("small");
    username.textContent = profile.username
      ? "@" + profile.username
      : "";

    creatorDetails.append(name, username);
    creator.appendChild(creatorDetails);

    const caption = document.createElement("p");
    caption.className = "discover-caption";
    caption.textContent = post.caption || "";


const actions = document.createElement("div");
actions.className = "discover-actions";

const likeButton = document.createElement("button");
likeButton.type = "button";
likeButton.dataset.postLike = post.id;

const likeCount = postLikes.filter(
  like => like.post_id === post.id
).length;

const alreadyLiked = postLikes.some(
  like =>
    like.post_id === post.id &&
    like.user_id === user?.id
);

likeButton.className = alreadyLiked ? "liked" : "";
likeButton.innerHTML = `
  ${alreadyLiked ? "❤️" : "🤍"}
  <span>${likeCount}</span>
`;

actions.appendChild(likeButton);

info.append(creator, caption, actions);
card.append(media, info);

    yourTypeFeed.appendChild(card);
  });
}

/* Load Discover when its page is opened */
document.addEventListener("click", event => {
  const button = event.target.closest(
    '.nav-item[data-tab="discover"]'
  );

  if (!button) return;

  loadDiscoverPosts();
});

/* =====================================
   CHATVAULT DISCOVER LIKE ACTIONS
===================================== */

document.addEventListener("click", async event => {
  const button = event.target.closest(
    "button[data-post-like]"
  );

  if (!button) return;

  const postId = button.dataset.postLike;

  button.disabled = true;

  try {
    const { data: { user }, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || !user) {
      alert("Please log in to like posts.");
      return;
    }

    const { data: existingLike, error: checkError } =
      await supabaseClient
        .from("post_likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (checkError) throw checkError;

    if (existingLike) {
      const { error } = await supabaseClient
        .from("post_likes")
        .delete()
        .eq("id", existingLike.id);

      if (error) throw error;

    } else {
      const { error } = await supabaseClient
        .from("post_likes")
        .insert({
          post_id: postId,
          user_id: user.id
        });

      if (error) throw error;
    }

    await loadDiscoverPosts();

  } catch (error) {
    console.error("Like action error:", error);
    alert("Could not update your like. Please try again.");
  } finally {
    button.disabled = false;
  }
});
