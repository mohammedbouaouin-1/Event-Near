import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User } from '../models/auth.models';
import { ModerationStatus, ReviewItem, VerificationStatus } from '../models/professional.models';

export interface GlobalStats {
  totalUsers: number;
  totalOrganizers: number;
  totalProfessionals: number;
  pendingProfessionals: number;
  verifiedProfessionals: number;
  totalEvents: number;
  totalBookings: number;
  confirmedBookings: number;
  totalReviews: number;
}

export interface AdminProfessional {
  id: number;
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  primaryCityName: string;
  verificationStatus: VerificationStatus;
  averageRating: number;
  reviewCount: number;
}

export interface AdminCity {
  id: number;
  name: string;
  region?: string | null;
  active: boolean;
}

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  icon?: string | null;
  description?: string | null;
  active: boolean;
}

export interface AdminEventType {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  active: boolean;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/admin`;

  getStats(): Observable<GlobalStats> {
    return this.http.get<GlobalStats>(`${this.api}/stats`);
  }

  listProfessionals(): Observable<AdminProfessional[]> {
    return this.http.get<AdminProfessional[]>(`${this.api}/professionals`);
  }

  verifyProfessional(id: number, status: VerificationStatus): Observable<AdminProfessional> {
    return this.http.patch<AdminProfessional>(`${this.api}/professionals/${id}/verify`, { status });
  }

  listUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.api}/users`);
  }

  toggleUserActive(id: number): Observable<User> {
    return this.http.patch<User>(`${this.api}/users/${id}/toggle-active`, {});
  }

  listReviews(): Observable<ReviewItem[]> {
    return this.http.get<ReviewItem[]>(`${this.api}/reviews`);
  }

  moderateReview(id: number, status: ModerationStatus, reason?: string): Observable<ReviewItem> {
    return this.http.patch<ReviewItem>(`${this.api}/reviews/${id}/moderate`, { status, reason });
  }

  listCities(): Observable<AdminCity[]> {
    return this.http.get<AdminCity[]>(`${this.api}/cities`);
  }

  createCity(name: string, region?: string): Observable<AdminCity> {
    return this.http.post<AdminCity>(`${this.api}/cities`, { name, region, active: true });
  }

  toggleCity(id: number): Observable<AdminCity> {
    return this.http.patch<AdminCity>(`${this.api}/cities/${id}/toggle`, {});
  }

  listCategories(): Observable<AdminCategory[]> {
    return this.http.get<AdminCategory[]>(`${this.api}/categories`);
  }

  createCategory(name: string, description?: string): Observable<AdminCategory> {
    return this.http.post<AdminCategory>(`${this.api}/categories`, { name, description });
  }

  toggleCategory(id: number): Observable<AdminCategory> {
    return this.http.patch<AdminCategory>(`${this.api}/categories/${id}/toggle`, {});
  }

  listEventTypes(): Observable<AdminEventType[]> {
    return this.http.get<AdminEventType[]>(`${this.api}/event-types`);
  }

  createEventType(name: string, description?: string): Observable<AdminEventType> {
    return this.http.post<AdminEventType>(`${this.api}/event-types`, { name, description });
  }

  toggleEventType(id: number): Observable<AdminEventType> {
    return this.http.patch<AdminEventType>(`${this.api}/event-types/${id}/toggle`, {});
  }
}
