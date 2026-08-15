import * as vscode from 'vscode';
import type { Weather } from '../protocol';

const GEO_KEY = 'brandMyStudio.weather.coordinates';
const CACHE_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 5_000;

interface Coordinates {
  city: string;
  label: string;
  latitude: number;
  longitude: number;
}

interface Cached {
  at: number;
  city: string;
  weather: Weather;
}

/**
 * Météo par Open-Meteo — sans clé d'API, sans compte.
 *
 * Tout se passe **côté extension** : le webview n'a pas de `connect-src`, il ne
 * peut faire aucun appel réseau, et c'est voulu. Le géocodage de la ville n'a
 * lieu qu'une fois, les coordonnées sont ensuite gardées en `globalState`.
 *
 * Rien ici n'est bloquant : hors ligne, service en panne ou ville inconnue
 * rendent `null`, la carte affiche un état neutre et le reste de la page part
 * sans attendre.
 */
export class WeatherService {
  private cache: Cached | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {}

  async fetch(city: string): Promise<Weather | null> {
    const wanted = city.trim();
    if (!wanted) {
      return null;
    }

    if (this.cache && this.cache.city === wanted && Date.now() - this.cache.at < CACHE_MS) {
      return this.cache.weather;
    }

    try {
      const coordinates = await this.coordinates(wanted);
      if (!coordinates) {
        return null;
      }

      const weather = await currentWeather(coordinates);
      if (weather) {
        this.cache = { at: Date.now(), city: wanted, weather };
      }
      return weather;
    } catch {
      // Jamais d'erreur remontée à l'utilisateur pour une carte météo.
      return null;
    }
  }

  private async coordinates(city: string): Promise<Coordinates | null> {
    const stored = this.context.globalState.get<Coordinates>(GEO_KEY);
    if (stored && stored.city === city) {
      return stored;
    }

    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', city);
    url.searchParams.set('count', '1');
    url.searchParams.set('language', 'fr');
    url.searchParams.set('format', 'json');

    const payload = await getJson(url);
    const first = Array.isArray(payload?.results) ? payload.results[0] : undefined;
    if (!first || typeof first.latitude !== 'number' || typeof first.longitude !== 'number') {
      return null;
    }

    const coordinates: Coordinates = {
      city,
      label: typeof first.name === 'string' ? first.name : city,
      latitude: first.latitude,
      longitude: first.longitude,
    };
    await this.context.globalState.update(GEO_KEY, coordinates);
    return coordinates;
  }
}

async function currentWeather(place: Coordinates): Promise<Weather | null> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(place.latitude));
  url.searchParams.set('longitude', String(place.longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code'
  );

  const payload = await getJson(url);
  const current = payload?.current;
  if (!current || typeof current.temperature_2m !== 'number') {
    return null;
  }

  const code = typeof current.weather_code === 'number' ? current.weather_code : -1;
  const description = describe(code);

  return {
    city: place.label,
    temperature: String(Math.round(current.temperature_2m)),
    condition: description.label,
    icon: `${description.icon}.svg`,
    humidity:
      typeof current.relative_humidity_2m === 'number'
        ? `Humidité ${Math.round(current.relative_humidity_2m)} %`
        : null,
    wind:
      typeof current.wind_speed_10m === 'number'
        ? `Vent ${Math.round(current.wind_speed_10m)} km/h`
        : null,
  };
}

/** `AbortSignal.timeout` : une requête météo ne doit jamais pendre. */
async function getJson(url: URL): Promise<any> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Codes WMO d'Open-Meteo. Les libellés sont volontairement courts : la carte
 * est étroite et le texte ne doit pas passer à la ligne.
 */
function describe(code: number): { label: string; icon: string } {
  if (code === 0) return { label: 'Ciel dégagé', icon: 'weather-sun' };
  if (code <= 2) return { label: 'Peu nuageux', icon: 'weather-cloud-sun' };
  if (code === 3) return { label: 'Couvert', icon: 'weather-cloud' };
  if (code <= 48) return { label: 'Brouillard', icon: 'weather-fog' };
  if (code <= 57) return { label: 'Bruine', icon: 'weather-rain' };
  if (code <= 67) return { label: 'Pluie', icon: 'weather-rain' };
  if (code <= 77) return { label: 'Neige', icon: 'weather-snow' };
  if (code <= 82) return { label: 'Averses', icon: 'weather-rain' };
  if (code <= 86) return { label: 'Averses de neige', icon: 'weather-snow' };
  if (code <= 99) return { label: 'Orage', icon: 'weather-storm' };
  return { label: 'Non disponible', icon: 'weather-cloud' };
}
