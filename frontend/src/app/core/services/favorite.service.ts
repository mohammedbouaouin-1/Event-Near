import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProfessionalCard } from '../models/professional.models';

@Injectable({ providedIn: 'root' })
export class FavoriteService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/favorites`;

  list(): Observable<ProfessionalCard[]> {
    return this.http.get<ProfessionalCard[]>(this.apiUrl);
  }

  add(professionalId: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${professionalId}`, {});
  }

  remove(professionalId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${professionalId}`);
  }
}
