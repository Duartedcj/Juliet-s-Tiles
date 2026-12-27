(function () {
  'use strict';

  const synth = new window.PianoSynth();
  let SONGS = window.FALLBACK_SONGS.slice();

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const scoreText = document.getElementById('scoreText');
  const comboBadge = document.getElementById('comboBadge');
  const progressFill = document.getElementById('progressFill');
  const songHudLabel = document.getElementById('songHudLabel');
  const hudAwards = document.getElementById('hudAwards');
  const bgDynamic = document.getElementById('bgDynamic');

  const startScreen = document.getElementById('startScreen');
  const songListEl = document.getElementById('songList');
  const btnPlay = document.getElementById('btnPlay');

  const pauseScreen = document.getElementById('pauseScreen');
  const pauseSongName = document.getElementById('pauseSongName');
  const btnPause = document.getElementById('btnPause');
  const btnResume = document.getElementById('btnResume');
  const btnRestartFromPause = document.getElementById('btnRestartFromPause');
  const btnMenuFromPause = document.getElementById('btnMenuFromPause');

  const btnMute = document.getElementById('btnMute');
  const iconSoundOn = document.getElementById('iconSoundOn');
  const iconSoundOff = document.getElementById('iconSoundOff');

  const gameOverScreen = document.getElementById('gameOverScreen');
  const gameOverReason = document.getElementById('gameOverReason');
  const gameOverSongTitle = document.getElementById('gameOverSongTitle');
  const finalAwards = document.getElementById('finalAwards');
  const finalScore = document.getElementById('finalScore');
  const newRecordBadge = document.getElementById('newRecordBadge');
  const statBest = document.getElementById('statBest');
  const statMaxCombo = document.getElementById('statMaxCombo');
  const statAccuracy = document.getElementById('statAccuracy');
  const btnRetry = document.getElementById('btnRetry');
  const btnChooseSong = document.getElementById('btnChooseSong');

  const LANE_COUNT = 4;
  const LANE_KEYS = ['D', 'F', 'J', 'K'];
  const KEY_TO_LANE = { d: 0, f: 1, j: 2, k: 3 };

  let selectedSongIndex = 0;
  let width = 400;
  let height = 700;
  let laneWidth = 100;
  let hitLineY = 560;

  let gameState = 'menu';
  let currentSong = SONGS[0];
  let tiles = [];
  let particles = [];
  let energyRings = [];
  let floatingTexts = [];
  let laneFlash = [0, 0, 0, 0];
  let laneError = null;

  const activePointers = new Map();
  const activeKeys = new Map();

  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let totalHits = 0;
  let totalMisses = 0;
  let lap = 1;
  let speedMultiplier = 1;
  let songTime = 0;
  let scheduledEndTime = 0;
  let awardsReached = 0;
  let nextTileId = 1;
  let lastFrameTime = performance.now();

  function getBestData(songId) {
    try {
      const raw = window.localStorage.getItem('magictiles_best_' + songId);
      return raw ? JSON.parse(raw) : { score: 0, awards: 0 };
    } catch (e) {
      return { score: 0, awards: 0 };
    }
  }

  function saveBestData(songId, newScore, newAwards) {
    const prev = getBestData(songId);
    const isRecord = newScore > prev.score;
    const best = {
      score: Math.max(prev.score, newScore),
      awards: Math.max(prev.awards, newAwards)
    };
    try {
      window.localStorage.setItem('magictiles_best_' + songId, JSON.stringify(best));
    } catch (e) {}
    return { isRecord: isRecord, best: best };
  }

  function renderAwardsHTML(awardsCount, sizeClass) {
    const cls = sizeClass || 'text-base';
    if (awardsCount >= 4) {
      const crowns = Math.min(3, awardsCount - 3);
      return [0, 1, 2].map(function (i) {
        return i < crowns
          ? '<span class="' + cls + ' text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.85)] pop-in">♛</span>'
          : '<span class="' + cls + ' text-white/30">♛</span>';
      }).join('');
    }
    return [0, 1, 2].map(function (i) {
      return i < awardsCount
        ? '<span class="' + cls + ' text-yellow-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.8)] pop-in">★</span>'
        : '<span class="' + cls + ' text-white/30">★</span>';
    }).join('');
  }

  function renderSongList() {
    if (!songListEl) return;
    songListEl.innerHTML = '';
    SONGS.forEach(function (song, idx) {
      const best = getBestData(song.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'song-card w-full text-left rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer' + (idx === selectedSongIndex ? ' selected' : '');
      card.innerHTML =
        '<div class="flex items-center gap-3 min-w-0">' +
          '<div class="w-11 h-11 rounded-xl bg-gradient-to-br from-pink-400/40 to-fuchsia-600/45 border border-white/40 flex items-center justify-center text-xl shrink-0">♫</div>' +
          '<div class="min-w-0">' +
            '<div class="flex items-center gap-2">' +
              '<span class="font-extrabold text-white text-sm sm:text-base truncate">' + song.title + '</span>' +
              '<span class="px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ' + (song.diffColor || 'text-pink-100 bg-pink-500/25 border-pink-300/40') + '">' + song.difficulty + '</span>' +
            '</div>' +
            '<div class="text-xs text-pink-100/85 truncate">' + song.composer + ' · ' + song.bpm + ' BPM</div>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-col items-end shrink-0">' +
          '<div class="flex items-center gap-0.5 text-sm">' + renderAwardsHTML(best.awards, 'text-sm') + '</div>' +
          '<div class="text-[11px] font-bold text-pink-100 mt-0.5">' + (best.score > 0 ? best.score : '—') + '</div>' +
        '</div>';

      card.addEventListener('click', function () {
        selectedSongIndex = idx;
        renderSongList();
        synth.playNote(song.notes[0][0], 0.25);
      });
      songListEl.appendChild(card);
    });
  }

  function resizeCanvas() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(280, rect.width || window.innerWidth);
    height = Math.max(400, rect.height || window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    laneWidth = width / LANE_COUNT;
    hitLineY = height * 0.8;
  }

  window.addEventListener('resize', resizeCanvas);

  function appendSongLap(startTime, speedScale) {
    const secPerBeat = 60 / currentSong.bpm;
    let t = startTime;
    const speed = currentSong.baseSpeed * speedScale;

    currentSong.notes.forEach(function (n) {
      const noteName = n[0];
      const beats = n[1];
      const lane = n[2];
      const isHold = Boolean(n[3]);
      const durationSec = beats * secPerBeat;
      const tileHeight = isHold
        ? Math.max(135, durationSec * speed * 0.9)
        : Math.max(110, Math.min(150, height * 0.19));

      tiles.push({
        id: nextTileId++,
        lane: lane,
        noteName: noteName,
        hitTime: t,
        durationSec: durationSec,
        isHold: isHold,
        height: tileHeight,
        speed: speed,
        state: 'pending',
        holdProgress: 0
      });
      t += durationSec;
    });

    scheduledEndTime = t;
  }

  function startGame() {
    synth.ensureContext();
    resizeCanvas();

    currentSong = SONGS[selectedSongIndex] || SONGS[0];
    tiles = [];
    particles = [];
    energyRings = [];
    floatingTexts = [];
    laneFlash = [0, 0, 0, 0];
    laneError = null;
    activePointers.clear();
    activeKeys.clear();

    score = 0;
    combo = 0;
    maxCombo = 0;
    totalHits = 0;
    totalMisses = 0;
    lap = 1;
    speedMultiplier = 1;
    awardsReached = 0;
    songTime = 0;
    nextTileId = 1;
    lastFrameTime = performance.now();

    appendSongLap(0.95, speedMultiplier);

    gameState = 'playing';
    startScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.classList.remove('flex');
    hud.classList.remove('hidden');

    songHudLabel.textContent = currentSong.title;
    updateHUD();
    updateBackgroundTint();
  }

  function togglePause() {
    if (gameState === 'playing') {
      gameState = 'paused';
      pauseSongName.textContent = currentSong.title;
      pauseScreen.classList.remove('hidden');
      pauseScreen.classList.add('flex');
    } else if (gameState === 'paused') {
      resumeGame();
    }
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    lastFrameTime = performance.now();
    gameState = 'playing';
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
  }

  function backToMenu() {
    gameState = 'menu';
    hud.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.classList.remove('flex');
    startScreen.classList.remove('hidden');
    renderSongList();
  }

  function triggerGameOver(reasonText) {
    if (gameState === 'gameover') return;
    gameState = 'gameover';
    synth.playMiss();

    const res = saveBestData(currentSong.id, score, awardsReached);
    const accuracy = (totalHits + totalMisses) > 0
      ? Math.round((totalHits / (totalHits + totalMisses)) * 100)
      : 100;

    gameOverReason.textContent = reasonText;
    gameOverSongTitle.textContent = currentSong.title;
    finalScore.textContent = String(score);
    finalAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-4xl');
    statBest.textContent = String(res.best.score);
    statMaxCombo.textContent = String(maxCombo);
    statAccuracy.textContent = accuracy + '%';

    if (res.isRecord && score > 0) newRecordBadge.classList.remove('hidden');
    else newRecordBadge.classList.add('hidden');

    gameOverScreen.classList.remove('hidden');
    gameOverScreen.classList.add('flex');
  }

  function updateBackgroundTint() {
    if (lap >= 2) bgDynamic.style.filter = 'hue-rotate(28deg) saturate(1.22)';
    else if (combo >= 15) bgDynamic.style.filter = 'hue-rotate(-14deg) saturate(1.16)';
    else bgDynamic.style.filter = 'none';
  }

  function updateHUD() {
    scoreText.textContent = String(score);
    const mult = combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
    if (combo >= 2) {
      comboBadge.textContent = 'x' + mult + ' · COMBO ' + combo;
      comboBadge.style.opacity = '1';
    } else {
      comboBadge.style.opacity = '0';
    }

    const lapDuration = Math.max(1, scheduledEndTime - (lap === 1 ? 0.95 : 0));
    const lapProgress = Math.min(1, Math.max(0, (songTime - (lap === 1 ? 0.95 : 0)) / lapDuration));
    progressFill.style.width = Math.round(lapProgress * 100) + '%';

    const prevAwards = awardsReached;
    if (lap === 1) {
      if (lapProgress >= 0.95) awardsReached = Math.max(awardsReached, 3);
      else if (lapProgress >= 0.65) awardsReached = Math.max(awardsReached, 2);
      else if (lapProgress >= 0.3) awardsReached = Math.max(awardsReached, 1);
    } else {
      awardsReached = Math.min(6, 3 + lap - 1);
    }

    if (awardsReached !== prevAwards || hudAwards.childElementCount === 0) {
      hudAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-base');
    }
  }

  function spawnEnergyRing(x, y, color) {
    energyRings.push({ x, y, radius: 10, maxRadius: 96, alpha: 0.95, color, life: 0.42 });
  }

  function spawnParticles(x, y, color, count) {
    const total = count || 14;
    const palette = [color, '#ffffff', '#f472b6', '#ec4899', '#d946ef'];
    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 220;
      const shapeRoll = Math.random();
      particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        size: 3 + Math.random() * 4.5,
        alpha: 1,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: shapeRoll < 0.4 ? 'star' : (shapeRoll < 0.72 ? 'diamond' : 'orb'),
        life: 0.38 + Math.random() * 0.28,
        maxLife: 0.62
      });
    }
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, alpha: 1, life: 0.55 });
  }

  function getTileBounds(tile) {
    const bottomY = hitLineY + (songTime - tile.hitTime) * tile.speed;
    const topY = bottomY - tile.height;
    const x = tile.lane * laneWidth;
    return { x, topY, bottomY, width: laneWidth, height: tile.height };
  }

  function evaluateHit(tile) {
    const b = getTileBounds(tile);
    const dist = Math.abs(b.bottomY - hitLineY);
    const mult = combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;

    let label = '¡Perfecto!';
    let color = '#f472b6';
    let pts = 3;

    if (dist < 60) { label = '¡Perfecto!'; color = '#f472b6'; pts = 3; }
    else if (dist < 125) { label = '¡Genial!'; color = '#e879f9'; pts = 2; }
    else { label = '¡Bien!'; color = '#ec4899'; pts = 1; }

    combo++;
    if (combo > maxCombo) maxCombo = combo;
    totalHits++;
    score += pts * mult;

    const cx = tile.lane * laneWidth + laneWidth / 2;
    const cy = Math.min(height - 90, Math.max(120, b.bottomY - 24));
    spawnEnergyRing(cx, cy, color);
    spawnEnergyRing(cx, cy, '#ffffff');
    spawnParticles(cx, cy, color, tile.isHold ? 18 : 14);
    spawnFloatingText(cx, cy - 28, label, color);
    updateHUD();
    updateBackgroundTint();
  }

  function handleLanePress(lane, sourceId, isPointer) {
    if (gameState !== 'playing') return;
    synth.ensureContext();
    laneFlash[lane] = 1;

    let candidate = null;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.state === 'pending' && t.lane === lane) {
        if (!candidate || t.hitTime < candidate.hitTime) candidate = t;
      }
    }

    if (candidate) {
      const b = getTileBounds(candidate);
      if (b.bottomY > -40 && b.topY < height + 30) {
        synth.playNote(candidate.noteName, candidate.durationSec);
        if (candidate.isHold) {
          candidate.state = 'holding';
          if (isPointer) activePointers.set(sourceId, { lane, tile: candidate });
          else activeKeys.set(lane, { tile: candidate });
        } else {
          candidate.state = 'hit';
        }
        evaluateHit(candidate);
        return;
      }
    }

    totalMisses++;
    laneError = { lane, timer: 0.7 };
    triggerGameOver('Carril vacío');
  }

  function handleLaneRelease(sourceId, lane, isPointer) {
    const entry = isPointer ? activePointers.get(sourceId) : activeKeys.get(lane);
    if (entry && entry.tile && entry.tile.state === 'holding') entry.tile.state = 'hit';
    if (isPointer) activePointers.delete(sourceId);
    else activeKeys.delete(lane);
  }

  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const lane = Math.max(0, Math.min(LANE_COUNT - 1, Math.floor(x / laneWidth)));
    handleLanePress(lane, e.pointerId, true);
  });

  canvas.addEventListener('pointerup', function (e) {
    const entry = activePointers.get(e.pointerId);
    if (entry) handleLaneRelease(e.pointerId, entry.lane, true);
  });

  canvas.addEventListener('pointercancel', function (e) {
    const entry = activePointers.get(e.pointerId);
    if (entry) handleLaneRelease(e.pointerId, entry.lane, true);
  });

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    const key = (e.key || '').toLowerCase();
    if (key === 'escape' && (gameState === 'playing' || gameState === 'paused')) {
      togglePause();
      return;
    }
    if (Object.prototype.hasOwnProperty.call(KEY_TO_LANE, key)) {
      const lane = KEY_TO_LANE[key];
      handleLanePress(lane, 'key_' + lane, false);
    }
  });

  window.addEventListener('keyup', function (e) {
    const key = (e.key || '').toLowerCase();
    if (Object.prototype.hasOwnProperty.call(KEY_TO_LANE, key)) {
      const lane = KEY_TO_LANE[key];
      handleLaneRelease('key_' + lane, lane, false);
    }
  });

  btnPlay.addEventListener('click', startGame);
  btnPause.addEventListener('click', togglePause);
  btnResume.addEventListener('click', resumeGame);
  btnRestartFromPause.addEventListener('click', startGame);
  btnMenuFromPause.addEventListener('click', backToMenu);
  btnRetry.addEventListener('click', startGame);
  btnChooseSong.addEventListener('click', backToMenu);

  btnMute.addEventListener('click', function () {
    const nextMuted = !synth.muted;
    synth.setMuted(nextMuted);
    iconSoundOn.classList.toggle('hidden', nextMuted);
    iconSoundOff.classList.toggle('hidden', !nextMuted);
  });

  function update(dt) {
    for (let i = 0; i < LANE_COUNT; i++) laneFlash[i] = Math.max(0, laneFlash[i] - dt * 4.2);
    if (laneError) {
      laneError.timer -= dt;
      if (laneError.timer <= 0) laneError = null;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
      p.life -= dt; p.alpha = Math.max(0, p.life / (p.maxLife || 0.55));
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = energyRings.length - 1; i >= 0; i--) {
      const r = energyRings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 11);
      r.life -= dt; r.alpha = Math.max(0, r.life / 0.42);
      if (r.life <= 0) energyRings.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 55 * dt; ft.life -= dt; ft.alpha = Math.max(0, ft.life / 0.52);
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (gameState !== 'playing') return;
    songTime += dt;

    if (songTime > scheduledEndTime - 2.6) {
      lap++;
      speedMultiplier = Math.min(1.65, 1 + (lap - 1) * 0.14);
      appendSongLap(scheduledEndTime, speedMultiplier);
      updateBackgroundTint();
    }

    for (let i = tiles.length - 1; i >= 0; i--) {
      const t = tiles[i];
      const b = getTileBounds(t);

      if (t.state === 'holding') {
        t.holdProgress = Math.min(1, t.holdProgress + dt / Math.max(0.18, t.durationSec * 0.85));
        if (Math.random() < 0.35) {
          score += 1;
          spawnParticles(t.lane * laneWidth + laneWidth / 2, hitLineY - 10, '#f472b6', 1);
        }
        if (t.holdProgress >= 1) t.state = 'hit';
      }

      if (t.state === 'pending' && b.topY > height + 6) {
        t.state = 'missed';
        totalMisses++;
        laneError = { lane: t.lane, timer: 0.7 };
        triggerGameOver('Nota perdida');
        return;
      }

      if (b.topY > height + 180) tiles.splice(i, 1);
    }

    updateHUD();
  }

  function drawRoundedRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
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
    ctx.lineTo(cx, cy - outerR);
    ctx.closePath();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    const energyBoost = (combo >= 10 || lap >= 2) ? 1.28 : 1;

    for (let i = 0; i < LANE_COUNT; i++) {
      const x = i * laneWidth;

      if (i % 2 === 1) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.08)';
        ctx.fillRect(x, 0, laneWidth, height);
      }

      if (laneFlash[i] > 0) {
        const g = ctx.createLinearGradient(0, hitLineY - 260, 0, height);
        g.addColorStop(0, 'rgba(244, 114, 182, 0)');
        g.addColorStop(0.55, 'rgba(236, 72, 153, ' + (0.32 * laneFlash[i] * energyBoost) + ')');
        g.addColorStop(1, 'rgba(255, 255, 255, ' + (0.62 * laneFlash[i]) + ')');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, laneWidth, height);
      }

      if (laneError && laneError.lane === i) {
        ctx.fillStyle = 'rgba(225, 29, 72, ' + Math.min(0.45, laneError.timer) + ')';
        ctx.fillRect(x, 0, laneWidth, height);
      }

      if (i > 0) {
        ctx.strokeStyle = 'rgba(192, 38, 211, 0.30)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
        ctx.stroke();
      }
    }

    const hitGrad = ctx.createLinearGradient(0, hitLineY - 12, 0, hitLineY + 12);
    hitGrad.addColorStop(0, 'rgba(236, 72, 153, 0)');
    hitGrad.addColorStop(0.5, combo >= 10 || lap >= 2 ? 'rgba(236, 72, 153, 0.95)' : 'rgba(217, 70, 239, 0.72)');
    hitGrad.addColorStop(1, 'rgba(236, 72, 153, 0)');
    ctx.fillStyle = hitGrad;
    ctx.fillRect(0, hitLineY - 12, width, 24);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, hitLineY);
    ctx.lineTo(width, hitLineY);
    ctx.stroke();

    ctx.font = '800 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < LANE_COUNT; i++) {
      ctx.fillStyle = 'rgba(112, 26, 117, 0.58)';
      ctx.fillText(LANE_KEYS[i], i * laneWidth + laneWidth / 2, hitLineY + 26);
    }

    const lanePalettes = [
      { top: '#6d28d9', mid: '#a855f7', bot: '#ec4899', pill: 'rgba(244, 114, 182, 0.42)', rim: '#3b0764' },
      { top: '#581c87', mid: '#9333ea', bot: '#f43f5e', pill: 'rgba(232, 121, 249, 0.42)', rim: '#4a044e' },
      { top: '#701a75', mid: '#c026d3', bot: '#ff2a85', pill: 'rgba(251, 113, 133, 0.42)', rim: '#500724' },
      { top: '#4c1d95', mid: '#8b5cf6', bot: '#e879f9', pill: 'rgba(196, 181, 253, 0.45)', rim: '#2e1065' }
    ];

    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.state === 'hit' && !t.isHold) continue;

      const b = getTileBounds(t);
      if (b.bottomY < -20 || b.topY > height + 20) continue;

      const padX = 5;
      const drawX = b.x + padX;
      const drawW = b.width - padX * 2;
      const drawY = b.topY + 2;
      const drawH = b.height - 4;
      const pal = lanePalettes[t.lane % lanePalettes.length];

      ctx.save();
      if (t.state === 'hit') ctx.globalAlpha = 0.28;

      ctx.shadowColor = t.state === 'holding' ? 'rgba(255, 42, 133, 0.9)' : 'rgba(88, 28, 135, 0.45)';
      ctx.shadowBlur = t.state === 'holding' ? 24 : 14;
      ctx.shadowOffsetY = 6;
      drawRoundedRect(drawX, drawY, drawW, drawH, 16);

      const gTile = ctx.createLinearGradient(drawX, drawY, drawX, drawY + drawH);
      if (t.state === 'holding') {
        gTile.addColorStop(0, '#ffffff');
        gTile.addColorStop(0.45, '#f472b6');
        gTile.addColorStop(1, '#a21caf');
      } else {
        gTile.addColorStop(0, pal.top);
        gTile.addColorStop(0.52, pal.mid);
        gTile.addColorStop(1, pal.bot);
      }
      ctx.fillStyle = gTile;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = pal.rim;
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      drawRoundedRect(drawX + 2, drawY + 2, drawW - 4, drawH - 4, 14);
      ctx.stroke();

      const pillH = Math.min(22, Math.max(12, drawH * 0.22));
      drawRoundedRect(drawX + 9, drawY + 8, drawW - 18, pillH, pillH / 2);
      ctx.fillStyle = pal.pill;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      drawRoundedRect(drawX + 12, drawY + drawH - 12, drawW - 24, 6, 3);
      ctx.fill();

      if (t.isHold && t.state !== 'hit') {
        const lineX = drawX + drawW / 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lineX, drawY + pillH + 14);
        ctx.lineTo(lineX, drawY + drawH - 22);
        ctx.stroke();

        if (t.holdProgress > 0) {
          const fillLen = (drawH - (pillH + 36)) * t.holdProgress;
          ctx.strokeStyle = '#ffffff';
          ctx.shadowColor = '#f472b6';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(lineX, drawY + drawH - 22);
          ctx.lineTo(lineX, drawY + drawH - 22 - fillLen);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(lineX, drawY + drawH - 18, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    for (let i = 0; i < energyRings.length; i++) {
      const r = energyRings[i];
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      if (p.shape === 'star') {
        drawStar(p.x, p.y, 4, p.size * 1.45, p.size * 0.55);
        ctx.fill();
      } else if (p.shape === 'diamond') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 19px Inter, sans-serif';
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 14;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function gameLoop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  resizeCanvas();
  renderSongList();
  requestAnimationFrame(gameLoop);

  if (typeof window.loadSongs === 'function') {
    window.loadSongs('./songs').then(function (loaded) {
      if (Array.isArray(loaded) && loaded.length) {
        SONGS = loaded;
        currentSong = SONGS[selectedSongIndex] || SONGS[0];
        renderSongList();
      }
    });
  }
})();
