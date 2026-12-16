/** Genera una clave aleatoria de 60 bits sin caracteres ambiguos. */
export function createPrivateRoomCode() {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(12);
  if (!globalThis.crypto?.getRandomValues) throw new Error("Este navegador no permite generar códigos seguros.");
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => alphabet[byte & 31]).join("");
}

/** Envía solo el resumen SHA-256 del código, nunca el código en claro. */
export async function hashPrivateRoomCode(code) {
  if (!globalThis.crypto?.subtle || !globalThis.TextEncoder) {
    throw new Error("Este navegador no permite proteger el código de la partida.");
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
