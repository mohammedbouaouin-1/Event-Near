import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, merge, of, switchMap, tap } from 'rxjs';
import { ReferentialService } from '../../../core/services/referential.service';
import { ProfessionalService } from '../../../core/services/professional.service';
import { FavoriteService } from '../../../core/services/favorite.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Category, City } from '../../../core/models/referential.models';
import { ProfessionalCard, SearchFilters } from '../../../core/models/professional.models';
import { ProCardComponent } from '../../../shared/components/pro-card.component';
import { todayIso } from '../../../core/utils/formatters';

@Component({
  selector: 'app-professional-search',
  imports: [ReactiveFormsModule, RouterLink, ProCardComponent],
  templateUrl: './professional-search.component.html',
  styleUrl: './professional-search.component.css'
})
export class ProfessionalSearchComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly referentialService = inject(ReferentialService);
  private readonly proService = inject(ProfessionalService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly cities = signal<City[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly professionals = signal<ProfessionalCard[]>([]);
  protected readonly favoriteIds = signal<number[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly filterError = signal(false);
  protected readonly today = todayIso();
  private readonly reload = new Subject<void>();
  private readonly pendingFavorites = new Set<number>();

  protected readonly filtersForm = this.fb.nonNullable.group({
    query: '', cityId: '', categoryId: '', maxBudget: '', eventDate: '',
    minRating: '', sortBy: 'score'
  });

  ngOnInit(): void {
    this.referentialService.getCities().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (cities) => this.cities.set(cities),
      error: () => this.filterError.set(true)
    });
    this.referentialService.getCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (categories) => this.categories.set(categories),
      error: () => this.filterError.set(true)
    });

    // Les paramètres de l'URL permettent de partager une recherche.
    const routeChanges = this.route.queryParamMap.pipe(tap(params => {
      this.filtersForm.setValue({
        query: params.get('query') || '',
        cityId: params.get('cityId') || '',
        categoryId: params.get('categoryId') || '',
        maxBudget: params.get('maxBudget') || '',
        eventDate: params.get('eventDate') || '',
        minRating: params.get('minRating') || '',
        sortBy: params.get('sortBy') || 'score'
      });
    }));

    merge(routeChanges, this.reload).pipe(
      tap(() => {
        this.loading.set(true);
        this.error.set(false);
      }),
      switchMap(() => this.proService.search(this.currentFilters()).pipe(
        catchError(() => {
          this.error.set(true);
          return of([] as ProfessionalCard[]);
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(professionals => {
      this.professionals.set(professionals);
      this.loading.set(false);
    });

    if (this.auth.userRole() === 'ORGANIZER') {
      this.favoriteService.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: favorites => this.favoriteIds.set(favorites.map(pro => pro.id)),
        error: () => this.toast.error('Impossible de charger vos favoris.')
      });
    }
  }

  async search(): Promise<void> {
    if (this.filtersForm.invalid) return;
    const raw = this.filtersForm.getRawValue();
    const queryParams = {
      query: raw.query.trim() || null,
      cityId: raw.cityId ? String(raw.cityId) : null,
      categoryId: raw.categoryId ? String(raw.categoryId) : null,
      maxBudget: raw.maxBudget ? String(raw.maxBudget) : null,
      eventDate: raw.eventDate || null,
      minRating: raw.minRating || null,
      sortBy: raw.sortBy === 'score' ? null : raw.sortBy
    };
    const changed = await this.router.navigate([], { relativeTo: this.route, queryParams });
    if (!changed) this.reload.next();
  }

  resetFilters(): void {
    this.filtersForm.reset();
    void this.search();
  }

  toggleFavorite(id: number): void {
    if (this.pendingFavorites.has(id)) return;
    this.pendingFavorites.add(id);
    const isFavorite = this.favoriteIds().includes(id);
    const request = isFavorite ? this.favoriteService.remove(id) : this.favoriteService.add(id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.favoriteIds.update(ids => isFavorite ? ids.filter(value => value !== id) : [...ids, id]);
        this.pendingFavorites.delete(id);
        this.toast.success(isFavorite ? 'Retiré de vos favoris.' : 'Ajouté à vos favoris.');
      },
      error: () => {
        this.pendingFavorites.delete(id);
        this.toast.error('Impossible de modifier vos favoris.');
      }
    });
  }

  private currentFilters(): SearchFilters {
    const raw = this.filtersForm.getRawValue();
    const sort = raw.sortBy;
    return {
      query: raw.query.trim() || null,
      cityId: Number(raw.cityId) || null,
      categoryId: Number(raw.categoryId) || null,
      maxBudget: Number(raw.maxBudget) || null,
      eventDate: raw.eventDate || null,
      minRating: Number(raw.minRating) || null,
      sortBy: sort === 'rating' || sort === 'price_asc' || sort === 'price_desc' ? sort : 'score'
    };
  }
}
