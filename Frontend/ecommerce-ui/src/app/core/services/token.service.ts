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
    return !!this.getToken();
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
