import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest } from '../models/auth.model';
import { environment } from '../../../environments/environment';
import { TokenService } from './token.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private tokenService = inject(TokenService);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  private currentUserSubject = new BehaviorSubject<AuthResponse | null>(
    this.tokenService.getUser()
  );

  currentUser$ = this.currentUserSubject.asObservable();

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, request)
      .pipe(tap(response => this.saveSession(response)));
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, request)
      .pipe(tap(response => this.saveSession(response)));
  }

  private saveSession(response: AuthResponse): void {
    this.tokenService.saveUser(response);
    this.currentUserSubject.next(response);
  }

  get currentUser(): AuthResponse | null {
    const stored = this.tokenService.getUser();
    if (stored !== this.currentUserSubject.value && stored?.token !== this.currentUserSubject.value?.token) {
      this.currentUserSubject.next(stored);
    }
    return stored;
  }

  getCurrentUser(): AuthResponse | null {
    return this.currentUser;
  }

  get token(): string | null {
    return this.tokenService.getToken();
  }

  get isLoggedIn(): boolean {
    return this.isAuthenticated();
  }

  isAuthenticated(): boolean {
    const valid = this.tokenService.hasToken();
    if (!valid && this.currentUserSubject.value !== null) {
      this.currentUserSubject.next(null);
    }
    return valid;
  }

  getUserRole(): string | null {
    return this.currentUser?.role ?? null;
  }

  logout(): void {
    this.tokenService.clear();
    this.currentUserSubject.next(null);
  }
}
