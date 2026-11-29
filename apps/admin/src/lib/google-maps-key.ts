const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? 'https://api.archerexecutivecar.com/api/v1'
    : 'http://localhost:8000/api/v1');

export type GoogleMapsPublicConfig = {
  browserKey: string | null;
  countryCodes: string[];
};

let cachedConfig: GoogleMapsPublicConfig | undefined;

export async function resolveGoogleMapsConfig(): Promise<GoogleMapsPublicConfig> {
  if (cachedConfig !== undefined) return cachedConfig;

  const fallbackKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || null;

  try {
    const res = await fetch(`${API_BASE}/integrations/public`, {
      headers: { Accept: 'application/json' },
    });
    const json = await res.json().catch(() => null);
    const data = json?.data;
    cachedConfig = {
      browserKey: (data?.google_maps_browser_key as string) || fallbackKey,
      countryCodes: Array.isArray(data?.google_maps_country_codes) && data.google_maps_country_codes.length > 0
        ? data.google_maps_country_codes
        : ['us'],
    };
  } catch {
    cachedConfig = { browserKey: fallbackKey, countryCodes: ['us'] };
  }

  return cachedConfig;
}

export async function resolveGoogleMapsBrowserKey(): Promise<string | null> {
  const cfg = await resolveGoogleMapsConfig();
  return cfg.browserKey;
}