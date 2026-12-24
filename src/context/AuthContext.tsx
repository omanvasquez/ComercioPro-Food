import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  StaffMember,
  StaffRole,
  Tenant,
  TenantSettings,
  TenantStatus,
  UserRole,
} from '../types';
import { DEFAULT_TENANT_SETTINGS, foodLocalDb } from '../services/localDatabase';
import { auth, db, googleProvider } from '../services/firebase';
import { nowTimestamp, toMillis, toTimestamp } from '../services/firestoreDates';
import {
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  updateDoc,
  collection,
  onSnapshot,
  query,
  where,
  getDocs,
  DocumentData,
} from 'firebase/firestore';

export const SUPERADMIN_EMAIL = 'omanjrvasquez@gmail.com';

export interface AuthUser {
  uid: string;
  email: string;
  name: string;
  photoURL?: string;
  isDemo?: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  tenant: Tenant | null;
  authLoading: boolean;
  isSuperAdmin: boolean;
  isOwner: boolean;
  isCashier: boolean;
  isWaiter: boolean;
  isKitchen: boolean;
  userRole: UserRole;
  staff: StaffMember[];
  settings: TenantSettings;
  isSubscriptionActive: boolean;
  isPendingApproval: boolean;
  needsRegistration: boolean;
  trialDaysRemaining: number;
  allTenantsForSuperadmin: Tenant[];
  loginWithGoogle: () => Promise<void>;
  loginAsDemo: (role?: UserRole) => void;
  logout: () => Promise<void>;
  registerTenant: (data: {
    name: string;
    ownerName: string;
    phone: string;
    address?: string;
    logoEmoji?: string;
  }) => Promise<void>;
  updateTenantProfile: (data: {
    name: string;
    ownerName: string;
    phone: string;
    address?: string;
    slug?: string;
  }) => Promise<{ success: boolean; message?: string }>;
  updateTenantSettings: (partial: Partial<TenantSettings>) => Promise<void>;
  updateTenantStatus: (
    tenantId: string,
    newStatus: TenantStatus,
    trialDays?: number
  ) => Promise<void>;
  addStaffMember: (
    name: string,
    email: string,
    role: StaffRole
  ) => Promise<{ success: boolean; message: string }>;
  removeStaffMember: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeTenantFromFirestore(id: string, raw: DocumentData): Tenant {
  const rawSettings = (raw.settings || {}) as Partial<TenantSettings> & {
    exchangeRateConfig?: {
      rate?: number;
      source?: string;
      manualOverride?: boolean;
      updatedAt?: unknown;
      bcvRate?: number;
      euroRate?: number;
      usdtRate?: number;
    };
  };

  const mergedSettings: TenantSettings = {
    ...DEFAULT_TENANT_SETTINGS,
    ...rawSettings,
    exchangeRateConfig: rawSettings.exchangeRateConfig
      ? {
          rate: rawSettings.exchangeRateConfig.rate ?? 95,
          source: rawSettings.exchangeRateConfig.source ?? 'DolarAPI',
          manualOverride: Boolean(rawSettings.exchangeRateConfig.manualOverride),
          updatedAt: toMillis(rawSettings.exchangeRateConfig.updatedAt),
          bcvRate: rawSettings.exchangeRateConfig.bcvRate,
          euroRate: rawSettings.exchangeRateConfig.euroRate,
          usdtRate: rawSettings.exchangeRateConfig.usdtRate,
        }
      : undefined,
  };

  return {
    id: raw.id || id,
    name: raw.name || 'Mi Local Food',
    slug: raw.slug || '',
    ownerName: raw.ownerName || 'Propietario',
    ownerEmail: raw.ownerEmail || '',
    phone: raw.phone || '',
    address: raw.address || '',
    status: (raw.status as TenantStatus) || 'pendiente',
    trialEndsAt: toMillis(raw.trialEndsAt) ?? null,
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    cashierEmails: Array.isArray(raw.cashierEmails) ? raw.cashierEmails : [],
    waiterEmails: Array.isArray(raw.waiterEmails) ? raw.waiterEmails : [],
    kitchenEmails: Array.isArray(raw.kitchenEmails) ? raw.kitchenEmails : [],
    settings: mergedSettings,
    createdAt: toMillis(raw.createdAt) || Date.now(),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function serializeSettingsForFirestore(settings: TenantSettings): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    tablesEnabled: settings.tablesEnabled,
    tablesList: settings.tablesList.slice(0, 60),
    fiadoEnabled: settings.fiadoEnabled,
    casheaEnabled: settings.casheaEnabled,
    tipEnabled: settings.tipEnabled,
    tipPercent: settings.tipPercent,
    barcodeEnabled: settings.barcodeEnabled,
    webOrdersEnabled: settings.webOrdersEnabled,
    isOpen: settings.isOpen,
    quickRemovalsDefault: settings.quickRemovalsDefault.slice(0, 40),
    deliveryZones: settings.deliveryZones.slice(0, 30),
    printKitchenCopy: settings.printKitchenCopy,
    lowMarginAlertPercent: settings.lowMarginAlertPercent,
    defaultWhatsAppMsg: settings.defaultWhatsAppMsg.slice(0, 500),
    logoEmoji: settings.logoEmoji.slice(0, 16),
    accentColor: settings.accentColor.slice(0, 20),
    paymentMethodsEnabled: settings.paymentMethodsEnabled.slice(0, 20),
    scheduleText: settings.scheduleText.slice(0, 200),
  };

  if (settings.exchangeRateConfig) {
    payload.exchangeRateConfig = {
      rate: Math.max(0.0001, settings.exchangeRateConfig.rate),
      source: (settings.exchangeRateConfig.source || 'DolarAPI').slice(0, 30),
      manualOverride: Boolean(settings.exchangeRateConfig.manualOverride),
      updatedAt: toTimestamp(settings.exchangeRateConfig.updatedAt || Date.now()),
      bcvRate: settings.exchangeRateConfig.bcvRate ?? 0,
      euroRate: settings.exchangeRateConfig.euroRate ?? 0,
      usdtRate: settings.exchangeRateConfig.usdtRate ?? 0,
    };
  }

  return payload;
}

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoRole, setDemoRole] = useState<UserRole | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [tenantsList, setTenantsList] = useState<Tenant[]>(() =>
    foodLocalDb.getTenantsRegistry()
  );
  const [currentTenant, setCurrentTenant] = useState<Tenant | null>(null);

  const saveRegistry = (list: Tenant[]) => {
    setTenantsList(list);
    foodLocalDb.saveTenantsRegistry(list);
  };

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }

    let unsubTenants: (() => void) | null = null;
    let unsubMyTenant: (() => void) | null = null;
    let unsubStaffTenant: (() => void) | null = null;

    const clearListeners = () => {
      if (unsubTenants) {
        unsubTenants();
        unsubTenants = null;
      }
      if (unsubMyTenant) {
        unsubMyTenant();
        unsubMyTenant = null;
      }
      if (unsubStaffTenant) {
        unsubStaffTenant();
        unsubStaffTenant = null;
      }
    };

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser: User | null) => {
      clearListeners();

      if (!firebaseUser || !firebaseUser.email) {
        setUser(null);
        setDemoRole(null);
        setCurrentTenant(null);
        setAuthLoading(false);
        return;
      }

      const emailRaw = firebaseUser.email;
      const emailLower = emailRaw.toLowerCase();

      setDemoRole(null);
      setUser({
        uid: firebaseUser.uid,
        email: emailRaw,
        name: firebaseUser.displayName || 'Emprendedor Food',
        photoURL: firebaseUser.photoURL || undefined,
      });

      const isAdmin = emailLower === SUPERADMIN_EMAIL.toLowerCase();

      if (isAdmin && db) {
        const firestoreDb = db;
        unsubTenants = onSnapshot(
          collection(firestoreDb, 'tenants'),
          async (snapshot) => {
            const cloudTenants: Tenant[] = [];
            snapshot.forEach((docSnap) => {
              cloudTenants.push(normalizeTenantFromFirestore(docSnap.id, docSnap.data()));
            });
            cloudTenants.sort((a, b) => b.createdAt - a.createdAt);
            saveRegistry(cloudTenants);

            const ownTenant = cloudTenants.find(
              (t) =>
                t.id === firebaseUser.uid ||
                t.ownerEmail.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase()
            );

            if (ownTenant) {
              setCurrentTenant(ownTenant);
              foodLocalDb.saveTenant(ownTenant);
            } else {
              // Auto-bootstrap del tenant principal del Superadmin en un proyecto nuevo
              const now = Date.now();
              const bootstrapTenant: Tenant = {
                id: firebaseUser.uid,
                name: 'ComercioPro Food HQ',
                slug: 'comerciopro-food',
                ownerName: firebaseUser.displayName || 'Oman Vásquez',
                ownerEmail: emailRaw,
                phone: '04124169949',
                address: 'Venezuela',
                status: 'activo',
                trialEndsAt: null,
                staff: [],
                cashierEmails: [],
                waiterEmails: [],
                kitchenEmails: [],
                settings: DEFAULT_TENANT_SETTINGS,
                createdAt: now,
                updatedAt: now,
              };

              try {
                await setDoc(doc(firestoreDb, 'tenants', firebaseUser.uid), {
                  id: bootstrapTenant.id,
                  name: bootstrapTenant.name,
                  slug: bootstrapTenant.slug,
                  ownerName: bootstrapTenant.ownerName,
                  ownerEmail: bootstrapTenant.ownerEmail,
                  phone: bootstrapTenant.phone,
                  address: bootstrapTenant.address,
                  status: 'activo',
                  trialEndsAt: null,
                  staff: [],
                  cashierEmails: [],
                  waiterEmails: [],
                  kitchenEmails: [],
                  settings: serializeSettingsForFirestore(DEFAULT_TENANT_SETTINGS),
                  createdAt: nowTimestamp(),
                  updatedAt: nowTimestamp(),
                });
                setCurrentTenant(bootstrapTenant);
                foodLocalDb.saveTenant(bootstrapTenant);
              } catch (err) {
                console.warn('[Auth] Error inicializando tenant Superadmin:', err);
                setCurrentTenant(bootstrapTenant);
              }
            }
            setAuthLoading(false);
          },
          (err) => {
            console.warn('[Auth] Error escuchando tenants (Superadmin):', err);
            const cached = foodLocalDb.getTenant();
            if (cached) setCurrentTenant(cached);
            setAuthLoading(false);
          }
        );
      } else if (db) {
        const firestoreDb = db;
        // 1. Escuchar si es dueño de tenants/{uid}
        unsubMyTenant = onSnapshot(
          doc(firestoreDb, 'tenants', firebaseUser.uid),
          async (docSnap) => {
            if (docSnap.exists()) {
              const t = normalizeTenantFromFirestore(docSnap.id, docSnap.data());
              setCurrentTenant(t);
              foodLocalDb.saveTenant(t);
              setAuthLoading(false);
              return;
            }

            // 2. Si no es dueño por UID, buscar membresía en cashierEmails / waiterEmails / kitchenEmails
            try {
              const roleFields = ['cashierEmails', 'waiterEmails', 'kitchenEmails'] as const;
              let matchedTenantId: string | null = null;
              let matchedTenant: Tenant | null = null;

              for (const field of roleFields) {
                const q = query(
                  collection(firestoreDb, 'tenants'),
                  where(field, 'array-contains', emailLower)
                );
                const snap = await getDocs(q);
                if (!snap.empty) {
                  matchedTenantId = snap.docs[0].id;
                  matchedTenant = normalizeTenantFromFirestore(
                    snap.docs[0].id,
                    snap.docs[0].data()
                  );
                  break;
                }
              }

              if (matchedTenant && matchedTenantId) {
                setCurrentTenant(matchedTenant);
                foodLocalDb.saveTenant(matchedTenant);

                if (unsubStaffTenant) unsubStaffTenant();
                unsubStaffTenant = onSnapshot(
                  doc(firestoreDb, 'tenants', matchedTenantId),
                  (staffSnap) => {
                    if (staffSnap.exists()) {
                      const live = normalizeTenantFromFirestore(staffSnap.id, staffSnap.data());
                      setCurrentTenant(live);
                      foodLocalDb.saveTenant(live);
                    }
                  }
                );
              } else {
                setCurrentTenant(null);
              }
            } catch (err) {
              console.warn('[Auth] Error buscando membresía de equipo:', err);
              setCurrentTenant(null);
            } finally {
              setAuthLoading(false);
            }
          },
          (err) => {
            console.warn('[Auth] Error leyendo tenant personal:', err);
            const cached = foodLocalDb.getTenant();
            if (
              cached &&
              (cached.ownerEmail.toLowerCase() === emailLower ||
                cached.cashierEmails.includes(emailLower) ||
                cached.waiterEmails.includes(emailLower) ||
                cached.kitchenEmails.includes(emailLower))
            ) {
              setCurrentTenant(cached);
            } else {
              setCurrentTenant(null);
            }
            setAuthLoading(false);
          }
        );
      } else {
        setAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
      clearListeners();
    };
  }, []);

  const emailLower = user?.email.toLowerCase() || '';
  const isSuperAdmin = Boolean(user && !user.isDemo && emailLower === SUPERADMIN_EMAIL.toLowerCase());

  const computedRole: UserRole = (() => {
    if (demoRole) return demoRole;
    if (isSuperAdmin) return 'owner';
    if (!currentTenant || !user) return 'owner';
    if (currentTenant.ownerEmail.toLowerCase() === emailLower) return 'owner';
    if (currentTenant.cashierEmails.map((e) => e.toLowerCase()).includes(emailLower)) {
      return 'cajero';
    }
    if (currentTenant.waiterEmails.map((e) => e.toLowerCase()).includes(emailLower)) {
      return 'mesonero';
    }
    if (currentTenant.kitchenEmails.map((e) => e.toLowerCase()).includes(emailLower)) {
      return 'cocina';
    }
    return 'owner';
  })();

  const isOwner = computedRole === 'owner';
  const isCashier = computedRole === 'cajero';
  const isWaiter = computedRole === 'mesonero';
  const isKitchen = computedRole === 'cocina';

  const staff: StaffMember[] = currentTenant?.staff || [];
  const settings: TenantSettings = {
    ...DEFAULT_TENANT_SETTINGS,
    ...(currentTenant?.settings || {}),
  };

  const needsRegistration = Boolean(user && !user.isDemo && !isSuperAdmin && !currentTenant);
  const isPendingApproval = Boolean(currentTenant && currentTenant.status === 'pendiente');

  const trialDaysRemaining = currentTenant?.trialEndsAt
    ? Math.max(0, Math.ceil((currentTenant.trialEndsAt - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const isSubscriptionActive = Boolean(
    isSuperAdmin ||
      user?.isDemo ||
      (currentTenant && currentTenant.status === 'activo') ||
      (currentTenant &&
        currentTenant.status === 'trial' &&
        (currentTenant.trialEndsAt === null ||
          currentTenant.trialEndsAt === undefined ||
          trialDaysRemaining > 0))
  );

  const loginWithGoogle = async () => {
    if (!auth || !googleProvider) {
      throw new Error('Firebase Auth no está configurado. Verifica tu archivo .env.');
    }
    await signInWithPopup(auth, googleProvider);
  };

  const loginAsDemo = (role: UserRole = 'owner') => {
    const roleLabels: Record<UserRole, string> = {
      owner: 'Dueño Demo',
      cajero: 'Cajero Demo',
      mesonero: 'Mesonero Demo',
      cocina: 'Plancha / Cocina Demo',
    };

    const now = Date.now();
    const demoTenant: Tenant = {
      id: 'demo_food_local',
      name: 'Perros & Burgers El Chama',
      slug: 'el-chama-food',
      ownerName: 'Carlos Demo',
      ownerEmail: 'demo@comerciopro-food.app',
      phone: '04124169949',
      address: 'Av. Principal, Plaza Food',
      status: 'activo',
      trialEndsAt: null,
      staff: [
        {
          id: 'st_1',
          name: 'Ana (Caja)',
          email: 'caja.demo@gmail.com',
          role: 'cajero',
          active: true,
          createdAt: now,
        },
        {
          id: 'st_2',
          name: 'Luis (Plancha)',
          email: 'cocina.demo@gmail.com',
          role: 'cocina',
          active: true,
          createdAt: now,
        },
      ],
      cashierEmails: ['caja.demo@gmail.com'],
      waiterEmails: [],
      kitchenEmails: ['cocina.demo@gmail.com'],
      settings: DEFAULT_TENANT_SETTINGS,
      createdAt: now,
      updatedAt: now,
    };

    setDemoRole(role);
    setUser({
      uid: `demo_${role}`,
      email:
        role === 'owner'
          ? 'demo@comerciopro-food.app'
          : `${role}.demo@gmail.com`,
      name: roleLabels[role],
      isDemo: true,
    });
    setCurrentTenant(demoTenant);
    foodLocalDb.saveTenant(demoTenant);
  };

  const logout = async () => {
    if (auth && !user?.isDemo) {
      await fbSignOut(auth);
    }
    setUser(null);
    setDemoRole(null);
    setCurrentTenant(null);
  };

  const registerTenant = async (data: {
    name: string;
    ownerName: string;
    phone: string;
    address?: string;
    logoEmoji?: string;
  }) => {
    if (!user || user.isDemo) return;

    const cleanName = data.name.trim();
    const cleanOwner = data.ownerName.trim();
    const cleanPhone = data.phone.trim();
    const cleanAddress = (data.address || '').trim();
    const baseSlug = sanitizeSlug(cleanName);
    const validSlug = baseSlug.length >= 3 ? baseSlug : '';

    const initialSettings: TenantSettings = {
      ...DEFAULT_TENANT_SETTINGS,
      logoEmoji: data.logoEmoji || '🍔',
    };

    const now = Date.now();
    const newTenant: Tenant = {
      id: user.uid,
      name: cleanName,
      slug: validSlug,
      ownerName: cleanOwner,
      ownerEmail: user.email,
      phone: cleanPhone,
      address: cleanAddress,
      status: 'pendiente',
      trialEndsAt: null,
      staff: [],
      cashierEmails: [],
      waiterEmails: [],
      kitchenEmails: [],
      settings: initialSettings,
      createdAt: now,
      updatedAt: now,
    };

    if (db) {
      await setDoc(doc(db, 'tenants', user.uid), {
        id: newTenant.id,
        name: newTenant.name,
        slug: newTenant.slug,
        ownerName: newTenant.ownerName,
        ownerEmail: newTenant.ownerEmail,
        phone: newTenant.phone,
        address: newTenant.address,
        status: 'pendiente',
        trialEndsAt: null,
        staff: [],
        cashierEmails: [],
        waiterEmails: [],
        kitchenEmails: [],
        settings: serializeSettingsForFirestore(initialSettings),
        createdAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      });
    }

    setCurrentTenant(newTenant);
    foodLocalDb.saveTenant(newTenant);
  };

  const updateTenantProfile = async (data: {
    name: string;
    ownerName: string;
    phone: string;
    address?: string;
    slug?: string;
  }): Promise<{ success: boolean; message?: string }> => {
    if (!currentTenant || !isOwner) {
      return { success: false, message: 'Solo el dueño puede actualizar el perfil.' };
    }

    const cleanName = data.name.trim() || currentTenant.name;
    const cleanOwner = data.ownerName.trim() || currentTenant.ownerName;
    const cleanPhone = data.phone.trim();
    const cleanAddress = (data.address ?? currentTenant.address ?? '').trim();

    let cleanSlug = currentTenant.slug || '';
    if (data.slug !== undefined) {
      const sanitized = sanitizeSlug(data.slug);
      if (data.slug.trim() !== '' && sanitized.length < 3) {
        return {
          success: false,
          message: 'El enlace corto (slug) debe tener al menos 3 letras o números.',
        };
      }
      cleanSlug = sanitized;
    }

    const updated: Tenant = {
      ...currentTenant,
      name: cleanName,
      ownerName: cleanOwner,
      phone: cleanPhone,
      address: cleanAddress,
      slug: cleanSlug,
      updatedAt: Date.now(),
    };

    setCurrentTenant(updated);
    foodLocalDb.saveTenant(updated);

    if (db && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', updated.id), {
        name: cleanName,
        ownerName: cleanOwner,
        phone: cleanPhone,
        address: cleanAddress,
        slug: cleanSlug,
        updatedAt: nowTimestamp(),
      });
    }

    return { success: true };
  };

  const updateTenantSettings = async (partial: Partial<TenantSettings>) => {
    if (!currentTenant || !isOwner) return;

    const merged: TenantSettings = {
      ...settings,
      ...partial,
    };

    const updated: Tenant = {
      ...currentTenant,
      settings: merged,
      updatedAt: Date.now(),
    };

    setCurrentTenant(updated);
    foodLocalDb.saveTenant(updated);

    if (db && !user?.isDemo) {
      try {
        await updateDoc(doc(db, 'tenants', updated.id), {
          settings: serializeSettingsForFirestore(merged),
          updatedAt: nowTimestamp(),
        });
      } catch (err) {
        console.error('[Auth] Error guardando configuración del local:', err);
      }
    }
  };

  const updateTenantStatus = async (
    tenantId: string,
    newStatus: TenantStatus,
    trialDays: number = 14
  ) => {
    if (!isSuperAdmin) return;

    const trialEndsMs =
      newStatus === 'trial' ? Date.now() + trialDays * 24 * 60 * 60 * 1000 : null;

    if (db) {
      const payload: Record<string, unknown> = {
        status: newStatus,
        updatedAt: nowTimestamp(),
      };
      if (newStatus === 'trial' && trialEndsMs) {
        payload.trialEndsAt = toTimestamp(trialEndsMs);
      } else if (newStatus === 'activo') {
        payload.trialEndsAt = null;
      }
      await updateDoc(doc(db, 'tenants', tenantId), payload);
    }

    const updatedList = tenantsList.map((t) =>
      t.id === tenantId
        ? {
            ...t,
            status: newStatus,
            trialEndsAt: newStatus === 'trial' ? trialEndsMs : newStatus === 'activo' ? null : t.trialEndsAt,
            updatedAt: Date.now(),
          }
        : t
    );
    saveRegistry(updatedList);

    if (currentTenant?.id === tenantId) {
      const found = updatedList.find((t) => t.id === tenantId);
      if (found) {
        setCurrentTenant(found);
        foodLocalDb.saveTenant(found);
      }
    }
  };

  const addStaffMember = async (
    name: string,
    email: string,
    role: StaffRole
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentTenant || !isOwner) {
      return { success: false, message: 'Solo el dueño puede gestionar el equipo.' };
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail) {
      return { success: false, message: 'Nombre y correo de Google son obligatorios.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, message: 'Ingresa un correo electrónico válido.' };
    }
    if (cleanEmail === currentTenant.ownerEmail.toLowerCase()) {
      return { success: false, message: 'El correo del dueño ya tiene control total.' };
    }
    if ((currentTenant.staff || []).some((m) => m.email.toLowerCase() === cleanEmail)) {
      return { success: false, message: 'Este correo ya está registrado en tu equipo.' };
    }

    const member: StaffMember = {
      id: 'staff_' + Date.now().toString(36),
      name: cleanName,
      email: cleanEmail,
      role,
      active: true,
      createdAt: Date.now(),
    };

    const nextStaff = [...(currentTenant.staff || []), member];
    const cashierEmails = nextStaff.filter((s) => s.active && s.role === 'cajero').map((s) => s.email);
    const waiterEmails = nextStaff.filter((s) => s.active && s.role === 'mesonero').map((s) => s.email);
    const kitchenEmails = nextStaff.filter((s) => s.active && s.role === 'cocina').map((s) => s.email);

    const updatedTenant: Tenant = {
      ...currentTenant,
      staff: nextStaff,
      cashierEmails,
      waiterEmails,
      kitchenEmails,
      updatedAt: Date.now(),
    };

    setCurrentTenant(updatedTenant);
    foodLocalDb.saveTenant(updatedTenant);

    if (db && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', updatedTenant.id), {
        staff: nextStaff,
        cashierEmails,
        waiterEmails,
        kitchenEmails,
        updatedAt: nowTimestamp(),
      });
    }

    const roleNames: Record<StaffRole, string> = {
      cajero: 'Cajero/a',
      mesonero: 'Mesonero/a',
      cocina: 'Cocina / Plancha (KDS)',
    };

    return {
      success: true,
      message: `${cleanName} agregado como ${roleNames[role]}. Ya puede ingresar con su Google.`,
    };
  };

  const removeStaffMember = async (email: string) => {
    if (!currentTenant || !isOwner) return;
    const target = email.trim().toLowerCase();

    const nextStaff = (currentTenant.staff || []).filter(
      (m) => m.email.toLowerCase() !== target
    );
    const cashierEmails = nextStaff.filter((s) => s.active && s.role === 'cajero').map((s) => s.email);
    const waiterEmails = nextStaff.filter((s) => s.active && s.role === 'mesonero').map((s) => s.email);
    const kitchenEmails = nextStaff.filter((s) => s.active && s.role === 'cocina').map((s) => s.email);

    const updatedTenant: Tenant = {
      ...currentTenant,
      staff: nextStaff,
      cashierEmails,
      waiterEmails,
      kitchenEmails,
      updatedAt: Date.now(),
    };

    setCurrentTenant(updatedTenant);
    foodLocalDb.saveTenant(updatedTenant);

    if (db && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', updatedTenant.id), {
        staff: nextStaff,
        cashierEmails,
        waiterEmails,
        kitchenEmails,
        updatedAt: nowTimestamp(),
      });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant: currentTenant,
        authLoading,
        isSuperAdmin,
        isOwner,
        isCashier,
        isWaiter,
        isKitchen,
        userRole: computedRole,
        staff,
        settings,
        isSubscriptionActive,
        isPendingApproval,
        needsRegistration,
        trialDaysRemaining,
        allTenantsForSuperadmin: tenantsList,
        loginWithGoogle,
        loginAsDemo,
        logout,
        registerTenant,
        updateTenantProfile,
        updateTenantSettings,
        updateTenantStatus,
        addStaffMember,
        removeStaffMember,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
};
