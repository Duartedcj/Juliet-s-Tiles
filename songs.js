const FALLBACK_SONGS = [
  {
    id: 'ode-to-joy',
    title: 'Oda a la Alegría',
    difficulty: 'Fácil',
    baseSpeed: 300,
    bpm: 116,
    notes: [
      [0, 0.4, 0, 64], [1, 0.9, 0, 64], [2, 1.4, 0, 65], [3, 1.9, 0, 67],
      [3, 2.4, 0, 67], [2, 2.9, 0, 65], [1, 3.4, 0, 64], [0, 3.9, 0, 62],
      [0, 4.4, 0, 60], [1, 4.9, 0, 60], [2, 5.4, 0, 62], [3, 5.9, 0, 64],
      [3, 6.4, 0.65, 64], [2, 7.2, 0.45, 62], [2, 7.8, 0.75, 62]
    ]
  },
  {
    id: 'fur-elise',
    title: 'Para Elisa',
    difficulty: 'Media',
    baseSpeed: 355,
    bpm: 128,
    notes: [
      [3, 0.4, 0, 76], [2, 0.72, 0, 75], [3, 1.04, 0, 76], [2, 1.36, 0, 75],
      [3, 1.68, 0, 76], [1, 2.0, 0, 71], [2, 2.34, 0, 74], [1, 2.68, 0, 72],
      [0, 3.02, 0.65, 69]
    ]
  },
  {
    id: 'canon-d',
    title: 'Canon en Re',
    difficulty: 'Difícil',
    baseSpeed: 395,
    bpm: 136,
    notes: [
      [0, 0.4, 0.4, 74], [1, 0.9, 0.4, 69], [2, 1.4, 0.4, 71], [3, 1.9, 0.4, 66],
      [0, 2.4, 0.4, 67], [1, 2.9, 0.4, 62], [2, 3.4, 0.4, 67], [3, 3.9, 0.4, 69]
    ]
  }
];

async function loadSongsFromFolder(basePath = './songs') {
  try {
    const res = await fetch(`${basePath}/manifest.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error('manifest not found');
    const data = await res.json();
    const files = Array.isArray(data.songs) ? data.songs : [];
    const loaded = [];
    for (const file of files) {
      const songRes = await fetch(`${basePath}/${file}`, { cache: 'no-store' });
      if (songRes.ok) loaded.push(await songRes.json());
    }
    return loaded.length ? loaded : FALLBACK_SONGS;
  } catch (e) {
    return FALLBACK_SONGS;
  }
}
