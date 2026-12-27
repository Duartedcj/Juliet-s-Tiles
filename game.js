(function () {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTE_FREQS = {};
  for (let o = 1; o <= 7; o++) {
    for (let i = 0; i < 12; i++) {
      NOTE_FREQS[NOTE_NAMES[i] + o] = 440 * Math.pow(2, ((o + 1) * 12 + i - 69) / 12);
    }
  }

  const synth = window.PianoSynth ? new window.PianoSynth() : {
    ctx: null,
    muted: false,
    ensureContext() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
      } catch (e) {}
    },
    setMuted(m) { this.muted = Boolean(m); },
    playNote(note, dur) {
      if (this.muted) return;
      try {
        this.ensureContext();
        if (!this.ctx) return;
        const now = this.ctx.currentTime + 0.004;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(NOTE_FREQS[note] || 440, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.3, (dur || 0.4) + 0.25));
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + (dur || 0.4) + 0.3);
      } catch (e) {}
    },
    playMiss() {
      if (this.muted) return;
      try {
        this.ensureContext();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.22);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      } catch (e) {}
    }
  };

  const bgm = {
    audio: new Audio(),
    currentSrc: '',
    play(src, startSec) {
      if (!src) return;
      if (this.currentSrc !== src) {
        this.audio.src = src;
        this.currentSrc = src;
      }
      this.audio.muted = Boolean(synth.muted);
      this.audio.currentTime = Math.max(0, startSec || 0);
      this.audio.play().catch(function () {});
    },
    pause() {
      this.audio.pause();
    },
    resume() {
      if (this.currentSrc && !synth.muted) {
        this.audio.play().catch(function () {});
      }
    },
    stop() {
      this.audio.pause();
      this.audio.currentTime = 0;
    },
    syncMute() {
      this.audio.muted = Boolean(synth.muted);
    }
  };

  const DEFAULT_SONGS = [
    {
      id: 'ode_to_joy',
      title: 'Oda a la Alegría',
      composer: 'L. v. Beethoven',
      difficulty: 'Fácil',
      diffColor: 'text-emerald-200 bg-emerald-500/25 border-emerald-300/40',
      bpm: 112,
      baseSpeed: 340,
      notes: [
        ['E4', 1, 1], ['E4', 1, 1], ['F4', 1, 2], ['G4', 1, 3],
        ['G4', 1, 3], ['F4', 1, 2], ['E4', 1, 1], ['D4', 1, 0],
        ['C4', 1, 0], ['C4', 1, 0], ['D4', 1, 1], ['E4', 1, 2],
        ['E4', 1.5, 2, true], ['D4', 0.5, 1], ['D4', 2, 1, true],
        ['E4', 1, 2], ['E4', 1, 2], ['F4', 1, 3], ['G4', 1, 3],
        ['G4', 1, 2], ['F4', 1, 1], ['E4', 1, 1], ['D4', 1, 0],
        ['C4', 1, 0], ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3],
        ['D4', 1.5, 1, true], ['C4', 0.5, 0], ['C4', 2, 0, true]
      ]
    },
    {
      id: 'fur_elise',
      title: 'Para Elisa',
      composer: 'L. v. Beethoven',
      difficulty: 'Media',
      diffColor: 'text-amber-200 bg-amber-500/25 border-amber-300/40',
      bpm: 126,
      baseSpeed: 390,
      notes: [
        ['E5', 0.6, 3], ['D#5', 0.6, 2], ['E5', 0.6, 3], ['D#5', 0.6, 2],
        ['E5', 0.6, 3], ['B4', 0.6, 1], ['D5', 0.6, 2], ['C5', 0.6, 1],
        ['A4', 1.5, 0, true], ['C4', 0.6, 0], ['E4', 0.6, 1], ['A4', 0.6, 2],
        ['B4', 1.5, 3, true], ['E4', 0.6, 1], ['G#4', 0.6, 2], ['B4', 0.6, 3],
        ['C5', 1.5, 2, true], ['E4', 0.6, 0],
        ['E5', 0.6, 3], ['D#5', 0.6, 2], ['E5', 0.6, 3], ['D#5', 0.6, 2],
        ['E5', 0.6, 3], ['B4', 0.6, 1], ['D5', 0.6, 2], ['C5', 0.6, 1],
        ['A4', 1.6, 0, true]
      ]
    },
    {
      id: 'canon_in_d',
      title: 'Canon en Re',
      composer: 'J. Pachelbel',
      difficulty: 'Difícil',
      diffColor: 'text-rose-200 bg-rose-500/25 border-rose-300/40',
      bpm: 136,
      baseSpeed: 440,
      notes: [
        ['F#5', 1, 3], ['E5', 1, 2], ['D5', 1, 1], ['C#5', 1, 0],
        ['B4', 1, 1], ['A4', 1, 0], ['B4', 1, 2], ['C#5', 1, 3],
        ['D5', 0.55, 1], ['F#5', 0.55, 3], ['A5', 0.55, 2], ['G5', 0.55, 3],
        ['F#5', 0.55, 2], ['D5', 0.55, 1], ['F#5', 0.55, 3], ['E5', 0.55, 2],
        ['D5', 0.55, 1], ['B4', 0.55, 0], ['D5', 0.55, 1], ['A4', 0.55, 0],
        ['G4', 0.55, 0], ['B4', 0.55, 1], ['C#5', 0.55, 2], ['A4', 0.55, 3],
        ['D5', 1, 1], ['F#5', 1, 3], ['E5', 1, 2], ['A5', 1, 3],
        ['F#5', 1, 2], ['D5', 1, 1], ['G5', 1, 3], ['E5', 1.5, 2, true],
        ['D5', 2, 1, true]
      ]
    }
  ];

  let SONGS = (Array.isArray(window.FALLBACK_SONGS) && window.FALLBACK_SONGS.length)
    ? window.FALLBACK_SONGS.slice()
    : DEFAULT_SONGS.slice();

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  const hud = document.getElementById('hud');
  const scoreText = document.getElementById('scoreText');
  const comboBadge = document.getElementById('comboBadge');
  const progressFill = document.getElementById('progressFill');
  const songHudLabel = document.getElementById('songHudLabel');
  const hudAwards = document.getElementById('hudAwards');
  const bgDynamic = document.getElementById('bgDynamic');

  const startScreen = document.getElementById('startScreen');
  const songListEl = document.getElementById('songList');
  const songCountLabel = document.getElementById('songCountLabel');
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

  function renderAwardsHTML(awardsCount, sizeClass, animate) {
    const cls = sizeClass || 'text-2xl';
    const animCls = animate ? ' pop-in' : '';
    const filledStars = Math.max(0, Math.min(3, Number(awardsCount) || 0));
    return [0, 1, 2].map(function (i) {
      return i < filledStars
        ? '<span class="' + cls + ' text-yellow-300 drop-shadow-[0_0_10px_rgba(253,224,71,0.95)]' + animCls + '">★</span>'
        : '<span class="' + cls + ' text-white/35">★</span>';
    }).join('');
  }

  function renderSongList() {
    if (!songListEl) return;
    songListEl.innerHTML = '';
    SONGS.forEach(function (song, idx) {
      const best = getBestData(song.id);
      const isSelected = idx === selectedSongIndex;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'song-card w-full text-left rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer' + (isSelected ? ' selected' : '');
      card.innerHTML =
        '<div class="flex items-center gap-3 min-w-0">' +
          '<div class="w-11 h-11 rounded-2xl bg-white/20 border border-white/40 flex items-center justify-center text-lg shrink-0">♫</div>' +
          '<div class="min-w-0">' +
            '<div class="flex items-center gap-2">' +
              '<span class="font-extrabold text-white text-base truncate">' + song.title + '</span>' +
              '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white shrink-0">' + song.difficulty + '</span>' +
            '</div>' +
            '<div class="text-xs text-white/85 truncate">' + song.composer + ' · ' + song.bpm + ' BPM</div>' +
          '</div>' +
        '</div>' +
        '<div class="text-right shrink-0 flex flex-col items-end gap-0.5">' +
          '<div class="leading-none tracking-wider">' + renderAwardsHTML(best.awards, 'text-2xl', false) + '</div>' +
          '<div class="text-sm font-black text-white leading-tight">' + (best.score > 0 ? best.score : '—') + '</div>' +
        '</div>';

      card.addEventListener('click', function () {
        selectedSongIndex = idx;
        renderSongList();
        if (!song.muteSynth && synth.playNote && song.notes && song.notes[0]) {
          synth.playNote(song.notes[0][0], 0.25);
        }
      });
      songListEl.appendChild(card);
    });
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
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
    if (synth.ensureContext) synth.ensureContext();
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

    bgm.stop();
    if (currentSong.audioSrc) {
      bgm.play(currentSong.audioSrc, 0);
    }

    gameState = 'playing';
    if (startScreen) startScreen.classList.add('hidden');
    if (pauseScreen) { pauseScreen.classList.add('hidden'); pauseScreen.classList.remove('flex'); }
    if (gameOverScreen) { gameOverScreen.classList.add('hidden'); gameOverScreen.classList.remove('flex'); }
    if (hud) hud.classList.remove('hidden');

    if (songHudLabel) songHudLabel.textContent = currentSong.title;
    updateHUD();
    updateBackgroundTint();
  }

  function togglePause() {
    if (gameState === 'playing') {
      gameState = 'paused';
      bgm.pause();
      if (pauseSongName) pauseSongName.textContent = currentSong.title;
      if (pauseScreen) { pauseScreen.classList.remove('hidden'); pauseScreen.classList.add('flex'); }
    } else if (gameState === 'paused') {
      resumeGame();
    }
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    lastFrameTime = performance.now();
    gameState = 'playing';
    bgm.resume();
    if (pauseScreen) { pauseScreen.classList.add('hidden'); pauseScreen.classList.remove('flex'); }
  }

  function backToMenu() {
    bgm.stop();
    gameState = 'menu';
    if (hud) hud.classList.add('hidden');
    if (pauseScreen) { pauseScreen.classList.add('hidden'); pauseScreen.classList.remove('flex'); }
    if (gameOverScreen) { gameOverScreen.classList.add('hidden'); gameOverScreen.classList.remove('flex'); }
    if (startScreen) startScreen.classList.remove('hidden');
    renderSongList();
  }

  function triggerGameOver(reasonText) {
    if (gameState === 'gameover') return;
    bgm.stop();
    gameState = 'gameover';
    if (synth.playMiss) synth.playMiss();

    const res = saveBestData(currentSong.id, score, awardsReached);
    const accuracy = (totalHits + totalMisses) > 0
      ? Math.round((totalHits / (totalHits + totalMisses)) * 100)
      : 100;

    if (gameOverReason) gameOverReason.textContent = reasonText;
    if (gameOverSongTitle) gameOverSongTitle.textContent = currentSong.title;
    if (finalScore) finalScore.textContent = String(score);
    if (finalAwards) finalAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-4xl', true);
    if (statBest) statBest.textContent = String(res.best.score);
    if (statMaxCombo) statMaxCombo.textContent = String(maxCombo);
    if (statAccuracy) statAccuracy.textContent = accuracy + '%';

    if (newRecordBadge) {
      if (res.isRecord && score > 0) newRecordBadge.classList.remove('hidden');
      else newRecordBadge.classList.add('hidden');
    }

    if (gameOverScreen) { gameOverScreen.classList.remove('hidden'); gameOverScreen.classList.add('flex'); }
  }

  function updateBackgroundTint() {
    if (!bgDynamic) return;
    if (lap >= 2) bgDynamic.style.filter = 'hue-rotate(28deg) saturate(1.22)';
    else if (combo >= 15) bgDynamic.style.filter = 'hue-rotate(-14deg) saturate(1.16)';
    else bgDynamic.style.filter = 'none';
  }

  function updateHUD() {
    if (scoreText) scoreText.textContent = String(score);
    const mult = combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
    if (comboBadge) {
      if (combo >= 2) {
        comboBadge.textContent = 'x' + mult + ' · COMBO ' + combo;
        comboBadge.style.opacity = '1';
      } else {
        comboBadge.style.opacity = '0';
      }
    }

    const lapDuration = Math.max(1, scheduledEndTime - (lap === 1 ? 0.95 : 0));
    const lapProgress = Math.min(1, Math.max(0, (songTime - (lap === 1 ? 0.95 : 0)) / lapDuration));
    if (progressFill) progressFill.style.width = Math.round(lapProgress * 100) + '%';

    const prevAwards = awardsReached;
    if (lap === 1) {
      if (lapProgress >= 0.95) awardsReached = Math.max(awardsReached, 3);
      else if (lapProgress >= 0.65) awardsReached = Math.max(awardsReached, 2);
      else if (lapProgress >= 0.3) awardsReached = Math.max(awardsReached, 1);
    } else {
      awardsReached = 3;
    }

    if (hudAwards && (awardsReached !== prevAwards || hudAwards.childElementCount === 0)) {
      hudAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-base', awardsReached > prevAwards);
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
    if (synth.ensureContext) synth.ensureContext();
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
        if (!currentSong.muteSynth && synth.playNote) {
          synth.playNote(candidate.noteName, candidate.durationSec);
        }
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

  if (canvas) {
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
  }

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

  if (btnPlay) btnPlay.addEventListener('click', startGame);
  if (btnPause) btnPause.addEventListener('click', togglePause);
  if (btnResume) btnResume.addEventListener('click', resumeGame);
  if (btnRestartFromPause) btnRestartFromPause.addEventListener('click', startGame);
  if (btnMenuFromPause) btnMenuFromPause.addEventListener('click', backToMenu);
  if (btnRetry) btnRetry.addEventListener('click', startGame);
  if (btnChooseSong) btnChooseSong.addEventListener('click', backToMenu);

  if (btnMute) {
    btnMute.addEventListener('click', function () {
      const nextMuted = !synth.muted;
      synth.setMuted(nextMuted);
      bgm.syncMute();
      if (iconSoundOn) iconSoundOn.classList.toggle('hidden', nextMuted);
      if (iconSoundOff) iconSoundOff.classList.toggle('hidden', !nextMuted);
    });
  }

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
    if (!ctx) return;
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

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function buildNotesFromTitle(title) {
    const seed = hashString(title);
    const scale = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5'];
    const notes = [];
    let lane = seed % 4;

    for (let i = 0; i < 32; i++) {
      const stepSeed = (seed + i * 2654435761) >>> 0;
      const move = (stepSeed % 3) === 0 ? 2 : 1;
      lane = (lane + move) % 4;
      const note = scale[(stepSeed >>> 3) % scale.length];
      const isHold = (i % 8 === 7);
      const beats = isHold ? 1.8 : ((i % 4 === 3) ? 1.25 : 1.0);
      notes.push([note, beats, lane, isHold]);
    }
    return notes;
  }

  function mergePlaylist(items) {
    if (!Array.isArray(items) || !items.length) return;
    const existingIds = new Set(SONGS.map(function (s) { return s.id; }));
    const mapped = items
      .filter(function (item) { return item && !existingIds.has(item.id); })
      .map(function (item, i) {
        const title = item.title || ('Pista ' + (i + 1));
        return {
          id: item.id || ('remote_' + i),
          title: title,
          composer: item.composer || 'Vercel',
          difficulty: item.difficulty || 'MP3',
          bpm: Number(item.bpm) || 124,
          baseSpeed: Number(item.baseSpeed) || 400,
          audioSrc: item.audioSrc,
          muteSynth: item.muteSynth !== false,
          notes: Array.isArray(item.notes) && item.notes.length
            ? item.notes
            : buildNotesFromTitle(title)
        };
      });

    if (!mapped.length) return;
    SONGS = SONGS.concat(mapped);
    if (songCountLabel) songCountLabel.textContent = SONGS.length + ' Pistas';
    renderSongList();
  }

  function loadRemotePlaylist() {
    fetch('./audio/playlist.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(mergePlaylist)
      .catch(function (err) {
        console.warn('No se pudo cargar ./audio/playlist.json:', err);
      });
  }

  resizeCanvas();
  renderSongList();
  requestAnimationFrame(gameLoop);

  if (typeof window.loadSongs === 'function') {
    window.loadSongs('./songs').then(function (loaded) {
      if (Array.isArray(loaded) && loaded.length) {
        SONGS = loaded;
        currentSong = SONGS[selectedSongIndex] || SONGS[0];
        if (songCountLabel) songCountLabel.textContent = SONGS.length + ' Pistas';
        renderSongList();
      }
      loadRemotePlaylist();
    }).catch(function () {
      renderSongList();
      loadRemotePlaylist();
    });
  } else {
    loadRemotePlaylist();
  }
})();
