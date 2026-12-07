import type { SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../supabaseClient.js';

export const isSupabaseFrontendConfigured: boolean = isSupabaseConfigured;
export const supabaseClient: SupabaseClient | null = supabase as SupabaseClient | null;
export { supabase };
