import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

interface Expositor {
  id: string;
  nome: string;
  device_id: string;
}

type UserRole = 'superadmin' | 'admin' | 'cliente' | string | null;

interface AdminStore {
  /** Currently selected expositor ID. `null` means "all machines" (Visão Geral). */
  selectedExpositorId: string | null;
  setSelectedExpositorId: (id: string | null) => void;

  /** Cached list of expositores fetched once and shared across modules. */
  expositores: Expositor[];
  setExpositores: (list: Expositor[]) => void;

  /** Re-fetches expositores from Supabase and updates the store. */
  refreshExpositores: () => Promise<void>;

  /** Role of the currently logged-in user (from profiles table). */
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;

  /** The expositor_id linked to the logged-in user (from profiles table). */
  userExpositorId: string | null;
  setUserExpositorId: (id: string | null) => void;
}

export const useAdminStore = create<AdminStore>((set) => ({
  selectedExpositorId: null,
  setSelectedExpositorId: (id) => set({ selectedExpositorId: id }),

  expositores: [],
  setExpositores: (list) => set({ expositores: list }),

  refreshExpositores: async () => {
    try {
      const { data, error } = await supabase
        .from('expositores')
        .select('id, nome, device_id')
        .order('nome');

      if (error) throw error;
      set({ expositores: data || [] });
    } catch (error) {
      console.error('Erro ao atualizar expositores:', error);
    }
  },

  userRole: null,
  setUserRole: (role) => set({ userRole: role }),

  userExpositorId: null,
  setUserExpositorId: (id) => set({ userExpositorId: id }),
}));
