import { createHmac } from "node:crypto";

const LOGIN_ATTEMPT_LIMIT = 10;
const LOGIN_ATTEMPT_WINDOW_MS = 5 * 60 * 1_000;

export interface LoginAttemptStore {
  consume(key: string, now: Date, limit: number, windowMs: number): Promise<boolean>;
  reset(key: string): Promise<void>;
}

export class LoginAttemptGuard {
  private readonly secret: string;
  private readonly store: LoginAttemptStore;
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(
    secret: string,
    store: LoginAttemptStore,
    limit = LOGIN_ATTEMPT_LIMIT,
    windowMs = LOGIN_ATTEMPT_WINDOW_MS,
  ) {
    this.secret = secret;
    this.store = store;
    this.limit = limit;
    this.windowMs = windowMs;
  }

  async consume(identifier: string, now = new Date()): Promise<boolean> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return true;
    return this.store.consume(
      createLoginAttemptKey(this.secret, normalized),
      now,
      this.limit,
      this.windowMs,
    );
  }

  async reset(identifier: string): Promise<void> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return;
    await this.store.reset(createLoginAttemptKey(this.secret, normalized));
  }
}

export function normalizeLoginIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase();
}

export function createLoginAttemptKey(secret: string, normalizedIdentifier: string): string {
  return createHmac("sha256", secret).update(normalizedIdentifier).digest("hex");
}
