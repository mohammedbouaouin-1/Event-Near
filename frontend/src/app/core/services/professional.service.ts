import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Availability,
  ProfessionalCard,
  ProfessionalDetail,
  ProfessionalProfilePayload,
  SearchFilters,
  ServiceImage,
  ServiceOffering,
  ServiceOfferingPayload
} from '../models/professional.models';

@Injectable({ providedIn: 'root' })
export class ProfessionalService {
  private readonly http = inject(HttpClient);
  private readonly publicUrl = `${environment.apiUrl}/professionals`;
  private readonly proUrl = `${environment.apiUrl}/pro`;

  search(filters: SearchFilters): Observable<ProfessionalCard[]> {
    let params = new HttpParams();
    if (filters.cityId) params = params.set('cityId', filters.cityId);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.maxBudget) params = params.set('maxBudget', filters.maxBudget);
    if (filters.eventDate) params = params.set('eventDate', filters.eventDate);
    if (filters.minRating) params = params.set('minRating', filters.minRating);
    if (filters.query?.trim()) params = params.set('query', filters.query.trim());
    if (filters.sortBy) params = params.set('sortBy', filters.sortBy);

    return this.http.get<ProfessionalCard[]>(`${this.publicUrl}/search`, { params });
  }

  getPublicDetail(id: number): Observable<ProfessionalDetail> {
    return this.http.get<ProfessionalDetail>(`${this.publicUrl}/${id}`);
  }

  getMyProfile(): Observable<ProfessionalDetail> {
    return this.http.get<ProfessionalDetail>(`${this.proUrl}/profile`);
  }

  getMyStats(): Observable<{
    totalServices: number;
    receivedQuoteRequests: number;
    sentProposals: number;
    confirmedBookings: number;
    completedBookings: number;
    averageRating: number;
    reviewCount: number;
  }> {
    return this.http.get<{
      totalServices: number;
      receivedQuoteRequests: number;
      sentProposals: number;
      confirmedBookings: number;
      completedBookings: number;
      averageRating: number;
      reviewCount: number;
    }>(`${this.proUrl}/stats`);
  }

  saveMyProfile(payload: ProfessionalProfilePayload): Observable<ProfessionalDetail> {
    return this.http.put<ProfessionalDetail>(`${this.proUrl}/profile`, payload);
  }

  listMyServices(): Observable<ServiceOffering[]> {
    return this.http.get<ServiceOffering[]>(`${this.proUrl}/services`);
  }

  createService(payload: ServiceOfferingPayload): Observable<ServiceOffering> {
    return this.http.post<ServiceOffering>(`${this.proUrl}/services`, payload);
  }

  updateService(serviceId: number, payload: ServiceOfferingPayload): Observable<ServiceOffering> {
    return this.http.put<ServiceOffering>(`${this.proUrl}/services/${serviceId}`, payload);
  }

  deleteService(serviceId: number): Observable<void> {
    return this.http.delete<void>(`${this.proUrl}/services/${serviceId}`);
  }

  uploadServiceImage(serviceId: number, file: File): Observable<ServiceImage> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ServiceImage>(`${this.proUrl}/services/${serviceId}/images`, formData);
  }

  deleteServiceImage(serviceId: number, imageId: number): Observable<void> {
    return this.http.delete<void>(`${this.proUrl}/services/${serviceId}/images/${imageId}`);
  }

  listMyAvailabilities(): Observable<Availability[]> {
    return this.http.get<Availability[]>(`${this.proUrl}/availabilities`);
  }

  blockDate(unavailableDate: string, note?: string): Observable<Availability> {
    return this.http.post<Availability>(`${this.proUrl}/availabilities`, { unavailableDate, note });
  }

  unblockDate(availabilityId: number): Observable<void> {
    return this.http.delete<void>(`${this.proUrl}/availabilities/${availabilityId}`);
  }

  resolveImageUrl(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/images/')) {
      return url;
    }
    const baseHost = environment.apiUrl.replace(/\/api\/v1$/, '');
    return `${baseHost}${url}`;
  }
}
