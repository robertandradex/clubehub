import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://esezaegpndqamuouzkji.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVzZXphZWdwbmRxYW11b3V6a2ppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwOTQ0MDgsImV4cCI6MjA5NTY3MDQwOH0.LPX1rEXtFppsDkfqzTo1lb51dLDjYuvVQzW6ad4OzKs';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
