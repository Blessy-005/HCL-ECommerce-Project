import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest } from '../models/auth.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  constructor(private http: HttpClient) {}

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, request)
      .pipe(tap(response => this.saveSession(response)));
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, request)
      .pipe(tap(response => this.saveSession(response)));
  }

  private saveSession(response: AuthResponse): void {
    localStorage.setItem('ecommerce_user', JSON.stringify(response));
  }

  get currentUser(): AuthResponse | null {
    const savedUser = localStorage.getItem('ecommerce_user');
    if (!savedUser) return null;

    try {
      return JSON.parse(savedUser) as AuthResponse;
    } catch {
      localStorage.removeItem('ecommerce_user');
      return null;
    }
  }

  get token(): string | null {
    return this.currentUser?.token ?? null;
  }

  get isLoggedIn(): boolean {
    return !!this.token;
  }

  logout(): void {
    localStorage.removeItem('ecommerce_user');
  }
}
