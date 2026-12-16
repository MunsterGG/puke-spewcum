import { Game } from "./game.js";
import { Audio } from "./audio.js";
import { Input } from "./input.js";

const canvas = document.getElementById("game");
const audio = new Audio();
const input = new Input();
const game = new Game(canvas, audio, input);

const overlay = document.getElementById("overlay");
const panel = document.getElementById("panel");
const hud = document.getElementById("hud");
const controls = document.getElementById("controls");
const muteBtn = document.getElementById("muteBtn");
const pauseBtn = document.getElementById("pauseBtn");

function showPanel(html, handlers = {}) {
  panel.innerHTML = html;
  overlay.classList.remove("hidden");
  for (const [id, fn] of Object.entries(handlers)) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("click", (ev) => {
        ev.preventDefault();
        fn();
      });
    }
  }
}

function hidePanel() {
  overlay.classList.add("hidden");
}

function showTitle() {
  showPanel(
    `
    <h1>PUKE<span>SPEWCUM</span></h1>
    <p class="tag">A very large man. A very upset stomach. A street full of fitness models.</p>
    <ul class="moveList">
      <li><b>MOVE</b> with the left arrows. <b>JUMP</b> with the blue button.</li>
      <li><b>TAP VOMIT</b> to spew green and yellow puke at joggers and bodybuilders.</li>
      <li><b>BELLY</b> on the ground = belly flop, then a bounce twice as high. Use it for the top shelves.</li>
      <li>Watch out for <em>pits</em>, <em>spikes</em> and <em>sludge</em>. A pit costs health and puts you back on safe ground.</li>
      <li><b>HOLD VOMIT</b> for a long stream. It drains your stomach fast.</li>
      <li>In the air, <b>VOMIT</b> = <em>belly bounce</em> up to high platforms and better food.</li>
      <li>Stomach under <em>5%</em>? Ground <b>VOMIT</b> becomes a belly bounce that knocks enemies back.</li>
    </ul>
    <button class="bigBtn" id="startBtn">PLAY</button>
  `,
    { startBtn: startGame }
  );
}

function showPause() {
  showPanel(
    `<h2>PAUSED</h2>
     <p>Take a breath. The fitness models can wait.</p>
     <button class="bigBtn" id="resumeBtn">RESUME</button>
     <p><button class="bigBtn ghostBtn" id="restartBtn">RESTART LEVEL</button></p>`,
    {
      resumeBtn: resumeGame,
      restartBtn: startGame,
    }
  );
}

function endGame(won) {
  const score = Math.round(game.score);
  const kills = game.kills;
  showPanel(
    `
    <h2>${won ? "LEVEL CLEAR!" : "BELLY DOWN"}</h2>
    <p>${won ? "You reached the finish line. The gym is safe, for now." : "The fitness models won this round. Eat more, spew better."}</p>
    <div class="statLine">
      <div>SCORE<br><b>${score}</b></div>
      <div>TAKEDOWNS<br><b>${kills}</b></div>
      <div>BELLY<br><b>${Math.round((game.player.fill / game.player.maxFill) * 100)}%</b></div>
    </div>
    <button class="bigBtn" id="retryBtn">${won ? "PLAY AGAIN" : "RETRY"}</button>
  `,
    { retryBtn: startGame }
  );
}

function startGame() {
  hidePanel();
  audio.unlock();
  game.start();
  hud.classList.remove("hidden");
  controls.classList.remove("hidden");
  muteBtn.classList.toggle("muted", audio.muted);
}

function resumeGame() {
  hidePanel();
  game.togglePause();
  audio.startMusic();
}

function pauseGame() {
  if (game.state !== "playing") return;
  game.togglePause();
  audio.stopMusic();
  showPause();
}

game.onEnd = (won) => endGame(won);

pauseBtn.addEventListener("click", (ev) => {
  ev.preventDefault();
  pauseGame();
});

muteBtn.addEventListener("click", (ev) => {
  ev.preventDefault();
  const muted = audio.toggleMute();
  muteBtn.classList.toggle("muted", muted);
  audio.unlock();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") pauseGame();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" || e.key === "p" || e.key === "P") {
    if (game.state === "playing") pauseGame();
    else if (game.state === "paused") resumeGame();
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  game.update(dt);
  game.render();
  game.syncHUD();
  requestAnimationFrame(frame);
}

window.__pukeSpewcum = game;
window.__pukeBootOk = true;

showTitle();
requestAnimationFrame(frame);
