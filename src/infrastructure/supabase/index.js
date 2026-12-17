/**
 * Fachada del adaptador de Supabase para que la capa de aplicación no dependa
 * de cómo se separan internamente HTTP y Realtime.
 */
export { isConfigured } from "./config.js";
export {
  signUp,
  signIn,
  refreshSession,
  getCurrentUser,
  listWaitingMatches,
  listPublicFinishedMatches,
  listFinishedMatches,
  createMatch,
  createPrivateMatch,
  findPrivateMatch,
  claimPrivateMatch,
  updateMatch,
  claimMatch,
  finishMatch,
  fetchMatch
} from "./http.js";
export { createPrivateRoomCode } from "./room-code.js";
export { subscribeToLobby, subscribeToMatch } from "./realtime.js";
