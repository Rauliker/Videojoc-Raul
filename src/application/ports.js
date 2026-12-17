export class MatchRepository {
  async listWaitingMatches() {}
  async listPublicFinishedMatches() {}
  async listFinishedMatches() {}
  async createMatch() {}
  async createPrivateMatch() {}
  async findPrivateMatch() {}
  async claimMatch() {}
  async claimPrivateMatch() {}
  async updateMatch() {}
  async finishMatch() {}
  async fetchMatch() {}
}

export class AuthRepository {
  async signUp() {}
  async signIn() {}
  async refreshSession() {}
  async getCurrentUser() {}
}

export class RealtimeGateway {
  subscribeToLobby() {}
  subscribeToMatch() {}
}
