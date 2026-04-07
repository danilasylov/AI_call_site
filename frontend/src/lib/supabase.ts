import { createClient } from "@supabase/supabase-js";

// Для фронтенда мы используем публичные ключи (анон)
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
