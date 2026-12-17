export async function createMatchUseCase(repository, { match, roomCode, token }) {
  return roomCode
    ? repository.createPrivateMatch(match, roomCode, token)
    : repository.createMatch(match, token);
}

export async function joinMatchUseCase(repository, { id, preloadedRow, roomCode, state, token, playerId }) {
  if (preloadedRow?.visibility === "private") {
    return repository.claimPrivateMatch(id, state, token, playerId, roomCode);
  }
  return repository.claimMatch(id, state, token, playerId);
}
