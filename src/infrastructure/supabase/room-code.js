/** Genera una clave aleatoria de 60 bits sin caracteres ambiguos. */
export function createPrivateRoomCode() {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(12);
  if (!globalThis.crypto?.getRandomValues) throw new Error("Este navegador no permite generar códigos seguros.");
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => alphabet[byte & 31]).join("");
}
