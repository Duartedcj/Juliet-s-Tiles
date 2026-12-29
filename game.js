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
    isPausedByUser: false,
    pausedAt: 0,
    onEndedCallback: null,
    play(src, startSec) {
      if (!src) return;
      this.isPausedByUser = false;
      this.pausedAt = 0;
      if (this.currentSrc !== src) {
        this.audio.src = src;
        this.currentSrc = src;
      }
      this.audio.loop = false;
      this.audio.muted = Boolean(synth.muted);
      const targetTime = Math.max(0, startSec || 0);
      const startNow = () => {
        try {
          if (Math.abs(this.audio.currentTime - targetTime) > 0.25) {
            this.audio.currentTime = targetTime;
          }
        } catch (e) {}
        this.audio.play().catch(function () {});
      };
      if (this.audio.readyState >= 1) startNow();
      else this.audio.addEventListener('loadedmetadata', startNow, { once: true });
    },
    pause() {
      this.isPausedByUser = true;
      try { this.pausedAt = this.audio.currentTime || 0; } catch (e) {}
      this.audio.pause();
    },
    resume() {
      if (!this.currentSrc) return;
      this.isPausedByUser = false;
      this.audio.muted = Boolean(synth.muted);
      const resumeAt = this.pausedAt;
      const playNow = () => {
        try {
          if (resumeAt > 0 && Math.abs(this.audio.currentTime - resumeAt) > 0.4) {
            this.audio.currentTime = resumeAt;
          }
        } catch (e) {}
        this.audio.play().catch(function () {});
      };
      if (this.audio.readyState >= 1) playNow();
      else this.audio.addEventListener('loadedmetadata', playNow, { once: true });
    },
    stop() {
      this.isPausedByUser = false;
      this.pausedAt = 0;
      this.audio.pause();
      try { this.audio.currentTime = 0; } catch (e) {}
    },
    syncMute() {
      this.audio.muted = Boolean(synth.muted);
    }
  };

  let SONGS = [];

  const STAR_INTERVAL_SEC = 40;
  const FREEZE_BEFORE_SEC = 2.0;
  const FREEZE_AFTER_SEC = 2.0;
  const MAX_LIVES = 3;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  const hud = document.getElementById('hud');
  const scoreText = document.getElementById('scoreText');
  const comboBadge = document.getElementById('comboBadge');
  const progressFill = document.getElementById('progressFill');
  const songHudLabel = document.getElementById('songHudLabel');
  const hudAwards = document.getElementById('hudAwards');
  const livesBar = document.getElementById('livesBar');
  const rankBanner = document.getElementById('rankBanner');
  const rankBannerTitle = document.getElementById('rankBannerTitle');
  const rankBannerSub = document.getElementById('rankBannerSub');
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
  const KEY_TO_LANE = { d: 0, f: 1, j: 2, k: 3 };

  let selectedSongIndex = 0;
  let width = 400;
  let height = 700;
  let laneWidth = 100;
  let hitLineY = 560;

  let gameState = 'menu';
  let currentSong = null;
  let tiles = [];
  let heartPickups = [];
  let nextHeartSpawnTime = 12;
  let particles = [];
  let energyRings = [];
  let floatingTexts = [];
  let starFlares = [];
  let flareTimer = 0;
  let bolts = [];
  let boltTimer = 0;
  let lavaPhase = 0;
  let sweepPhase = 0;
  let lavaBlend = 0;
  let rainbowBlend = 0;
  let ambientMotes = [];
  let laneFlash = [0, 0, 0, 0];
  let laneError = null;

  const activePointers = new Map();
  const activeKeys = new Map();

  let lives = MAX_LIVES;
  let invulnTimer = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let totalHits = 0;
  let totalMisses = 0;
  let liveRamp = 1;
  let songTime = 0;
  let scrollTime = 0;
  let scheduledEndTime = 0;
  let awardsReached = 0;
  let masteryReached = false;
  let announcedMilestone = 0;
  let isBlocksFrozen = false;
  let nextTileId = 1;
  let lastFrameTime = performance.now();
  let bannerTimeout = null;

  bgm.audio.addEventListener('ended', function () {
    if (gameState === 'playing') {
      triggerGameOver('¡Canción completada!');
    }
  });

  function initAmbientMotes() {
    ambientMotes = [];
    for (let i = 0; i < 28; i++) {
      ambientMotes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 3.5,
        vy: 0.04 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2
      });
    }
  }
  initAmbientMotes();

  function getBestData(songId) {
    try {
      const raw = window.localStorage.getItem('magictiles_best_' + songId);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        score: Number(parsed.score) || 0,
        awards: Number(parsed.awards) || 0,
        mastery: Boolean(parsed.mastery)
      };
    } catch (e) {
      return { score: 0, awards: 0, mastery: false };
    }
  }

  function saveBestData(songId, newScore, newAwards, isMastery) {
    const prev = getBestData(songId);
    const isRecord = newScore > prev.score;
    const best = {
      score: Math.max(prev.score, newScore),
      awards: Math.max(prev.awards, newAwards),
      mastery: Boolean(prev.mastery || isMastery)
    };
    try {
      window.localStorage.setItem('magictiles_best_' + songId, JSON.stringify(best));
    } catch (e) {}
    return { isRecord: isRecord, best: best };
  }

  function renderAwardsHTML(awardsCount, sizeClass, animate, isMastery) {
    const cls = sizeClass || 'text-2xl';
    const animCls = animate ? ' pop-in' : '';
    if (isMastery) {
      return '<span class="' + cls + ' mastery-star inline-block' + animCls + '" title="Maestría Épica">★</span>';
    }
    const filledStars = Math.max(0, Math.min(3, Number(awardsCount) || 0));
    return [0, 1, 2].map(function (i) {
      return i < filledStars
        ? '<span class="' + cls + ' text-yellow-300 drop-shadow-[0_0_10px_rgba(253,224,71,0.95)]' + animCls + '">★</span>'
        : '<span class="' + cls + ' text-white/35">★</span>';
    }).join('');
  }

  function renderLivesHUD() {
    if (!livesBar) return;
    let html = '';
    for (let i = 0; i < MAX_LIVES; i++) {
      const alive = i < lives;
      const cls = alive ? 'heart-slot is-alive' : 'heart-slot is-stone';
      const fillGrad = alive ? 'url(#heartAliveGrad)' : 'url(#heartStoneGrad)';
      const strokeCol = alive ? '#ffffff' : '#64748b';
      html +=
        '<div class="' + cls + '">' +
          '<svg viewBox="0 0 64 60">' +
            '<defs>' +
              '<linearGradient id="heartAliveGrad" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#ff85b3"/>' +
                '<stop offset="50%" stop-color="#ec4899"/>' +
                '<stop offset="100%" stop-color="#9d174d"/>' +
              '</linearGradient>' +
              '<linearGradient id="heartStoneGrad" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#6b7280"/>' +
                '<stop offset="55%" stop-color="#3f3f46"/>' +
                '<stop offset="100%" stop-color="#18181b"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<path d="M32 54 C32 54 6 37 6 19 C6 10 13 4 21 4 C26.5 4 30.5 7 32 11 C33.5 7 37.5 4 43 4 C51 4 58 10 58 19 C58 37 32 54 32 54 Z" fill="' + fillGrad + '" stroke="' + strokeCol + '" stroke-width="3.2" stroke-linejoin="round"/>' +
            (alive
              ? '<ellipse cx="21" cy="17" rx="5.5" ry="3.5" transform="rotate(-25 21 17)" fill="rgba(255,255,255,0.65)"/>'
              : '<path d="M32 12 L28 25 L35 33 L30 49" fill="none" stroke="#09090b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>') +
          '</svg>' +
        '</div>';
    }
    livesBar.innerHTML = html;
  }

  function showRankBanner(title, sub, isMastery) {
    if (!rankBanner || !rankBannerTitle || !rankBannerSub) return;
    rankBannerTitle.textContent = title;
    rankBannerSub.textContent = sub || 'ASCENSO DE RITMO';
    rankBanner.classList.remove('is-active', 'is-mastery');
    void rankBanner.offsetWidth;
    rankBanner.classList.add('is-active');
    if (isMastery) rankBanner.classList.add('is-mastery');

    if (bannerTimeout) clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(function () {
      rankBanner.classList.remove('is-active', 'is-mastery');
    }, 2450);
  }

  function triggerMilestoneFlash() {
    const flash = document.createElement('div');
    flash.className = 'milestone-flash';
    document.body.appendChild(flash);
    setTimeout(function () { flash.remove(); }, 650);
  }

  function renderSongIconHTML(song) {
    const src = song.coverSrc || song.iconSrc || '';
    if (!src) {
      return '<div class="w-11 h-11 rounded-2xl bg-white/20 border border-white/40 flex items-center justify-center text-lg shrink-0">♫</div>';
    }
    const safeSrc = String(src).replace(/"/g, '&quot;');
    return (
      '<div class="w-11 h-11 rounded-2xl bg-white/20 border border-white/40 overflow-hidden flex items-center justify-center shrink-0 relative">' +
        '<img src="' + safeSrc + '" alt="' + String(song.title || '').replace(/"/g, '&quot;') + '" class="w-full h-full object-cover" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';" />' +
        '<span class="hidden w-full h-full items-center justify-center text-lg">♫</span>' +
      '</div>'
    );
  }

  function renderSongList() {
    if (!songListEl) return;
    songListEl.innerHTML = '';

    if (!SONGS.length) {
      songListEl.innerHTML = '<div class="text-center text-sm text-white/85 py-6">No hay canciones en playlist.json</div>';
      if (btnPlay) btnPlay.disabled = true;
      return;
    }

    if (btnPlay) btnPlay.disabled = false;

    SONGS.forEach(function (song, idx) {
      const best = getBestData(song.id);
      const isSelected = idx === selectedSongIndex;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'song-card w-full text-left rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer' + (isSelected ? ' selected' : '');
      card.innerHTML =
        '<div class="flex items-center gap-3 min-w-0">' +
          renderSongIconHTML(song) +
          '<div class="min-w-0">' +
            '<div class="flex items-center gap-2">' +
              '<span class="font-extrabold text-white text-base truncate">' + song.title + '</span>' +
              '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white shrink-0">' + (best.mastery ? 'MAESTRÍA' : song.difficulty) + '</span>' +
            '</div>' +
            '<div class="text-xs text-white/85 truncate">' + song.composer + ' · ' + song.bpm + ' BPM</div>' +
          '</div>' +
        '</div>' +
        '<div class="text-right shrink-0 flex flex-col items-end gap-0.5">' +
          '<div class="leading-none tracking-wider">' + renderAwardsHTML(best.awards, 'text-2xl', false, best.mastery) + '</div>' +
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

  function buildSongTilesForDuration(targetDurationSec) {
    if (!currentSong) return;
    const secPerBeat = 60 / currentSong.bpm;
    const speed = currentSong.baseSpeed;
    let t = 0.95;
    let loopCount = 0;

    while (t < targetDurationSec && loopCount < 60) {
      loopCount++;
      for (let i = 0; i < currentSong.notes.length; i++) {
        const n = currentSong.notes[i];
        const noteName = n[0];
        const beats = n[1];
        const lane = n[2];
        const isHold = Boolean(n[3]);
        const durationSec = beats * secPerBeat;
        const tileHeight = isHold
          ? Math.max(150, durationSec * speed * 0.92)
          : Math.max(116, Math.min(156, height * 0.20));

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
          holdProgress: 0,
          holdStartRatio: 0,
          holdEndRatio: 0
        });
        t += durationSec;
        if (t >= targetDurationSec) break;
      }
    }
    scheduledEndTime = t;
  }

  function startGame() {
    if (!SONGS.length) return;
    if (synth.ensureContext) synth.ensureContext();
    resizeCanvas();

    currentSong = SONGS[selectedSongIndex] || SONGS[0];
    tiles = [];
    heartPickups = [];
    nextHeartSpawnTime = 12;
    particles = [];
    energyRings = [];
    floatingTexts = [];
    starFlares = [];
    flareTimer = 0;
    bolts = [];
    boltTimer = 0;
    lavaPhase = 0;
    sweepPhase = 0;
    lavaBlend = 0;
    rainbowBlend = 0;
    laneFlash = [0, 0, 0, 0];
    laneError = null;
    activePointers.clear();
    activeKeys.clear();

    lives = MAX_LIVES;
    invulnTimer = 0;
    score = 0;
    combo = 0;
    maxCombo = 0;
    totalHits = 0;
    totalMisses = 0;
    liveRamp = 1;
    awardsReached = 0;
    masteryReached = false;
    announcedMilestone = 0;
    isBlocksFrozen = false;
    songTime = 0;
    scrollTime = 0;
    scheduledEndTime = 180;
    nextTileId = 1;
    lastFrameTime = performance.now();

    buildSongTilesForDuration(180);

    bgm.stop();
    if (currentSong.audioSrc) {
      bgm.play(currentSong.audioSrc, 0);
      const onMeta = function () {
        const dur = bgm.audio.duration;
        if (isFinite(dur) && dur > 10) {
          scheduledEndTime = dur;
          tiles = [];
          nextTileId = 1;
          buildSongTilesForDuration(Math.max(15, dur - 1.5));
        }
      };
      if (bgm.audio.readyState >= 1) onMeta();
      else bgm.audio.addEventListener('loadedmetadata', onMeta, { once: true });
    }

    gameState = 'playing';
    if (startScreen) startScreen.classList.add('hidden');
    if (pauseScreen) { pauseScreen.classList.add('hidden'); pauseScreen.classList.remove('flex'); }
    if (gameOverScreen) { gameOverScreen.classList.add('hidden'); gameOverScreen.classList.remove('flex'); }
    if (hud) hud.classList.remove('hidden');

    if (songHudLabel) songHudLabel.textContent = currentSong.title;
    renderLivesHUD();
    updateHUD();
    updateAtmosphere();
  }

  function togglePause() {
    if (gameState === 'playing') {
      gameState = 'paused';
      bgm.pause();
      if (pauseSongName && currentSong) pauseSongName.textContent = currentSong.title;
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
    if (bgDynamic) {
      bgDynamic.classList.remove('tier-0', 'tier-1', 'tier-2', 'tier-3', 'tier-mastery');
      bgDynamic.classList.add('tier-0');
      bgDynamic.style.filter = 'none';
    }
    if (hud) hud.classList.add('hidden');
    if (pauseScreen) { pauseScreen.classList.add('hidden'); pauseScreen.classList.remove('flex'); }
    if (gameOverScreen) { gameOverScreen.classList.add('hidden'); gameOverScreen.classList.remove('flex'); }
    if (startScreen) startScreen.classList.remove('hidden');
    renderSongList();
  }

  function loseLife(reasonText, lane, fxX, fxY) {
    if (gameState !== 'playing' || invulnTimer > 0) return;
    invulnTimer = 0.45;
    lives = Math.max(0, lives - 1);
    combo = 0;
    totalMisses++;
    if (typeof lane === 'number') laneError = { lane: lane, timer: 0.65 };
    if (synth.playMiss) synth.playMiss();
    renderLivesHUD();
    updateHUD();

    const x = typeof fxX === 'number' ? fxX : (typeof lane === 'number' ? lane * laneWidth + laneWidth / 2 : width / 2);
    const y = typeof fxY === 'number' ? fxY : hitLineY - 40;

    if (lives <= 0) {
      triggerGameOver(reasonText || 'Sin vidas');
    } else {
      spawnFloatingText(x, y, '¡-1 VIDA!', '#fb7185');
    }
  }

  function triggerGameOver(reasonText) {
    if (gameState === 'gameover' || !currentSong) return;
    bgm.stop();
    gameState = 'gameover';
    if (synth.playMiss && reasonText !== '¡Canción completada!') synth.playMiss();

    const res = saveBestData(currentSong.id, score, awardsReached, masteryReached);
    const accuracy = (totalHits + totalMisses) > 0
      ? Math.round((totalHits / (totalHits + totalMisses)) * 100)
      : 100;

    if (gameOverReason) gameOverReason.textContent = masteryReached && reasonText === '¡Canción completada!' ? '¡MAESTRÍA ÉPICA!' : reasonText;
    if (gameOverSongTitle) gameOverSongTitle.textContent = currentSong.title;
    if (finalScore) finalScore.textContent = String(score);
    if (finalAwards) finalAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-4xl', true, masteryReached);
    if (statBest) statBest.textContent = String(res.best.score);
    if (statMaxCombo) statMaxCombo.textContent = String(maxCombo);
    if (statAccuracy) statAccuracy.textContent = accuracy + '%';

    if (newRecordBadge) {
      if (res.isRecord && score > 0) newRecordBadge.classList.remove('hidden');
      else newRecordBadge.classList.add('hidden');
    }

    if (gameOverScreen) { gameOverScreen.classList.remove('hidden'); gameOverScreen.classList.add('flex'); }
  }

  function updateAtmosphere() {
    if (!bgDynamic) return;
    bgDynamic.style.filter = masteryReached ? 'saturate(1.75) brightness(1.16) hue-rotate(25deg)' : '';
    bgDynamic.classList.remove('tier-0', 'tier-1', 'tier-2', 'tier-3', 'tier-mastery');
    if (masteryReached) bgDynamic.classList.add('tier-mastery');
    else bgDynamic.classList.add('tier-' + Math.max(0, Math.min(3, awardsReached)));
  }

  function spawnLightningBolt() {
    const startX = width * (0.12 + Math.random() * 0.76);
    const segments = [];
    const branches = [];
    let x = startX;
    let y = 0;
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      y += height / steps;
      x += (Math.random() - 0.5) * 88;
      const clampedX = Math.max(10, Math.min(width - 10, x));
      segments.push({ x: clampedX, y: y });
      if (Math.random() < 0.35) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        branches.push({
          x0: clampedX,
          y0: y,
          x1: Math.max(6, Math.min(width - 6, clampedX + dir * (40 + Math.random() * 55))),
          y1: Math.min(height, y + 35 + Math.random() * 55)
        });
      }
    }
    bolts.push({
      startX: startX,
      segments: segments,
      branches: branches,
      life: 0.38,
      maxLife: 0.38
    });
  }

  function spawnStarFlare(burst) {
    const count = burst ? 12 : 1;
    const palette = ['#ffffff', '#fde047', '#00f5d4', '#ff2a85', '#c084fc', '#60a5fa'];
    for (let i = 0; i < count; i++) {
      starFlares.push({
        x: width * (0.06 + Math.random() * 0.88),
        y: height * (0.06 + Math.random() * 0.84),
        outerR: (burst ? 48 : 34) + Math.random() * (burst ? 58 : 42),
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 3.2,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: burst ? 0.95 : 0.72,
        maxLife: burst ? 0.95 : 0.72
      });
    }
  }

  function checkMilestoneFreezeWindow() {
    const nextMilestone = Math.max(1, Math.floor(songTime / STAR_INTERVAL_SEC) + 1);
    const milestoneSec = nextMilestone * STAR_INTERVAL_SEC;
    const prevMilestoneSec = (nextMilestone - 1) * STAR_INTERVAL_SEC;

    const nearNext = (milestoneSec - songTime) <= FREEZE_BEFORE_SEC && (milestoneSec - songTime) > 0;
    const inAfterWindow = prevMilestoneSec > 0 && (songTime - prevMilestoneSec) <= FREEZE_AFTER_SEC;

    isBlocksFrozen = nearNext || inAfterWindow;

    if (songTime >= milestoneSec && announcedMilestone < nextMilestone) {
      announcedMilestone = nextMilestone;
      const prevAwards = awardsReached;
      const prevMastery = masteryReached;

      if (nextMilestone >= 4) {
        awardsReached = 3;
        masteryReached = true;
      } else {
        awardsReached = Math.max(0, Math.min(3, nextMilestone));
      }

      const leveledUp = (awardsReached > prevAwards) || (!prevMastery && masteryReached);
      if (leveledUp) {
        triggerMilestoneFlash();
        updateAtmosphere();
        showRankBanner(
          masteryReached ? '✦ MAESTRÍA ÉPICA ✦' : ('★ ' + awardsReached + (awardsReached === 1 ? ' ESTRELLA' : ' ESTRELLAS') + ' ★'),
          masteryReached ? 'ARCOÍRIS Y ESTRELLAS DESATADAS' : (awardsReached === 3 ? 'NÚCLEO DE LAVA' : 'VELOCIDAD EN AUMENTO'),
          masteryReached
        );
        spawnEnergyRing(width / 2, height * 0.45, masteryReached ? '#ffffff' : '#fde047');
        if (masteryReached) {
          spawnStarFlare(true);
        } else if (awardsReached === 3) {
          spawnLightningBolt();
          spawnLightningBolt();
        }
      }
      if (hudAwards) {
        hudAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-base', leveledUp, masteryReached);
      }
    }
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

    const cycleProgress = (songTime % STAR_INTERVAL_SEC) / STAR_INTERVAL_SEC;
    if (progressFill) progressFill.style.width = Math.round(cycleProgress * 100) + '%';

    if (hudAwards && hudAwards.childElementCount === 0) {
      hudAwards.innerHTML = renderAwardsHTML(awardsReached, 'text-base', false, masteryReached);
    }
  }

  function spawnEnergyRing(x, y, color) {
    energyRings.push({ x, y, radius: 12, maxRadius: 112, alpha: 0.98, color, life: 0.46 });
  }

  function spawnParticles(x, y, color, count) {
    const total = count || 14;
    const palette = masteryReached
      ? ['#ff2a85', '#ffbe0b', '#00f5d4', '#3a86ff', '#c77dff', '#ffffff']
      : [color, '#ffffff', '#f472b6', '#ec4899', '#d946ef'];
    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 95 + Math.random() * 240;
      const shapeRoll = Math.random();
      particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 50,
        size: 3.5 + Math.random() * 4.5,
        alpha: 1,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: shapeRoll < 0.4 ? 'star' : (shapeRoll < 0.72 ? 'diamond' : 'orb'),
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.68
      });
    }
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, alpha: 1, life: 0.72 });
  }

  function getTileBounds(tile) {
    const effectiveSpeed = tile.speed * liveRamp;
    const bottomY = hitLineY + (scrollTime - tile.hitTime) * effectiveSpeed;
    const topY = bottomY - tile.height;
    const x = tile.lane * laneWidth;
    return { x, topY, bottomY, width: laneWidth, height: tile.height };
  }

  function computeCenterPrecision(tile, b, touchY) {
    const centerY = (b.topY + b.bottomY) * 0.5;
    const halfH = Math.max(24, b.height * 0.5);
    const refY = typeof touchY === 'number' ? touchY : hitLineY;
    const normDist = Math.min(1, Math.abs(refY - centerY) / halfH);
    return 1 - normDist;
  }

  function evaluateHit(tile, fxX, fxY) {
    const b = getTileBounds(tile);
    const mult = combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
    const cx = typeof fxX === 'number' ? fxX : (tile.lane * laneWidth + laneWidth / 2);
    const cy = typeof fxY === 'number' ? fxY : (b.topY + b.bottomY) * 0.5;

    if (tile.isHold) {
      const startPrec = computeCenterPrecision(tile, b, cy);
      tile.holdStartRatio = startPrec;
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      totalHits++;
      const basePts = startPrec >= 0.68 ? 6 : (startPrec >= 0.36 ? 4 : 2);
      score += basePts * mult;
      spawnEnergyRing(cx, cy, startPrec >= 0.68 ? '#fde047' : '#f472b6');
      spawnParticles(cx, cy, '#ffffff', 16);
      spawnFloatingText(cx, cy - 22, startPrec >= 0.68 ? '¡CENTRO x2!' : '¡SOSTÉN!', '#fde047');
      updateHUD();
      return;
    }

    const prec = computeCenterPrecision(tile, b, cy);
    let label = '¡Bien!';
    let color = '#ec4899';
    let pts = 2;
    let boostMult = 1;

    if (prec >= 0.68) {
      label = '¡Excelente! x2';
      color = '#fde047';
      pts = 4;
      boostMult = 2;
    } else if (prec >= 0.36) {
      label = '¡Genial!';
      color = '#e879f9';
      pts = 3;
    }

    combo++;
    if (combo > maxCombo) maxCombo = combo;
    totalHits++;
    score += pts * mult * boostMult;

    spawnEnergyRing(cx, cy, color);
    spawnEnergyRing(cx, cy, '#ffffff');
    spawnParticles(cx, cy, color, boostMult === 2 ? 24 : 14);
    spawnFloatingText(cx, cy - 22, label, color);
    updateHUD();
  }

  function finalizeHold(tile, completedFull, fxX, fxY) {
    if (!tile || tile.state !== 'holding') return;
    tile.state = 'hit';
    const mult = combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
    const b = getTileBounds(tile);
    const endY = typeof fxY === 'number' ? fxY : b.bottomY;
    const endPrec = computeCenterPrecision(tile, b, endY);
    tile.holdEndRatio = endPrec;
    const avgPrec = (tile.holdStartRatio + endPrec) * 0.5;
    const cx = typeof fxX === 'number' ? fxX : (tile.lane * laneWidth + laneWidth / 2);
    const cy = Math.max(80, Math.min(height - 60, endY));

    if (completedFull && avgPrec >= 0.62) {
      score += 10 * mult * 2;
      spawnFloatingText(cx, cy - 26, '¡LARGO EXCELENTE! x2', '#fde047');
      spawnParticles(cx, cy, '#fde047', 22);
    } else if (completedFull || avgPrec >= 0.35) {
      score += 6 * mult;
      spawnFloatingText(cx, cy - 24, '¡Buen cierre!', '#f472b6');
      spawnParticles(cx, cy, '#f472b6', 14);
    } else {
      score += 2 * mult;
      spawnFloatingText(cx, cy - 22, '¡Bien!', '#e879f9');
    }
    updateHUD();
  }

  function handleLanePress(lane, sourceId, isPointer, touchX, touchY) {
    if (gameState !== 'playing' || !currentSong) return;
    if (synth.ensureContext) synth.ensureContext();
    laneFlash[lane] = 1;

    const fxX = typeof touchX === 'number' ? touchX : (lane * laneWidth + laneWidth / 2);
    const fxY = typeof touchY === 'number' ? touchY : hitLineY;

    for (let i = heartPickups.length - 1; i >= 0; i--) {
      const h = heartPickups[i];
      if (h.lane === lane && Math.abs(h.y - fxY) < 120) {
        if (lives < MAX_LIVES) {
          lives++;
          renderLivesHUD();
          spawnFloatingText(fxX, fxY - 26, '+1 VIDA ♥', '#ff85b3');
        } else {
          score += 1000;
          updateHUD();
          spawnFloatingText(fxX, fxY - 26, '+1000 PTS!', '#fde047');
        }
        spawnEnergyRing(fxX, fxY, '#ff4d8d');
        spawnParticles(fxX, fxY, '#ff4d8d', 26);
        heartPickups.splice(i, 1);
        return;
      }
    }

    let candidate = null;
    let bestScore = Infinity;

    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.state !== 'pending' || t.lane !== lane) continue;
      const b = getTileBounds(t);
      if (b.bottomY < -60 || b.topY > height + 60) continue;

      const inside = (typeof touchY === 'number') && (touchY >= b.topY - 24 && touchY <= b.bottomY + 24);
      const centerDist = Math.abs(((b.topY + b.bottomY) * 0.5) - fxY);
      const rank = inside ? centerDist * 0.25 : centerDist + 400;
      if (rank < bestScore) {
        bestScore = rank;
        candidate = t;
      }
    }

    if (candidate) {
      if (!currentSong.muteSynth && synth.playNote) {
        synth.playNote(candidate.noteName, candidate.durationSec);
      }
      if (candidate.isHold) {
        candidate.state = 'holding';
        if (isPointer) activePointers.set(sourceId, { lane, tile: candidate, x: fxX, y: fxY });
        else activeKeys.set(lane, { tile: candidate, x: fxX, y: fxY });
      } else {
        candidate.state = 'hit';
      }
      evaluateHit(candidate, fxX, fxY);
      return;
    }

    if (isBlocksFrozen) return;
    loseLife('Sin vidas', lane, fxX, fxY);
  }

  function handleLaneRelease(sourceId, lane, isPointer, touchX, touchY) {
    const entry = isPointer ? activePointers.get(sourceId) : activeKeys.get(lane);
    if (entry && entry.tile && entry.tile.state === 'holding') {
      const rx = typeof touchX === 'number' ? touchX : entry.x;
      const ry = typeof touchY === 'number' ? touchY : entry.y;
      finalizeHold(entry.tile, entry.tile.holdProgress >= 0.85, rx, ry);
    }
    if (isPointer) activePointers.delete(sourceId);
    else activeKeys.delete(lane);
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const lane = Math.max(0, Math.min(LANE_COUNT - 1, Math.floor(x / laneWidth)));
      handleLanePress(lane, e.pointerId, true, x, y);
    });

    canvas.addEventListener('pointerup', function (e) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const entry = activePointers.get(e.pointerId);
      if (entry) handleLaneRelease(e.pointerId, entry.lane, true, x, y);
    });

    canvas.addEventListener('pointercancel', function (e) {
      const entry = activePointers.get(e.pointerId);
      if (entry) handleLaneRelease(e.pointerId, entry.lane, true, entry.x, entry.y);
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
      handleLanePress(lane, 'key_' + lane, false, lane * laneWidth + laneWidth / 2, hitLineY);
    }
  });

  window.addEventListener('keyup', function (e) {
    const key = (e.key || '').toLowerCase();
    if (Object.prototype.hasOwnProperty.call(KEY_TO_LANE, key)) {
      const lane = KEY_TO_LANE[key];
      handleLaneRelease('key_' + lane, lane, false, lane * laneWidth + laneWidth / 2, hitLineY);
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

    for (let i = 0; i < ambientMotes.length; i++) {
      const m = ambientMotes[i];
      m.y -= m.vy * dt * (awardsReached >= 3 ? 1.8 : 1);
      m.phase += dt * 3;
      if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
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
      r.life -= dt; r.alpha = Math.max(0, r.life / 0.46);
      if (r.life <= 0) energyRings.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 58 * dt; ft.life -= dt; ft.alpha = Math.max(0, ft.life / 0.72);
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    for (let i = starFlares.length - 1; i >= 0; i--) {
      const sf = starFlares[i];
      sf.rot += sf.vRot * dt;
      sf.life -= dt;
      if (sf.life <= 0) starFlares.splice(i, 1);
    }

    for (let i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }

    if (gameState !== 'playing') return;

    // Sincronizar tiempo con el audio cuando esté disponible
    if (currentSong && currentSong.audioSrc && bgm.audio.readyState >= 1 && !bgm.audio.paused && isFinite(bgm.audio.currentTime)) {
      songTime = Math.max(songTime, bgm.audio.currentTime);
    } else {
      songTime += dt;
    }

    lavaPhase += dt * (masteryReached ? 3.2 : (awardsReached >= 3 ? 2.2 : 1.0));
    sweepPhase += dt * (0.28 + awardsReached * 0.10);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

    const targetLava = awardsReached >= 3 && !masteryReached ? 1 : 0;
    const targetRainbow = masteryReached ? 1 : 0;
    lavaBlend += (targetLava - lavaBlend) * Math.min(1, dt * 1.8);
    rainbowBlend += (targetRainbow - rainbowBlend) * Math.min(1, dt * 2.2);

    checkMilestoneFreezeWindow();

    if (masteryReached) {
      flareTimer -= dt;
      if (flareTimer <= 0) {
        spawnStarFlare(false);
        flareTimer = 0.28 + Math.random() * 0.35;
      }
    } else if (awardsReached >= 3) {
      boltTimer -= dt;
      if (boltTimer <= 0) {
        spawnLightningBolt();
        boltTimer = 1.4 + Math.random() * 1.2;
      }
    }

    // Si la canción no trae audio o ya superó su duración programada, cerrar partida
    if ((!currentSong || !currentSong.audioSrc) && songTime >= scheduledEndTime) {
      triggerGameOver('¡Canción completada!');
      return;
    }

    if (isBlocksFrozen) {
      updateHUD();
      return;
    }

    scrollTime += dt;

    const starBonus = awardsReached * 0.08 + (masteryReached ? 0.12 : 0);
    liveRamp = Math.min(1.65, 1 + starBonus + Math.min(0.14, (songTime / 180) * 0.14));

    if (scrollTime >= nextHeartSpawnTime) {
      heartPickups.push({
        lane: Math.floor(Math.random() * LANE_COUNT),
        y: -80,
        speed: (currentSong ? currentSong.baseSpeed : 340) * liveRamp * 0.85,
        phase: Math.random() * Math.PI * 2
      });
      nextHeartSpawnTime = scrollTime + 14 + Math.random() * 12;
    }

    for (let i = heartPickups.length - 1; i >= 0; i--) {
      const h = heartPickups[i];
      h.y += h.speed * dt;
      h.phase += dt * 5.5;
      if (h.y > height + 110) heartPickups.splice(i, 1);
    }

    let pendingLeft = 0;
    for (let i = tiles.length - 1; i >= 0; i--) {
      const t = tiles[i];
      const b = getTileBounds(t);

      if (t.state === 'holding') {
        t.holdProgress = Math.min(1, t.holdProgress + dt / Math.max(0.18, t.durationSec * 0.85));
        if (Math.random() < 0.35) {
          score += 1;
          spawnParticles(t.lane * laneWidth + laneWidth / 2, Math.min(height - 40, b.bottomY), '#f472b6', 1);
        }
        if (t.holdProgress >= 1) finalizeHold(t, true, t.lane * laneWidth + laneWidth / 2, b.bottomY);
      }

      if (t.state === 'pending' && b.topY > height + 6) {
        t.state = 'missed';
        loseLife('Nota perdida', t.lane, t.lane * laneWidth + laneWidth / 2, height - 60);
        if (gameState === 'gameover') return;
      }

      if (t.state === 'pending' || t.state === 'holding') pendingLeft++;
      if (b.topY > height + 180) tiles.splice(i, 1);
    }

    if (songTime >= scheduledEndTime - 0.5 && pendingLeft === 0 && (!currentSong.audioSrc || bgm.audio.ended)) {
      triggerGameOver('¡Canción completada!');
      return;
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

  function drawHeartShape(cx, cy, size) {
    const s = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.88);
    ctx.bezierCurveTo(cx - s * 1.45, cy + s * 0.15, cx - s * 1.25, cy - s * 1.05, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx + s * 1.25, cy - s * 1.05, cx + s * 1.45, cy + s * 0.15, cx, cy + s * 0.88);
    ctx.closePath();
  }

  function render() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    if (rainbowBlend > 0.01) {
      const shift = (lavaPhase * 0.25) % 1;
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, 'hsla(' + ((shift * 360) % 360) + ', 100%, 58%, ' + (0.62 * rainbowBlend) + ')');
      grad.addColorStop(0.25, 'hsla(' + ((shift * 360 + 90) % 360) + ', 100%, 58%, ' + (0.50 * rainbowBlend) + ')');
      grad.addColorStop(0.5, 'hsla(' + ((shift * 360 + 180) % 360) + ', 100%, 60%, ' + (0.58 * rainbowBlend) + ')');
      grad.addColorStop(0.75, 'hsla(' + ((shift * 360 + 270) % 360) + ', 100%, 58%, ' + (0.50 * rainbowBlend) + ')');
      grad.addColorStop(1, 'hsla(' + ((shift * 360 + 330) % 360) + ', 100%, 58%, ' + (0.66 * rainbowBlend) + ')');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const radial = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.72);
      radial.addColorStop(0, 'rgba(255,255,255,' + (0.34 * rainbowBlend) + ')');
      radial.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
    }

    if (lavaBlend > 0.01) {
      const darkGrad = ctx.createLinearGradient(0, 0, 0, height);
      darkGrad.addColorStop(0, 'rgba(9, 6, 16, ' + (0.76 * lavaBlend) + ')');
      darkGrad.addColorStop(0.62, 'rgba(46, 10, 14, ' + (0.82 * lavaBlend) + ')');
      darkGrad.addColorStop(1, 'rgba(138, 24, 12, ' + (0.92 * lavaBlend) + ')');
      ctx.fillStyle = darkGrad;
      ctx.fillRect(0, 0, width, height);

      const pulse = 0.5 + 0.5 * Math.sin(lavaPhase * 2.4);
      const lavaH = (98 + pulse * 28) * lavaBlend;
      const lavaGrad = ctx.createLinearGradient(0, height - lavaH, 0, height);
      lavaGrad.addColorStop(0, 'rgba(255, 85, 0, 0)');
      lavaGrad.addColorStop(0.45, 'rgba(255, 69, 0, ' + (0.64 * lavaBlend) + ')');
      lavaGrad.addColorStop(1, 'rgba(255, 220, 75, ' + (0.92 * lavaBlend) + ')');
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(0, height - lavaH, width, lavaH);
    }

    const sweepX = ((sweepPhase % 1.4) - 0.2) * width;
    const sweepGrad = ctx.createLinearGradient(sweepX - 90, 0, sweepX + 90, height);
    sweepGrad.addColorStop(0, 'rgba(255,255,255,0)');
    sweepGrad.addColorStop(0.5, 'rgba(255,255,255,' + (0.11 + awardsReached * 0.03) + ')');
    sweepGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < ambientMotes.length; i++) {
      const m = ambientMotes[i];
      const alpha = 0.22 + 0.35 * Math.sin(m.phase);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
      ctx.beginPath();
      ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const energyBoost = (combo >= 10 || awardsReached >= 2) ? 1.28 : 1;

    for (let i = 0; i < LANE_COUNT; i++) {
      const x = i * laneWidth;

      if (i % 2 === 1) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.08)';
        ctx.fillRect(x, 0, laneWidth, height);
      }

      if (laneFlash[i] > 0) {
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, 'rgba(244, 114, 182, ' + (0.14 * laneFlash[i]) + ')');
        g.addColorStop(0.55, 'rgba(236, 72, 153, ' + (0.32 * laneFlash[i] * energyBoost) + ')');
        g.addColorStop(1, 'rgba(255, 255, 255, ' + (0.58 * laneFlash[i]) + ')');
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

    // Destellos de luz muy fuertes en forma de estrellas (Maestría Épica)
    for (let i = 0; i < starFlares.length; i++) {
      const sf = starFlares[i];
      const alpha = Math.max(0, sf.life / sf.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sf.x, sf.y);
      ctx.rotate(sf.rot);
      ctx.shadowColor = sf.color;
      ctx.shadowBlur = 44;
      ctx.fillStyle = sf.color;
      drawStar(0, 0, 4, sf.outerR * (0.7 + 0.3 * alpha), sf.outerR * 0.14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      drawStar(0, 0, 4, sf.outerR * 0.36, sf.outerR * 0.08);
      ctx.fill();
      ctx.restore();
    }

    // Rayos solo antes de Maestría Épica
    if (!masteryReached) {
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        const alpha = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#e879f9';
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 24;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(b.startX, 0);
        for (let s = 0; s < b.segments.length; s++) ctx.lineTo(b.segments[s].x, b.segments[s].y);
        ctx.stroke();
        ctx.shadowBlur = 8;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(b.startX, 0);
        for (let s = 0; s < b.segments.length; s++) ctx.lineTo(b.segments[s].x, b.segments[s].y);
        ctx.stroke();
        for (let br = 0; br < b.branches.length; br++) {
          const branch = b.branches[br];
          ctx.beginPath();
          ctx.moveTo(branch.x0, branch.y0);
          ctx.lineTo(branch.x1, branch.y1);
          ctx.stroke();
        }
        ctx.restore();
      }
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
      ctx.strokeStyle = isBlocksFrozen ? '#fde047' : pal.rim;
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

    for (let i = 0; i < heartPickups.length; i++) {
      const h = heartPickups[i];
      const cx = h.lane * laneWidth + laneWidth / 2;
      const boxW = Math.max(54, laneWidth - 14);
      const boxH = 114;
      const boxX = cx - boxW / 2;
      const boxY = h.y - boxH / 2 + Math.sin(h.phase) * 4;

      ctx.save();
      drawRoundedRect(boxX, boxY, boxW, boxH, 18);
      const gHeart = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
      gHeart.addColorStop(0, '#ff9ec4');
      gHeart.addColorStop(0.5, '#ff2a85');
      gHeart.addColorStop(1, '#9d174d');
      ctx.fillStyle = gHeart;
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 24;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      drawHeartShape(cx, boxY + boxH * 0.5, Math.min(boxW * 0.72, 64));
      const hGrad = ctx.createLinearGradient(cx, boxY + 18, cx, boxY + boxH - 18);
      hGrad.addColorStop(0, '#fff0f6');
      hGrad.addColorStop(1, '#ffe066');
      ctx.fillStyle = hGrad;
      ctx.fill();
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
    ctx.font = '900 20px Inter, sans-serif';
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 4;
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

  function applyPlaylist(items) {
    if (!Array.isArray(items) || !items.length) {
      SONGS = [];
      currentSong = null;
      if (songCountLabel) songCountLabel.textContent = '0 Pistas';
      renderSongList();
      return;
    }

    SONGS = items.map(function (item, i) {
      const title = item.title || ('Pista ' + (i + 1));
      return {
        id: item.id || ('remote_' + i),
        title: title,
        composer: item.composer || 'Playlist',
        difficulty: item.difficulty || 'MP3',
        bpm: Number(item.bpm) || 124,
        baseSpeed: Number(item.baseSpeed) || 400,
        audioSrc: item.audioSrc,
        coverSrc: item.coverSrc || item.iconSrc || '',
        muteSynth: item.muteSynth !== false,
        notes: Array.isArray(item.notes) && item.notes.length
          ? item.notes
          : buildNotesFromTitle(title)
      };
    });

    if (selectedSongIndex >= SONGS.length) selectedSongIndex = 0;
    currentSong = SONGS[selectedSongIndex];
    if (songCountLabel) {
      songCountLabel.textContent = SONGS.length + (SONGS.length === 1 ? ' Pista' : ' Pistas');
    }
    renderSongList();
  }

  function loadRemotePlaylist() {
    fetch('./audio/playlist.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(applyPlaylist)
      .catch(function (err) {
        console.warn('No se pudo cargar ./audio/playlist.json:', err);
        applyPlaylist([]);
      });
  }

  resizeCanvas();
  renderSongList();
  requestAnimationFrame(gameLoop);
  loadRemotePlaylist();
})();
