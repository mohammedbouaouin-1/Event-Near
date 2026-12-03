import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Category, City, EventType } from '../models/referential.models';

@Injectable({ providedIn: 'root' })
export class ReferentialService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/referentials`;

  private cities$?: Observable<City[]>;
  private categories$?: Observable<Category[]>;
  private eventTypes$?: Observable<EventType[]>;

  getCities(): Observable<City[]> {
    if (!this.cities$) {
      this.cities$ = this.http.get<City[]>(`${this.baseUrl}/cities`).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError((err) => {
          this.cities$ = undefined;
          return throwError(() => err);
        })
      );
    }
    return this.cities$;
  }

  getCategories(): Observable<Category[]> {
    if (!this.categories$) {
      this.categories$ = this.http.get<Category[]>(`${this.baseUrl}/categories`).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError((err) => {
          this.categories$ = undefined;
          return throwError(() => err);
        })
      );
    }
    return this.categories$;
  }

  getEventTypes(): Observable<EventType[]> {
    if (!this.eventTypes$) {
      this.eventTypes$ = this.http.get<EventType[]>(`${this.baseUrl}/event-types`).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError((err) => {
          this.eventTypes$ = undefined;
          return throwError(() => err);
        })
      );
    }
    return this.eventTypes$;
  }

  invalidateCache(): void {
    this.cities$ = undefined;
    this.categories$ = undefined;
    this.eventTypes$ = undefined;
  }
}
