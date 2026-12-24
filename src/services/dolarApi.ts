import { ExchangeRates } from '../types';

const STORAGE_KEY = 'comerciopro_food_rates';

const DEFAULT_RATES: ExchangeRates = {
  bcv: 95.0,
  euro: 103.0,
  usdt: 98.0,
  lastUpdated: Date.now(),
  source: 'Respaldo Local',
  manualOverride: {
    active: false,
    rate: 95.0,
  },
};

export function getStoredRates(): ExchangeRates {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved) as ExchangeRates;
    }
  } catch (e) {
    console.error('[DolarAPI] Error leyendo tasas locales:', e);
  }
  return DEFAULT_RATES;
}

export function saveStoredRates(rates: ExchangeRates): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rates));
  } catch (e) {
    console.error('[DolarAPI] Error guardando tasas locales:', e);
  }
}

export async function fetchLiveRates(currentRates: ExchangeRates): Promise<ExchangeRates> {
  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`DolarAPI status: ${res.status}`);
    const data = await res.json();
    const newBcv = Number(data.promedio || data.venta || currentRates.bcv);

    let newUsdt = currentRates.usdt;
    try {
      const resParalelo = await fetch('https://ve.dolarapi.com/v1/dolares/paralelo');
      if (resParalelo.ok) {
        const dataP = await resParalelo.json();
        if (dataP.promedio) newUsdt = Number(dataP.promedio);
      }
    } catch {
      // fallback to stored usdt
    }

    let newEuro = currentRates.euro;
    try {
      const resEuro = await fetch('https://ve.dolarapi.com/v1/euros/oficial');
      if (resEuro.ok) {
        const dataE = await resEuro.json();
        if (dataE.promedio) newEuro = Number(dataE.promedio);
      }
    } catch {
      // fallback to stored euro
    }

    const updated: ExchangeRates = {
      ...currentRates,
      bcv: newBcv,
      euro: newEuro,
      usdt: newUsdt,
      lastUpdated: Date.now(),
      source: 'DolarAPI Oficial (BCV)',
    };

    saveStoredRates(updated);
    return updated;
  } catch (err) {
    console.warn('[DolarAPI] Modo offline o sin red, usando tasa local:', err);
    return currentRates;
  }
}

export function getEffectiveRate(rates: ExchangeRates): number {
  if (rates.manualOverride.active && rates.manualOverride.rate > 0) {
    return rates.manualOverride.rate;
  }
  return rates.bcv > 0 ? rates.bcv : 1;
}

export function convertUSDToVES(amountUSD: number, rate: number): number {
  return Math.round(amountUSD * rate * 100) / 100;
}

export function convertVESToUSD(amountVES: number, rate: number): number {
  if (rate <= 0) return 0;
  return Math.round((amountVES / rate) * 100) / 100;
}
