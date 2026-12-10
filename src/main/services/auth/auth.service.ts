import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Database } from 'better-sqlite3'
import DatabaseService from '../../db/database'
import type { AuthResult, AuthStatus } from '../../../shared/auth'

const scrypt = promisify(scryptCallback)

type Account = { username: string; salt: string; password_hash: string }

export class AuthService {
  private authenticated = false
  private failedAttempts = 0
  private blockedUntil = 0
  private sessionGeneration = 0

  constructor(private readonly db: Database = DatabaseService.getInstance().db) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS local_account (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        username TEXT NOT NULL,
        salt TEXT NOT NULL,
        password_hash TEXT NOT NULL
      )
    `)
  }

  private account(): Account | undefined {
    return this.db
      .prepare('SELECT username, salt, password_hash FROM local_account WHERE id = 1')
      .get() as Account | undefined
  }

  status(): AuthStatus {
    const account = this.account()
    return {
      registered: !!account,
      authenticated: !!account && this.authenticated,
      ...(account && this.authenticated && { username: account.username })
    }
  }

  isAuthenticated(): boolean {
    return this.status().authenticated
  }

  async register(username: string, password: string): Promise<AuthResult> {
    if (this.account()) {
      return { success: false, message: 'Un compte existe déjà sur cet appareil.' }
    }
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      return {
        success: false,
        message: 'Le nom d’utilisateur doit contenir 3 à 32 lettres, chiffres, points ou tirets.'
      }
    }
    if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
      return { success: false, message: 'Le mot de passe doit contenir 10 à 128 caractères.' }
    }
    try {
      const generation = this.sessionGeneration
      const salt = randomBytes(16).toString('hex')
      const hash = (await scrypt(password, Buffer.from(salt, 'hex'), 64)) as Buffer
      // The fixed primary key also prevents a second registration if two
      // requests were made while the first password was being hashed.
      this.db
        .prepare(
          'INSERT INTO local_account (id, username, salt, password_hash) VALUES (1, ?, ?, ?)'
        )
        .run(username, salt, hash.toString('hex'))
      if (generation !== this.sessionGeneration) {
        return { success: false, message: 'La session a été verrouillée.' }
      }
      this.authenticated = true
      this.failedAttempts = 0
      return { success: true, status: this.status() }
    } catch {
      return { success: false, message: 'Impossible de créer le compte.' }
    }
  }

  async login(username: string, password: string): Promise<AuthResult> {
    const account = this.account()
    if (!account) return { success: false, message: 'Créez d’abord un compte.' }
    if (Date.now() < this.blockedUntil) {
      return { success: false, message: 'Trop de tentatives. Réessayez dans un instant.' }
    }
    if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128) {
      return { success: false, message: 'Identifiants incorrects.' }
    }

    const generation = this.sessionGeneration
    // Always perform the key derivation, even when the username is wrong.
    const hash = (await scrypt(password, Buffer.from(account.salt, 'hex'), 64)) as Buffer
    if (generation !== this.sessionGeneration) {
      return { success: false, message: 'La session a été verrouillée.' }
    }
    const expected = Buffer.from(account.password_hash, 'hex')
    if (
      username === account.username &&
      hash.length === expected.length &&
      timingSafeEqual(hash, expected)
    ) {
      this.authenticated = true
      this.failedAttempts = 0
      this.blockedUntil = 0
      return { success: true, status: this.status() }
    }
    this.failedAttempts++
    if (this.failedAttempts >= 5) {
      this.blockedUntil = Date.now() + Math.min(60_000, 5_000 * 2 ** (this.failedAttempts - 5))
    }
    return { success: false, message: 'Identifiants incorrects.' }
  }

  logout(): void {
    this.sessionGeneration++
    this.authenticated = false
  }
}
