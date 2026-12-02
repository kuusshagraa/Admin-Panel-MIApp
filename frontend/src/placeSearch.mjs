const ignoredWords = new Set(["of", "the", "and", "for", "no"]);

export function normalizePlaceQuery(value) {
  return String(value).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/\bh\s+(\d+)\b/g, "hostel $1")
    .replace(/\bhostel\s+no\s+/g, "hostel ");
}

// Bounded Damerau-Levenshtein handles transpositions and missing/extra letters.
function editDistance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previousPrevious;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let minimum = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], previousPrevious[j - 2] + 1);
      }
      minimum = Math.min(minimum, row[j]);
    }
    if (minimum > limit) return limit + 1;
    previousPrevious = previous;
    previous = row;
  }
  return previous[b.length];
}

export function createPlaceSearch(places) {
  // Normalize/index once. Keypresses use this small local index, with no API calls.
  const index = places.map((place) => {
    const name = normalizePlaceQuery(place.name);
    const words = name.split(" ");
    const acronym = words.filter((word) => !ignoredWords.has(word)).map((word) => word[0]).join("");
    const aliases = [normalizePlaceQuery(place.short || ""), acronym].filter(Boolean);
    if (/\bsac\b/.test(name)) aliases.push(name.replace(/\bsac\b/, "student activity centre"),
      name.replace(/\bsac\b/, "student activity center"));
    return { place, name, aliases, words: [...new Set([name, ...aliases].flatMap((alias) => alias.split(" ")))],
      numbers: new Set(name.match(/\b\d+\b/g) || []) };
  });
  const cache = new Map();
  return (value, limit = 8) => {
    const query = normalizePlaceQuery(value).slice(0, 100);
    if (!query) return [];
    limit = Math.max(1, Math.min(20, limit));
    const key = `${query}:${limit}`;
    if (cache.has(key)) return cache.get(key);
    const terms = [...new Set(query.split(" "))];
    const numbers = terms.filter((term) => /^\d+$/.test(term));
    const ranked = [];
    for (const entry of index) {
      // Hostel 1 must not match Hostel 11; numbers are never typo-corrected.
      if (numbers.some((number) => !entry.numbers.has(number))) continue;
      let score;
      if (entry.name === query) score = 1000;
      else if (entry.aliases.includes(query)) score = 950;
      else if (entry.name.startsWith(query)) score = 850;
      else if (entry.aliases.some((alias) => alias.startsWith(query))) score = 800;
      else if (entry.name.includes(query)) score = 700;
      else {
        let cost = 0;
        for (const term of terms) {
          if (entry.words.includes(term)) continue;
          if (entry.words.some((word) => word.startsWith(term))) { cost += 1; continue; }
          if (term.length >= 3 && entry.words.some((word) => word.includes(term))) { cost += 3; continue; }
          const tolerance = term.length >= 7 ? 2 : term.length >= 4 ? 1 : 0;
          if (!tolerance || /^\d+$/.test(term)) { cost = Infinity; break; }
          const distance = Math.min(...entry.words.filter((word) => !/\d/.test(word))
            .map((word) => editDistance(term, word, tolerance)));
          if (distance > tolerance) { cost = Infinity; break; }
          cost += 5 + distance;
        }
        if (!Number.isFinite(cost)) continue;
        score = 600 - cost * 20;
      }
      ranked.push({ ...entry, score });
    }
    ranked.sort((a, b) => b.score - a.score || a.name.length - b.name.length ||
      a.name.localeCompare(b.name, "en", { numeric: true }) || a.place.id.localeCompare(b.place.id));
    const matches = ranked.slice(0, limit).map((entry) => entry.place);
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(key, matches);
    return matches;
  };
}
