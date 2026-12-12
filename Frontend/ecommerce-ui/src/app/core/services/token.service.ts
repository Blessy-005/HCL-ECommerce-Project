import { Injectable } from '@angular/core';
import { AuthResponse } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly tokenKey = 'ecommerce_token';
  private readonly userKey = 'ecommerce_user';

  saveToken(token: string): void {
    localStorage.setItem(this.tokenKey, token);
  }

  getToken(): string | null {
    const directToken = localStorage.getItem(this.tokenKey);
    if (directToken) return directToken;

    return this.getUser()?.token ?? null;
  }

  removeToken(): void {
    localStorage.removeItem(this.tokenKey);
  }

  hasToken(): boolean {
    const token = this.getToken();
    if (!token) return false;

    if (this.isTokenExpired(token)) {
      this.clear();
      return false;
    }

    return true;
  }

  isTokenExpired(token?: string | null): boolean {
    const raw = token ?? this.getToken();
    if (!raw) return true;

    const parts = raw.split('.');
    if (parts.length !== 3) {
      // Preserve non-JWT opaque token compatibility in tests
      return false;
    }

    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded)) as { exp?: unknown };
      if (typeof payload.exp !== 'number') {
        return false;
      }
      return Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }

  saveUser(user: AuthResponse): void {
    localStorage.setItem(this.userKey, JSON.stringify(user));
    if (user.token) {
      this.saveToken(user.token);
    }
  }

  getUser(): AuthResponse | null {
    const saved = localStorage.getItem(this.userKey);
    if (!saved) return null;

    try {
      return JSON.parse(saved) as AuthResponse;
    } catch {
      this.clear();
      return null;
    }
  }

  clear(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  }
}
