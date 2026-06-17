import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error(
    'VITE_SUPABASE_URL não definida. Crie um arquivo .env na raiz do projeto com essa variável.'
  );
}

if (!supabaseAnonKey) {
  throw new Error(
    'VITE_SUPABASE_ANON_KEY não definida. Crie um arquivo .env na raiz do projeto com essa variável.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
