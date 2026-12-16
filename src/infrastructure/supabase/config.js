/** Configuración pública de Supabase inyectada por Vite en tiempo de compilación. */
export const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
export const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Evita tratar los valores de ejemplo como una configuración utilizable. */
export function isConfigured() {
  return Boolean(url && key && !url.includes("YOUR_PROJECT") && !key.includes("YOUR_SUPABASE"));
}
