import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Params, Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
  UserRole
} from '../models/auth.models';

const TOKEN_KEY = 'eventnear_token';
const USER_KEY = 'eventnear_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  private readonly _token = signal<string | null>(this.readValidStoredToken());
  private readonly _currentUser = signal<User | null>(this._token() ? this.readStoredUser() : null);

  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => {
    const token = this._token();
    return this._currentUser() !== null && !!token && !this.isTokenExpired(token);
  });
  readonly userRole = computed<UserRole | null>(() => (this.isAuthenticated() ? (this._currentUser()?.role ?? null) : null));

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, payload).pipe(
      tap((res) => this.persistSession(res))
    );
  }

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, payload).pipe(
      tap((res) => this.persistSession(res))
    );
  }

  updateProfile(payload: { firstName: string; lastName: string; phone?: string }): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/me`, payload).pipe(
      tap((user) => {
        this.safeSetItem(USER_KEY, JSON.stringify(user));
        this._currentUser.set(user);
      })
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/change-password`, { currentPassword, newPassword });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/forgot-password`, { email });
  }

  resetPassword(token: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/reset-password`, { token, newPassword });
  }

  logout(redirectTo: string | null = '/login', queryParams?: Params): void {
    this.safeRemoveItem(TOKEN_KEY);
    this.safeRemoveItem(USER_KEY);
    this._token.set(null);
    this._currentUser.set(null);
    if (redirectTo) {
      this.router.navigate([redirectTo], queryParams ? { queryParams } : undefined);
    }
  }

  getToken(): string | null {
    const token = this._token();
    if (!token) return null;
    if (this.isTokenExpired(token)) {
      this.safeRemoveItem(TOKEN_KEY);
      this.safeRemoveItem(USER_KEY);
      this._token.set(null);
      this._currentUser.set(null);
      return null;
    }
    return token;
  }

  isTokenExpired(token: string): boolean {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as { exp?: number };
      if (typeof payload.exp !== 'number') return false;
      return payload.exp * 1000 <= Date.now() + 5000;
    } catch {
      return true;
    }
  }

  getDashboardRoute(role?: UserRole | null): string {
    switch (role ?? this.userRole()) {
      case 'PROFESSIONAL':
        return '/pro';
      case 'ADMIN':
        return '/admin';
      default:
        return '/organizer';
    }
  }

  private persistSession(res: AuthResponse): void {
    this.safeSetItem(TOKEN_KEY, res.accessToken);
    this.safeSetItem(USER_KEY, JSON.stringify(res.user));
    this._token.set(res.accessToken);
    this._currentUser.set(res.user);
  }

  private readValidStoredToken(): string | null {
    const token = this.safeGetItem(TOKEN_KEY);
    if (!token) return null;
    if (this.isTokenExpired(token)) {
      this.safeRemoveItem(TOKEN_KEY);
      this.safeRemoveItem(USER_KEY);
      return null;
    }
    return token;
  }

  private readStoredUser(): User | null {
    try {
      const raw = this.safeGetItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }

  private safeGetItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private safeSetItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage unavailable
    }
  }

  private safeRemoveItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage unavailable
    }
  }
}
