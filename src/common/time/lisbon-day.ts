const formatter = new Intl.DateTimeFormat('pt-PT', {
  timeZone: 'Europe/Lisbon',
});

export function lisbonDay(date = new Date()) {
  return formatter.format(date);
}

/** Em Lisboa, a meia-noite corresponde às 23:00 UTC no verão e às 00:00 UTC no inverno. */
export function nextLisbonMidnight(now: Date) {
  const midnight = new Date(now);
  midnight.setUTCHours(24, 0, 0, 0);
  const summerMidnight = new Date(midnight.getTime() - 3_600_000);
  if (lisbonDay(midnight) === lisbonDay(summerMidnight)) {
    if (summerMidnight > now) return summerMidnight;
    // A data local já mudou; procura a meia-noite seguinte.
    return nextLisbonMidnight(midnight);
  }
  return midnight;
}
