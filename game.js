const LANE_COUNT = 4;
const KEY_MAP = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
const STORAGE_KEY = 'juliets_tiles_records_v1';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const audio = new PianoAudio();

let SONGS = [];
let records = {};
try {
  records = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
} catch (e) {
  records = {};
}

const state = {
  mode: 'menu',
  selectedSongIndex: 0,
  endless: false,
  score: 0,
  combo: 0,
  maxCombo: 0,
  hits: 0,
  totalNotes: 1,
  speedMultiplier: 1,
  songTime: 0,
  loopOffset: 0,
  loopCount: 0,
  tiles: [],
  particles: [],
  rings: [],
  laneFlashes: [0, 0, 0, 0],
  laneBeams: [0, 0, 0, 0],
  floatingTexts: [],
  activePointers: new Map(),
  lastFrameTime: 0,
  failReason: '',
  bgStars: Array.from({ length: 30 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 1.5 + Math.random() * 3.4,
    speedY: 0.015 + Math.random() * 0.035,
    phase: Math.random() * Math.PI * 2,
    blinkSpeed: 1.2 + Math.random() * 2.4
  }))
};

const menuOverlay = document.getElementById('menuOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const songListEl = document.getElementById('songList');
const scoreEl = document.getElementById('scoreEl');
const comboEl = document.getElementById('comboEl');
const awardEl = document.getElementById('awardEl');
const progressBar = document.getElementById('progressBar');
const endlessToggle = document.getElementById('endlessToggle');

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function getAwards(score) {
  const stars = score >= 30 ? 3 : score >= 18 ? 2 : score >= 8 ? 1 : 0;
  const crowns = score >= 120 ? 3 : score >= 80 ? 2 : score >= 50 ? 1 : 0;
  return { stars, crowns };
}

function formatAwards(stars, crowns) {
  const s = '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
  const c = crowns > 0 ? ' ' + '👑'.repeat(crowns) : '';
  return `<span style="color:#ffd166">${s}</span>${c}`;
}

function renderSongList() {
  songListEl.innerHTML = '';
  SONGS.forEach((song, idx) => {
    const rec = records[song.id] || { bestScore: 0, stars: 0, crowns: 0 };
    const card = document.createElement('button');
    card.className = 'song-card' + (idx === state.selectedSongIndex ? ' active' : '');
    card.innerHTML = `
      <div>
        <div class="song-title">${song.title}</div>
        <div class="song-meta">${song.difficulty} · ${song.bpm} BPM · Récord: ${rec.bestScore}</div>
      </div>
      <div class="awards">${formatAwards(rec.stars, rec.crowns)}</div>
    `;
    card.onclick = () => {
      audio.unlock();
      state.selectedSongIndex = idx;
      renderSongList();
    };
    songListEl.appendChild(card);
  });
}

function enqueueSongLoop(song, offsetSec, speedPx) {
  const tileH = Math.max(96, canvas.getBoundingClientRect().height * 0.17);
  song.notes.forEach(([lane, time, duration, midi], i) => {
    const startY = -(time + offsetSec) * speedPx - tileH;
    const lengthPx = duration > 0 ? Math.max(tileH * 1.6, duration * speedPx) : tileH;
    state.tiles.push({
      id: `${state.loopCount}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      lane,
      midi,
      y: startY,
      height: lengthPx,
      isLong: duration > 0,
      hit: false,
      holding: false,
      completed: false,
      missed: false,
      holdTick: 0
    });
  });
}

function startGame() {
  if (!SONGS.length) return;
  audio.unlock();
  const song = SONGS[state.selectedSongIndex];
  const viewH = canvas.getBoundingClientRect().height;
  const speedPx = song.baseSpeed;

  state.mode = 'playing';
  state.endless = endlessToggle.checked;
  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.hits = 0;
  state.totalNotes = song.notes.length;
  state.speedMultiplier = 1;
  state.songTime = 0;
  state.loopCount = 0;
  state.tiles = [];
  state.particles = [];
  state.rings = [];
  state.floatingTexts = [];
  state.laneFlashes = [0, 0, 0, 0];
  state.laneBeams = [0, 0, 0, 0];
  state.activePointers.clear();
  state.failReason = '';
  state.lastFrameTime = performance.now();

  const maxTime = Math.max(...song.notes.map(n => n[1] + n[2]));
  state.loopOffset = maxTime + 1.1;

  const preRoll = (viewH * 0.28) / speedPx;
  enqueueSongLoop(song, -preRoll, speedPx);

  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  gameOverOverlay.classList.add('hidden');
  updateHUD();
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    pauseOverlay.classList.remove('hidden');
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    state.lastFrameTime = performance.now();
    pauseOverlay.classList.add('hidden');
  }
}

function returnToMenu() {
  state.mode = 'menu';
  pauseOverlay.classList.add('hidden');
  gameOverOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  renderSongList();
}

function triggerGameOver(reason) {
  if (state.mode === 'gameover') return;
  state.mode = 'gameover';
  state.failReason = reason;
  audio.playError();

  const song = SONGS[state.selectedSongIndex];
  const prev = records[song.id] || { bestScore: 0, stars: 0, crowns: 0 };
  const awards = getAwards(state.score);
  const updated = {
    bestScore: Math.max(prev.bestScore, state.score),
    stars: Math.max(prev.stars, awards.stars),
    crowns: Math.max(prev.crowns, awards.crowns)
  };
  records[song.id] = updated;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {}

  const accuracy = Math.min(100, Math.round((state.hits / Math.max(1, state.totalNotes)) * 100));
  document.getElementById('gameOverTitle').textContent = reason === 'completed' ? '¡Canción Completada!' : '¡Fin del Juego!';
  document.getElementById('finalScore').textContent = state.score;
  document.getElementById('finalCombo').textContent = state.maxCombo;
  document.getElementById('finalAccuracy').textContent = `${accuracy}%`;
  document.getElementById('finalAwards').innerHTML = formatAwards(updated.stars, updated.crowns);
  gameOverOverlay.classList.remove('hidden');
}

function updateHUD() {
  scoreEl.textContent = state.score;
  comboEl.textContent = `${state.combo}x`;
  const { stars, crowns } = getAwards(state.score);
  awardEl.innerHTML = formatAwards(stars, crowns);

  const song = SONGS[state.selectedSongIndex];
  if (!song) return;
  const maxTime = Math.max(...song.notes.map(n => n[1] + n[2]));
  const pct = state.endless
    ? ((state.songTime % state.loopOffset) / state.loopOffset) * 100
    : Math.min(100, (state.songTime / Math.max(1, maxTime)) * 100);
  progressBar.style.width = `${pct}%`;
}

function spawnEnergyRing(x, y, color) {
  state.rings.push({ x, y, radius: 10, maxRadius: 88, alpha: 0.95, color });
  state.rings.push({ x, y, radius: 4, maxRadius: 56, alpha: 0.85, color: '#ffffff' });
}

function spawnParticles(x, y, count = 16) {
  const palette = ['#ff2a85', '#ff70b8', '#c77dff', '#e0aaff', '#ffd166', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const speed = 110 + Math.random() * 260;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65,
      size: 4 + Math.random() * 6,
      alpha: 1,
      color: palette[Math.floor(Math.random() * palette.length)],
      shape: i % 3 === 0 ? 'star' : (i % 2 === 0 ? 'diamond' : 'circle'),
      rot: Math.random() * Math.PI,
      vRot: (Math.random() - 0.5) * 10
    });
  }
}

function addFloatingText(x, y, text, color) {
  state.floatingTexts.push({ x, y, text, color, alpha: 1, vy: -75 });
}

function handleLanePress(lane, pointerId = null) {
  if (state.mode !== 'playing') return;
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const laneW = rect.width / LANE_COUNT;
  const hitLineY = rect.height * 0.84;

  state.laneFlashes[lane] = 1;
  state.laneBeams[lane] = 1;

  const candidates = state.tiles
    .filter(t => t.lane === lane && !t.hit && !t.missed)
    .sort((a, b) => (b.y + b.height) - (a.y + a.height));

  const target = candidates.find(t => (t.y + t.height) >= rect.height * 0.12 && t.y <= hitLineY + 95);

  if (!target) {
    triggerGameOver('¡Tocaste un espacio vacío!');
    return;
  }

  target.hit = true;
  target.holding = target.isLong;
  state.hits += 1;
  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);

  const mult = 1 + Math.floor(state.combo / 10);
  state.score += mult;

  audio.playNote(target.midi, target.isLong ? 0.9 : 0.38, 0.92);

  const cx = lane * laneW + laneW / 2;
  const cy = Math.min(hitLineY, Math.max(60, target.y + target.height - 20));
  spawnEnergyRing(cx, cy, target.isLong ? '#ff2a85' : '#c77dff');
  spawnParticles(cx, cy, target.isLong ? 22 : 14);

  const label = state.combo >= 20 ? '¡Energía x' + mult + '!' : (state.combo >= 10 ? '¡Genial!' : '¡Perfecto!');
  addFloatingText(cx, cy - 24, label, state.combo >= 10 ? '#ff2a85' : '#7b2cbf');

  if (pointerId !== null) {
    state.activePointers.set(pointerId, { lane, tileId: target.id });
  }
  updateHUD();
}

function handleLaneRelease(pointerId) {
  const info = state.activePointers.get(pointerId);
  if (!info) return;
  state.activePointers.delete(pointerId);
  const tile = state.tiles.find(t => t.id === info.tileId);
  if (tile && tile.isLong && tile.holding && !tile.completed) {
    tile.holding = false;
    tile.completed = true;
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  if (state.mode !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const lane = Math.min(LANE_COUNT - 1, Math.max(0, Math.floor(x / (rect.width / LANE_COUNT))));
  handleLanePress(lane, e.pointerId);
});

window.addEventListener('pointerup', (e) => handleLaneRelease(e.pointerId));
window.addEventListener('pointercancel', (e) => handleLaneRelease(e.pointerId));

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') { togglePause(); return; }
  if (e.repeat) return;
  const lane = KEY_MAP[e.code];
  if (lane !== undefined) {
    e.preventDefault();
    handleLanePress(lane, `key-${lane}`);
  }
});

window.addEventListener('keyup', (e) => {
  const lane = KEY_MAP[e.code];
  if (lane !== undefined) handleLaneRelease(`key-${lane}`);
});

function update(dt) {
  for (const st of state.bgStars) {
    st.y += st.speedY * dt;
    st.phase += st.blinkSpeed * dt;
    if (st.y > 1.05) {
      st.y = -0.05;
      st.x = Math.random();
    }
  }

  if (state.mode !== 'playing') return;
  const song = SONGS[state.selectedSongIndex];
  const viewH = canvas.getBoundingClientRect().height;
  const speedPx = song.baseSpeed * state.speedMultiplier;

  state.songTime += dt;
  if (state.endless) {
    state.speedMultiplier = Math.min(2.35, 1 + state.songTime * 0.012);
  }

  for (let i = 0; i < LANE_COUNT; i++) {
    state.laneFlashes[i] = Math.max(0, state.laneFlashes[i] - dt * 4.2);
    state.laneBeams[i] = Math.max(0, state.laneBeams[i] - dt * 3.1);
  }

  for (const tile of state.tiles) {
    tile.y += speedPx * dt;

    if (tile.hit && tile.isLong && tile.holding && !tile.completed) {
      tile.holdTick += dt;
      if (tile.holdTick >= 0.14) {
        tile.holdTick = 0;
        state.score += 1;
        const laneW = canvas.getBoundingClientRect().width / LANE_COUNT;
        const cx = tile.lane * laneW + laneW / 2;
        spawnParticles(cx, viewH * 0.84, 4);
        state.laneBeams[tile.lane] = Math.max(state.laneBeams[tile.lane], 0.65);
        updateHUD();
      }
      if (tile.y >= viewH * 0.84) {
        tile.holding = false;
        tile.completed = true;
      }
    }

    if (!tile.hit && !tile.missed && tile.y > viewH + 10) {
      tile.missed = true;
      triggerGameOver('¡Se te escapó una tecla!');
      return;
    }
  }

  state.tiles = state.tiles.filter(t => t.y < viewH + 260);

  const highestY = state.tiles.reduce((minY, t) => Math.min(minY, t.y), Infinity);
  if (state.endless) {
    if (highestY > -220) {
      state.loopCount += 1;
      enqueueSongLoop(song, 0.35, speedPx);
    }
  } else {
    const remaining = state.tiles.filter(t => !t.hit && !t.missed);
    if (remaining.length === 0 && state.songTime > 2) {
      triggerGameOver('completed');
      return;
    }
  }

  for (const r of state.rings) {
    r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 10);
    r.alpha -= dt * 2.4;
  }
  state.rings = state.rings.filter(r => r.alpha > 0.02);

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 460 * dt;
    p.rot += p.vRot * dt;
    p.alpha -= dt * 1.7;
  }
  state.particles = state.particles.filter(p => p.alpha > 0);

  for (const ft of state.floatingTexts) {
    ft.y += ft.vy * dt;
    ft.alpha -= dt * 1.35;
  }
  state.floatingTexts = state.floatingTexts.filter(ft => ft.alpha > 0);

  updateHUD();
}

function drawStar(cx, cy, spikes, outerR, innerR) {
  let rot = Math.PI / 2 * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

function draw() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  const laneW = w / LANE_COUNT;
  const hitLineY = h * 0.84;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#fff7ff');
  bgGrad.addColorStop(0.55, '#f8e6ff');
  bgGrad.addColorStop(1, '#edd0ff');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  for (const st of state.bgStars) {
    const alpha = 0.22 + 0.68 * (0.5 + 0.5 * Math.sin(st.phase));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    drawStar(st.x * w, st.y * h, 4, st.size * 2.1, st.size * 0.7);
    ctx.restore();
  }

  for (let i = 0; i < LANE_COUNT; i++) {
    const x = i * laneW;

    if (state.laneBeams[i] > 0.01) {
      const beamGrad = ctx.createLinearGradient(0, hitLineY, 0, 0);
      beamGrad.addColorStop(0, `rgba(255, 42, 133, ${state.laneBeams[i] * 0.45})`);
      beamGrad.addColorStop(0.5, `rgba(199, 125, 255, ${state.laneBeams[i] * 0.22})`);
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(x + 2, 0, laneW - 4, hitLineY);
    }

    if (state.laneFlashes[i] > 0.01) {
      const flashGrad = ctx.createLinearGradient(0, hitLineY - 90, 0, h);
      flashGrad.addColorStop(0, 'rgba(255, 92, 168, 0)');
      flashGrad.addColorStop(1, `rgba(255, 42, 133, ${state.laneFlashes[i] * 0.42})`);
      ctx.fillStyle = flashGrad;
      ctx.fillRect(x, 0, laneW, h);
    }

    ctx.strokeStyle = 'rgba(123, 44, 191, 0.20)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  const lineGlow = ctx.createLinearGradient(0, hitLineY - 6, 0, hitLineY + 6);
  lineGlow.addColorStop(0, 'rgba(255, 42, 133, 0.15)');
  lineGlow.addColorStop(0.5, 'rgba(255, 42, 133, 0.85)');
  lineGlow.addColorStop(1, 'rgba(123, 44, 191, 0.2)');
  ctx.fillStyle = lineGlow;
  ctx.fillRect(0, hitLineY - 3, w, 6);

  for (const t of state.tiles) {
    const x = t.lane * laneW + 5;
    const width = laneW - 10;

    if (t.hit && !t.isLong) {
      ctx.fillStyle = 'rgba(255, 92, 168, 0.22)';
      ctx.beginPath();
      ctx.roundRect(x, t.y, width, t.height, 14);
      ctx.fill();
      continue;
    }

    const grad = ctx.createLinearGradient(x, t.y, x, t.y + t.height);
    if (t.holding) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#ff5ca8');
      grad.addColorStop(1, '#7b2cbf');
    } else if (t.isLong) {
      grad.addColorStop(0, '#ff2a85');
      grad.addColorStop(0.55, '#9d4edd');
      grad.addColorStop(1, '#4cc9f0');
    } else {
      grad.addColorStop(0, '#5a189a');
      grad.addColorStop(0.55, '#9d4edd');
      grad.addColorStop(1, '#ff2a85');
    }

    ctx.save();
    ctx.shadowColor = t.holding ? 'rgba(255, 42, 133, 0.85)' : 'rgba(90, 24, 154, 0.35)';
    ctx.shadowBlur = t.holding ? 22 : 10;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, t.y, width, t.height, 14);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, t.y + 1, width - 2, t.height - 2, 13);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.roundRect(x + 8, t.y + 6, width - 16, Math.min(18, t.height * 0.25), 8);
    ctx.fill();

    if (t.isLong) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '700 12px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MANTÉN ✨', x + width / 2, t.y + t.height - 14);
    }
  }

  for (const r of state.rings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.shape === 'star') {
      drawStar(0, 0, 5, p.size * 1.35, p.size * 0.55);
    } else if (p.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.75, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 0.75, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.font = '700 18px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  const keys = ['D', 'F', 'J', 'K'];
  ctx.fillStyle = 'rgba(90, 24, 154, 0.55)';
  ctx.font = '700 13px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < LANE_COUNT; i++) {
    ctx.fillText(keys[i], i * laneW + laneW / 2, h - 14);
  }
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - state.lastFrameTime) / 1000));
  state.lastFrameTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

document.getElementById('startBtn').onclick = startGame;
document.getElementById('pauseBtn').onclick = togglePause;
document.getElementById('resumeBtn').onclick = togglePause;
document.getElementById('restartPauseBtn').onclick = startGame;
document.getElementById('menuPauseBtn').onclick = returnToMenu;
document.getElementById('retryBtn').onclick = startGame;
document.getElementById('menuOverBtn').onclick = returnToMenu;

document.getElementById('muteBtn').onclick = (e) => {
  audio.muted = !audio.muted;
  e.currentTarget.textContent = audio.muted ? '🔇' : '🔊';
  if (!audio.muted) audio.unlock();
};

(async function init() {
  SONGS = await loadSongsFromFolder('./songs');
  renderSongList();
  state.lastFrameTime = performance.now();
  requestAnimationFrame(loop);
})();
