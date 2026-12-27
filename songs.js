const FALLBACK_SONGS = [
  {
    id: 'twinkle-star',
    title: 'Estrellita',
    difficulty: 'Fácil',
    baseSpeed: 285,
    bpm: 108,
    notes: [
      [0, 0.4, 0, 60], [0, 0.9, 0, 60], [2, 1.4, 0, 67], [2, 1.9, 0, 67],
      [3, 2.4, 0, 69], [3, 2.9, 0, 69], [2, 3.4, 0.6, 67]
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
