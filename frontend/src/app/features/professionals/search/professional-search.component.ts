import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, merge, of, startWith, switchMap, tap } from 'rxjs';
import { ReferentialService } from '../../../core/services/referential.service';
import { ProfessionalService } from '../../../core/services/professional.service';
import { FavoriteService } from '../../../core/services/favorite.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Category, City } from '../../../core/models/referential.models';
import { ProfessionalCard } from '../../../core/models/professional.models';
import { EmptyStateComponent } from '../../../shared/components/empty-state.component';
import { ProCardComponent } from '../../../shared/components/pro-card.component';
import { categoryImage, formatAmount, getInitials, todayIso } from '../../../core/utils/formatters';

interface ActiveFilterChip {
  key: 'query' | 'cityId' | 'categoryId' | 'maxBudget' | 'eventDate' | 'minRating';
  label: string;
}

@Component({
  selector: 'app-professional-search',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, EmptyStateComponent, ProCardComponent],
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

  protected readonly Number = Number;
  protected readonly cities = signal<City[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly professionals = signal<ProfessionalCard[]>([]);
  protected readonly favoriteIds = signal<Set<number>>(new Set());
  protected readonly loading = signal(true);
  protected readonly viewMode = signal<'editorial' | 'list'>('editorial');
  protected readonly mobileFiltersOpen = signal(false);
  protected readonly showMobileFab = signal(false);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.showMobileFab.set(window.scrollY > 240);
  }
  protected readonly today = todayIso();
  readonly categoryImage = categoryImage;
  readonly formatAmount = formatAmount;
  readonly getInitials = getInitials;

  protected readonly budgetPresets = [10000, 25000, 50000] as const;
  protected readonly sortOptions = [
    { value: 'score', label: 'Pertinence' },
    { value: 'rating', label: 'Mieux notés' },
    { value: 'price_asc', label: 'Prix croissant' },
    { value: 'price_desc', label: 'Prix décroissant' }
  ] as const;

  private readonly reload$ = new Subject<void>();

  protected readonly filtersForm = this.fb.nonNullable.group({
    query: [''],
    cityId: [''],
    categoryId: [''],
    maxBudget: [''],
    eventDate: [''],
    minRating: [''],
    sortBy: ['score' as 'score' | 'rating' | 'price_asc' | 'price_desc']
  });

  protected readonly filterSnapshot = signal(this.filtersForm.getRawValue());

  protected readonly activeCategoryHeading = computed(() => {
    const f = this.filterSnapshot();
    const cat = this.categories().find((c) => String(c.id) === f.categoryId);
    const city = this.cities().find((c) => String(c.id) === f.cityId);
    if (cat && city) return `${cat.name} à ${city.name}`;
    if (cat) return cat.name;
    if (city) return `Prestataires à ${city.name}`;
    return 'Tous les prestataires';
  });

  protected readonly activeChips = computed<ActiveFilterChip[]>(() => {
    const f = this.filterSnapshot();
    const chips: ActiveFilterChip[] = [];
    if (f.query.trim()) {
      chips.push({ key: 'query', label: `"${f.query.trim()}"` });
    }
    if (f.cityId) {
      const cityName = this.cities().find((c) => String(c.id) === f.cityId)?.name;
      if (cityName) chips.push({ key: 'cityId', label: cityName });
    }
    if (f.categoryId) {
      const catName = this.categories().find((c) => String(c.id) === f.categoryId)?.name;
      if (catName) chips.push({ key: 'categoryId', label: catName });
    }
    if (f.maxBudget) {
      chips.push({ key: 'maxBudget', label: `Max ${this.formatAmount(f.maxBudget)} DH` });
    }
    if (f.eventDate) {
      const [y, m, d] = f.eventDate.split('-');
      chips.push({ key: 'eventDate', label: d && m && y ? `Le ${d}/${m}/${y}` : f.eventDate });
    }
    if (f.minRating) {
      chips.push({ key: 'minRating', label: `Note ${f.minRating.replace('.', ',')}+ / 5` });
    }
    return chips;
  });

  ngOnInit(): void {
    this.referentialService.getCities().subscribe({ next: (d) => this.cities.set(d), error: () => {} });
    this.referentialService.getCategories().subscribe({ next: (d) => this.categories.set(d), error: () => {} });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((qp) => {
        const sort = qp.get('sortBy');
        const validSort = sort === 'rating' || sort === 'price_asc' || sort === 'price_desc' ? sort : 'score';
        const nextVal = {
          query: qp.get('query') ?? '',
          cityId: qp.get('cityId') ?? '',
          categoryId: qp.get('categoryId') ?? '',
          maxBudget: qp.get('maxBudget') ?? '',
          eventDate: qp.get('eventDate') ?? '',
          minRating: qp.get('minRating') ?? '',
          sortBy: validSort as 'score' | 'rating' | 'price_asc' | 'price_desc'
        };
        const cur = this.filtersForm.getRawValue();
        const changed = (Object.keys(nextVal) as (keyof typeof nextVal)[]).some((k) => cur[k] !== nextVal[k]);
        if (changed) {
          this.filtersForm.patchValue(nextVal, { emitEvent: false });
          this.filterSnapshot.set(this.filtersForm.getRawValue());
          this.reload$.next();
        }
      });

    if (this.auth.userRole() === 'ORGANIZER') {
      this.favoriteService.list().subscribe({
        next: (favs) => this.favoriteIds.set(new Set(favs.map((f) => f.id))),
        error: () => {}
      });
    }

    this.filtersForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.filterSnapshot.set(this.filtersForm.getRawValue()));

    merge(this.filtersForm.valueChanges.pipe(debounceTime(260)), this.reload$)
      .pipe(
        startWith(null),
        tap(() => {
          this.loading.set(true);
          this.syncUrlParams();
        }),
        switchMap(() =>
          this.proService.search(this.currentFilters()).pipe(catchError(() => of([] as ProfessionalCard[])))
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((data) => {
        this.professionals.set(data);
        this.loading.set(false);
      });
  }

  private syncUrlParams(): void {
    const raw = this.filtersForm.getRawValue();
    const queryParams: Record<string, string | null> = {
      query: raw.query.trim() || null,
      cityId: raw.cityId || null,
      categoryId: raw.categoryId || null,
      maxBudget: raw.maxBudget || null,
      eventDate: raw.eventDate || null,
      minRating: raw.minRating || null,
      sortBy: raw.sortBy && raw.sortBy !== 'score' ? raw.sortBy : null
    };
    const cur = this.route.snapshot.queryParams;
    const needsNav = Object.entries(queryParams).some(([k, v]) => (cur[k] ?? null) !== v);
    if (needsNav) {
      this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
    }
  }

  selectCategory(categoryId: string): void {
    this.filtersForm.controls.categoryId.setValue(categoryId);
  }

  selectCity(cityId: string): void {
    this.filtersForm.controls.cityId.setValue(cityId);
  }

  selectRating(minRating: string): void {
    this.filtersForm.controls.minRating.setValue(minRating);
  }

  selectSort(sortBy: 'score' | 'rating' | 'price_asc' | 'price_desc'): void {
    this.filtersForm.controls.sortBy.setValue(sortBy);
  }

  onBudgetRange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.filtersForm.controls.maxBudget.setValue(val >= 100000 || val <= 0 ? '' : String(val));
  }

  setBudgetPreset(amount: number): void {
    const current = this.filtersForm.controls.maxBudget.value;
    this.filtersForm.controls.maxBudget.setValue(current === String(amount) ? '' : String(amount));
  }

  clearFilter(key: ActiveFilterChip['key']): void {
    this.filtersForm.controls[key].setValue('');
  }

  loadResults(): void {
    this.reload$.next();
  }

  openMobileFilters(): void {
    this.mobileFiltersOpen.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  resetFilters(): void {
    this.filtersForm.reset({
      query: '',
      cityId: '',
      categoryId: '',
      maxBudget: '',
      eventDate: '',
      minRating: '',
      sortBy: 'score'
    });
  }

  shortCatName(name: string): string {
    if (name === 'Photographe & Vidéaste') return 'Photo & Vidéo';
    if (name === 'Audiovisuel & Matériel') return 'Audiovisuel';
    return name;
  }

  resolveImg(url?: string | null): string | null {
    return this.proService.resolveImageUrl(url);
  }

  formatLongDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      .format(new Date(y, m - 1, d));
  }

  emptyStateHint(): string {
    const f = this.filterSnapshot();
    if (f.maxBudget) {
      return `Aucun prestataire trouvé sous ${this.formatAmount(f.maxBudget)} DH. Retirez le plafond de budget pour voir toutes les adresses disponibles.`;
    }
    if (f.eventDate) {
      return `Aucun prestataire n'est libre le ${this.formatLongDate(f.eventDate)} avec ces critères.`;
    }
    return "Essayez une autre ville ou réinitialisez les filtres pour explorer tout le catalogue.";
  }

  toggleFavorite(proId: number): void {
    const current = new Set(this.favoriteIds());
    if (current.has(proId)) {
      this.favoriteService.remove(proId).subscribe(() => {
        current.delete(proId);
        this.favoriteIds.set(current);
        this.toast.info('Retiré de vos favoris.');
      });
    } else {
      this.favoriteService.add(proId).subscribe(() => {
        current.add(proId);
        this.favoriteIds.set(current);
        this.toast.success('Ajouté à vos favoris. Retrouvez-le dans votre espace.');
      });
    }
  }

  private currentFilters() {
    const raw = this.filtersForm.getRawValue();
    return {
      query: raw.query || null,
      cityId: raw.cityId ? Number(raw.cityId) : null,
      categoryId: raw.categoryId ? Number(raw.categoryId) : null,
      maxBudget: raw.maxBudget ? Number(raw.maxBudget) : null,
      eventDate: raw.eventDate || null,
      minRating: raw.minRating ? Number(raw.minRating) : null,
      sortBy: raw.sortBy
    };
  }
}
