(function (global) {
  'use strict';

  const FALLBACK_SONGS = [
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

  async function loadSongs(basePath) {
    const folder = basePath || './songs';
    try {
      const res = await fetch(`${folder}/manifest.json`, { cache: 'no-store' });
      if (!res.ok) throw new Error('manifest not found');
      const manifest = await res.json();
      const files = Array.isArray(manifest.songs) ? manifest.songs : [];
      const loaded = [];
      for (const file of files) {
        const sRes = await fetch(`${folder}/${file}`, { cache: 'no-store' });
        if (sRes.ok) loaded.push(await sRes.json());
      }
      return loaded.length ? loaded : FALLBACK_SONGS;
    } catch (e) {
      return FALLBACK_SONGS;
    }
  }

  global.FALLBACK_SONGS = FALLBACK_SONGS;
  global.loadSongs = loadSongs;
})(window);
