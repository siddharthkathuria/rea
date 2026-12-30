export async function forecast({ place, day = 0 }, fetcher = fetch) {
  const get = async (url) => {
    const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok)
      throw new Error(`Weather service answered ${response.status}`);
    return response.json();
  };
  const found = await get(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`,
  );
  const spot = found.results?.[0];
  if (!spot) return { say: `I couldn't find ${place} on my map.` };
  const data = await get(
    `https://api.open-meteo.com/v1/forecast?latitude=${spot.latitude}&longitude=${spot.longitude}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`,
  );
  const high = Math.round(data.daily.temperature_2m_max[day]);
  const low = Math.round(data.daily.temperature_2m_min[day]);
  const rain = data.daily.precipitation_probability_max[day];
  const mood =
    rain >= 60
      ? "Take an umbrella."
      : rain >= 30
        ? "Might drizzle."
        : "Good walking weather.";
  return {
    say: `${spot.name} ${day ? "tomorrow" : "today"}: ${low} to ${high}°, ${rain}% chance of rain. ${mood}`,
  };
}
