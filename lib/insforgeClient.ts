import { createClient } from '@insforge/sdk';

export const insforge = createClient({
  baseUrl: (process.env.INSFORGE_URL || process.env.NEXT_PUBLIC_INSFORGE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)!,
  anonKey: (process.env.INSFORGE_ANON_KEY || process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
});
