import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { demoSupabase, isDemoAccountEmail, loadDemoSession } from './demoSupabase';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const hasRealCredentials = Boolean(supabaseUrl && supabaseAnonKey);
const realSupabase: SupabaseClient | null = hasRealCredentials
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Retorna true quando a aplicação está rodando em modo demonstração
 * (sem credenciais do Supabase ou com uma sessão demo ativa).
 */
export function isDemoModeActive(): boolean {
  return !realSupabase || loadDemoSession() !== null;
}

export const isDemoMode = !realSupabase;

function getClient(): any {
  return isDemoModeActive() ? demoSupabase : realSupabase;
}

const clientProxy = {
  from(table: string) {
    return getClient().from(table);
  },

  storage: {
    from(bucket: string) {
      return getClient().storage.from(bucket);
    },
  },

  auth: {
    async getSession() {
      const demoSession = loadDemoSession();
      if (demoSession || !realSupabase) {
        return demoSupabase.auth.getSession();
      }
      return realSupabase.auth.getSession();
    },

    async signInWithPassword(credentials: { email: string; password: string }) {
      if (!realSupabase || isDemoAccountEmail(credentials.email)) {
        return demoSupabase.auth.signInWithPassword(credentials);
      }
      return realSupabase.auth.signInWithPassword(credentials);
    },

    async signUp(params: any) {
      return getClient().auth.signUp(params);
    },

    async signOut() {
      if (loadDemoSession() || !realSupabase) {
        return demoSupabase.auth.signOut();
      }
      return realSupabase.auth.signOut();
    },

    async updateUser(attrs: any) {
      return getClient().auth.updateUser(attrs);
    },

    onAuthStateChange(callback: any) {
      if (!realSupabase) {
        return demoSupabase.auth.onAuthStateChange(callback);
      }
      const demoSub = demoSupabase.auth.onAuthStateChange(callback);
      const realSub = realSupabase.auth.onAuthStateChange(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              demoSub.data.subscription.unsubscribe();
              realSub.data.subscription.unsubscribe();
            },
          },
        },
      };
    },
  },
};

export const supabase = clientProxy as unknown as SupabaseClient;
