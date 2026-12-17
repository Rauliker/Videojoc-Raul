export const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
export const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export function isConfigured() {
  return Boolean(url && key && !url.includes("YOUR_PROJECT") && !key.includes("YOUR_SUPABASE"));
}
