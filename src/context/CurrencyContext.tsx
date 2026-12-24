import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { ExchangeRates } from '../types';
import {
  getStoredRates,
  saveStoredRates,
  fetchLiveRates,
  getEffectiveRate,
  convertUSDToVES,
  convertVESToUSD,
} from '../services/dolarApi';
import { useAuth } from './AuthContext';

interface CurrencyContextType {
  rates: ExchangeRates;
  effectiveRate: number;
  isOverride: boolean;
  isLoading: boolean;
  refreshRates: () => Promise<void>;
  setManualOverride: (active: boolean, customRate?: number) => void;
  toVES: (usd: number) => number;
  toUSD: (ves: number) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, isOwner, updateTenantSettings } = useAuth();
  const [rates, setRates] = useState<ExchangeRates>(() => getStoredRates());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const ratesRef = useRef<ExchangeRates>(rates);

  useEffect(() => {
    ratesRef.current = rates;
  }, [rates]);

  // Si el tenant tiene configuración de tasa manual guardada en la nube, sincronizarla a los dispositivos del equipo
  useEffect(() => {
    const cloudCfg = tenant?.settings?.exchangeRateConfig;
    if (!cloudCfg || !cloudCfg.rate) return;

    setRates((prev) => {
      const next: ExchangeRates = {
        ...prev,
        bcv: cloudCfg.bcvRate || prev.bcv,
        euro: cloudCfg.euroRate || prev.euro,
        usdt: cloudCfg.usdtRate || prev.usdt,
        manualOverride: {
          active: Boolean(cloudCfg.manualOverride),
          rate: cloudCfg.manualOverride ? cloudCfg.rate : prev.manualOverride.rate,
        },
      };
      ratesRef.current = next;
      saveStoredRates(next);
      return next;
    });
  }, [
    tenant?.settings?.exchangeRateConfig?.rate,
    tenant?.settings?.exchangeRateConfig?.manualOverride,
  ]);

  const syncRateToTenant = useCallback(
    (nextRates: ExchangeRates) => {
      if (!isOwner || !tenant) return;
      const applied = getEffectiveRate(nextRates);
      updateTenantSettings({
        exchangeRateConfig: {
          rate: applied,
          source: nextRates.manualOverride.active ? 'Manual' : nextRates.source,
          manualOverride: nextRates.manualOverride.active,
          updatedAt: Date.now(),
          bcvRate: nextRates.bcv,
          euroRate: nextRates.euro,
          usdtRate: nextRates.usdt,
        },
      }).catch(() => {});
    },
    [isOwner, tenant, updateTenantSettings]
  );

  const refreshRates = useCallback(async () => {
    setIsLoading(true);
    try {
      const fetched = await fetchLiveRates(ratesRef.current);
      setRates((prev) => {
        const merged: ExchangeRates = {
          ...prev,
          bcv: fetched.bcv,
          euro: fetched.euro,
          usdt: fetched.usdt,
          lastUpdated: fetched.lastUpdated,
          source: fetched.source,
          manualOverride: prev.manualOverride,
        };
        ratesRef.current = merged;
        saveStoredRates(merged);
        return merged;
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshRates();
    const interval = setInterval(refreshRates, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [refreshRates]);

  const setManualOverride = (active: boolean, customRate?: number) => {
    setRates((prev) => {
      const updated: ExchangeRates = {
        ...prev,
        manualOverride: {
          active,
          rate: customRate !== undefined && customRate > 0 ? customRate : prev.manualOverride.rate || prev.bcv,
        },
      };
      ratesRef.current = updated;
      saveStoredRates(updated);
      syncRateToTenant(updated);
      return updated;
    });
  };

  const effectiveRate = getEffectiveRate(rates);

  const toVES = (usd: number) => convertUSDToVES(usd, effectiveRate);
  const toUSD = (ves: number) => convertVESToUSD(ves, effectiveRate);

  return (
    <CurrencyContext.Provider
      value={{
        rates,
        effectiveRate,
        isOverride: rates.manualOverride.active,
        isLoading,
        refreshRates,
        setManualOverride,
        toVES,
        toUSD,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency debe usarse dentro de CurrencyProvider');
  return ctx;
};
