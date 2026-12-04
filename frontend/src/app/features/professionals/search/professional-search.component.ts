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

interface ActiveFilterChip {
  key: 'query' | 'cityId' | 'categoryId' | 'maxBudget' | 'eventDate' | 'minRating';
  label: string;
}

@Component({
  selector: 'app-professional-search',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, EmptyStateComponent, ProCardComponent],
  template: `
    <div class="explore-shell">
      <div class="cat-band">
        <div class="container">
          <div class="cat-rail" role="tablist" aria-label="Catégories de prestations">
            <button
              type="button"
              role="tab"
              class="cat-tile"
              [class.active]="!filterSnapshot().categoryId"
              [attr.aria-selected]="!filterSnapshot().categoryId"
              (click)="selectCategory('')"
            >
              <span class="cat-thumb">
                <img src="/images/hero-fes.jpg" alt="" />
              </span>
              <span>Tout</span>
            </button>

            @for (cat of categories(); track cat.id) {
              <button
                type="button"
                role="tab"
                class="cat-tile"
                [class.active]="filterSnapshot().categoryId === '' + cat.id"
                [attr.aria-selected]="filterSnapshot().categoryId === '' + cat.id"
                (click)="selectCategory('' + cat.id)"
              >
                <span class="cat-thumb">
                  <img [src]="categoryImage(cat.slug)" alt="" loading="lazy" />
                </span>
                <span>{{ shortCatName(cat.name) }}</span>
              </button>
            }
          </div>
        </div>
      </div>

      <div class="container explore-layout">
        <div class="mobile-filter-bar">
          <button type="button" class="btn btn-outline btn-sm" (click)="mobileFiltersOpen.set(!mobileFiltersOpen())">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>
            {{ mobileFiltersOpen() ? 'Fermer les filtres' : 'Filtres' }}
            @if (activeChips().length > 0) {
              <span class="count-dot">{{ activeChips().length }}</span>
            }
          </button>
          @if (activeChips().length > 0) {
            <button type="button" class="reset-link" (click)="resetFilters()">Réinitialiser</button>
          }
        </div>

        <aside class="filter-rail" [class.open]="mobileFiltersOpen()" aria-label="Filtres de recherche">
          <form [formGroup]="filtersForm" (ngSubmit)="loadResults()" class="card rail-card" role="search">
            <div class="rail-head">
              <h2>Affiner</h2>
              @if (activeChips().length > 0) {
                <button type="button" class="reset-link" (click)="resetFilters()">Réinitialiser</button>
              }
            </div>

            <div class="rail-block">
              <label for="f-query" class="rail-label">Recherche</label>
              <div class="input-icon-wrap">
                <svg class="lead-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3" stroke-linecap="round"/>
                </svg>
                <input
                  id="f-query"
                  type="text"
                  formControlName="query"
                  class="form-control with-icon"
                  placeholder="Riad, traiteur, DJ..."
                />
                @if (filterSnapshot().query) {
                  <button type="button" class="clear-btn" aria-label="Effacer" (click)="clearFilter('query')">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                  </button>
                }
              </div>
            </div>

            <div class="rail-block">
              <span class="rail-label">Ville</span>
              <div class="pill-group">
                <button
                  type="button"
                  class="choice-pill"
                  [class.active]="!filterSnapshot().cityId"
                  (click)="selectCity('')"
                >
                  Toutes
                </button>
                @for (city of cities(); track city.id) {
                  <button
                    type="button"
                    class="choice-pill"
                    [class.active]="filterSnapshot().cityId === '' + city.id"
                    (click)="selectCity('' + city.id)"
                  >
                    {{ city.name }}
                  </button>
                }
              </div>
            </div>

            <div class="rail-block">
              <div class="label-row">
                <label for="f-budget-range" class="rail-label">Budget max</label>
                <span class="budget-val">
                  {{ filterSnapshot().maxBudget ? (formatAmount(filterSnapshot().maxBudget) + ' DH') : 'Illimité' }}
                </span>
              </div>
              <input
                id="f-budget-range"
                type="range"
                class="budget-slider"
                min="0"
                max="100000"
                step="1000"
                [value]="filterSnapshot().maxBudget ? Number(filterSnapshot().maxBudget) : 100000"
                (input)="onBudgetRange($event)"
              />
              <div class="pill-group compact">
                @for (preset of budgetPresets; track preset) {
                  <button
                    type="button"
                    class="choice-pill sm"
                    [class.active]="filterSnapshot().maxBudget === '' + preset"
                    (click)="setBudgetPreset(preset)"
                  >
                    {{ formatAmount(preset) }} DH
                  </button>
                }
              </div>
            </div>

            <div class="rail-block">
              <label for="f-date" class="rail-label">Date de l'événement</label>
              <input id="f-date" type="date" [min]="today" formControlName="eventDate" class="form-control" />
            </div>

            <div class="rail-block">
              <span class="rail-label">Note minimale</span>
              <div class="pill-group">
                <button type="button" class="choice-pill" [class.active]="!filterSnapshot().minRating" (click)="selectRating('')">
                  Toutes
                </button>
                <button type="button" class="choice-pill" [class.active]="filterSnapshot().minRating === '4'" (click)="selectRating('4')">
                  4+ / 5
                </button>
                <button type="button" class="choice-pill" [class.active]="filterSnapshot().minRating === '4.5'" (click)="selectRating('4.5')">
                  4,5+ / 5
                </button>
              </div>
            </div>
          </form>
        </aside>

        <section class="results-col">
          <div class="results-top">
            <div class="results-heading">
              <h1>{{ activeCategoryHeading() }}</h1>
              <p class="results-sub" aria-live="polite">
                @if (loading() && professionals().length === 0) {
                  Recherche en cours...
                } @else {
                  {{ professionals().length }} {{ professionals().length > 1 ? 'prestataires disponibles' : 'prestataire disponible' }}
                }
              </p>
            </div>

            <div class="results-controls">
              <div class="sort-pills" role="group" aria-label="Trier les résultats">
                @for (opt of sortOptions; track opt.value) {
                  <button
                    type="button"
                    class="sort-btn"
                    [class.active]="filterSnapshot().sortBy === opt.value"
                    (click)="selectSort(opt.value)"
                  >
                    {{ opt.label }}
                  </button>
                }
              </div>

              <div class="view-toggle" role="group" aria-label="Mode d'affichage">
                <button
                  type="button"
                  class="view-btn"
                  [class.active]="viewMode() === 'editorial'"
                  (click)="viewMode.set('editorial')"
                  aria-label="Vue grille"
                  title="Vue grille"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>
                </button>
                <button
                  type="button"
                  class="view-btn"
                  [class.active]="viewMode() === 'list'"
                  (click)="viewMode.set('list')"
                  aria-label="Vue liste"
                  title="Vue liste"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>
                </button>
              </div>
            </div>
          </div>

          @if (filterSnapshot().eventDate; as chosenDate) {
            <div class="date-banner">
              <span class="db-dot" aria-hidden="true"></span>
              <span>
                @if (professionals().length > 0) {
                  <strong>{{ professionals().length }}</strong> {{ professionals().length > 1 ? 'prestataires sont libres' : 'prestataire est libre' }} le <strong>{{ formatLongDate(chosenDate) }}</strong>.
                } @else {
                  Aucun prestataire libre trouvé pour le <strong>{{ formatLongDate(chosenDate) }}</strong> avec ces critères.
                }
              </span>
            </div>
          }

          @if (activeChips().length > 0) {
            <div class="active-chips" aria-label="Filtres actifs">
              @for (chip of activeChips(); track chip.key) {
                <button type="button" class="filter-chip" (click)="clearFilter(chip.key)">
                  <span>{{ chip.label }}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </button>
              }
              <button type="button" class="reset-link" (click)="resetFilters()">Tout effacer</button>
            </div>
          }

          @if (loading() && professionals().length === 0) {
            <div class="editorial-grid" aria-busy="true">
              @for (item of [1, 2, 3]; track item) {
                <div class="card skeleton-card" [class.spotlight-span]="item === 1">
                  <div class="skeleton" style="height: 220px; border-radius: 0"></div>
                  <div class="skeleton-body">
                    <div class="skeleton" style="height: 13px; width: 42%"></div>
                    <div class="skeleton" style="height: 22px; width: 64%"></div>
                    <div class="skeleton" style="height: 34px; width: 92%"></div>
                  </div>
                </div>
              }
            </div>
          } @else if (professionals().length === 0) {
            <app-empty-state
              icon="search"
              title="Aucun prestataire ne correspond à ces critères"
              [description]="emptyStateHint()"
            >
              @if (filterSnapshot().maxBudget) {
                <button type="button" class="btn btn-accent" (click)="clearFilter('maxBudget')">Retirer le plafond de budget</button>
              } @else if (filterSnapshot().eventDate) {
                <button type="button" class="btn btn-accent" (click)="clearFilter('eventDate')">Essayer sans date</button>
              }
              <button type="button" class="btn btn-outline" (click)="resetFilters()">Afficher tous les prestataires</button>
            </app-empty-state>
          } @else if (viewMode() === 'list') {
            <div class="list-stack" [class.refreshing]="loading()">
              @for (pro of professionals(); track pro.id; let idx = $index) {
                <article class="card wide-card card-enter" [style.animation-delay.ms]="idx * 40">
                  <a [routerLink]="['/professionals', pro.id]" class="wide-media">
                    @if (resolveImg(pro.coverImageUrl); as img) {
                      <img [src]="img" [alt]="pro.businessName" [style.view-transition-name]="'pro-cover-' + pro.id" loading="lazy" />
                    } @else {
                      <span class="wide-initials">{{ pro.businessName.slice(0, 2).toUpperCase() }}</span>
                    }
                    @if (pro.verificationStatus === 'VERIFIED') {
                      <span class="verified-pill">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                        Vérifié
                      </span>
                    }
                  </a>
                  <div class="wide-body">
                    <div class="wide-top">
                      <div>
                        <p class="wide-kicker">
                          {{ pro.categories.join(' · ') || 'Prestation' }} · {{ pro.primaryCityName }}
                          @if (pro.isDemo) { <span class="demo-tag">Démo</span> }
                        </p>
                        <h2><a [routerLink]="['/professionals', pro.id]">{{ pro.businessName }}</a></h2>
                      </div>
                      @if (pro.reviewCount > 0) {
                        <span class="rating-pill">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/></svg>
                          {{ pro.averageRating | number:'1.1-1' }}
                          <small>({{ pro.reviewCount }})</small>
                        </span>
                      }
                    </div>

                    @if (pro.description) {
                      <p class="wide-desc">{{ pro.description }}</p>
                    }
                    @if (pro.interventionCities.length > 1) {
                      <p class="wide-cities">Intervient à {{ pro.interventionCities.join(', ') }}</p>
                    }

                    <div class="wide-foot">
                      <div class="wide-price">
                        @if (pro.startingPrice != null) {
                          <span>À partir de</span>
                          <strong>{{ pro.startingPrice | number:'1.0-0' }} DH</strong>
                        } @else {
                          <span>Tarification</span>
                          <strong>Sur devis</strong>
                        }
                      </div>
                      <div class="wide-actions">
                        @if (auth.userRole() === 'ORGANIZER') {
                          <button
                            type="button"
                            class="icon-fav"
                            [class.active]="favoriteIds().has(pro.id)"
                            (click)="toggleFavorite(pro.id)"
                            [attr.aria-label]="favoriteIds().has(pro.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" [attr.fill]="favoriteIds().has(pro.id) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                          </button>
                        }
                        <a [routerLink]="['/professionals', pro.id]" class="btn btn-accent btn-sm">Voir la fiche</a>
                      </div>
                    </div>
                  </div>
                </article>
              }
            </div>
          } @else {
            <div class="editorial-grid" [class.refreshing]="loading()">
              @for (pro of professionals(); track pro.id; let idx = $index) {
                @if (idx === 0 && professionals().length >= 3) {
                  <article class="card wide-card spotlight-span card-enter" [style.animation-delay.ms]="idx * 40">
                    <a [routerLink]="['/professionals', pro.id]" class="wide-media spotlight-media">
                      @if (resolveImg(pro.coverImageUrl); as img) {
                        <img [src]="img" [alt]="pro.businessName" />
                      } @else {
                        <span class="wide-initials">{{ pro.businessName.slice(0, 2).toUpperCase() }}</span>
                      }
                      <span class="spotlight-label">Sélection en tête</span>
                    </a>
                    <div class="wide-body spotlight-body">
                      <div class="wide-top">
                        <div>
                          <p class="wide-kicker">
                            {{ pro.categories.join(' · ') || 'Prestation' }} · {{ pro.primaryCityName }}
                            @if (pro.isDemo) { <span class="demo-tag">Démo</span> }
                          </p>
                          <h2><a [routerLink]="['/professionals', pro.id]">{{ pro.businessName }}</a></h2>
                        </div>
                        @if (pro.reviewCount > 0) {
                          <span class="rating-pill">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/></svg>
                            {{ pro.averageRating | number:'1.1-1' }}
                            <small>({{ pro.reviewCount }} avis)</small>
                          </span>
                        }
                      </div>

                      @if (pro.description) {
                        <p class="wide-desc">{{ pro.description }}</p>
                      }
                      @if (pro.interventionCities.length > 1) {
                        <p class="wide-cities">Se déplace à {{ pro.interventionCities.join(' · ') }}</p>
                      }

                      <div class="wide-foot">
                        <div class="wide-price">
                          @if (pro.startingPrice != null) {
                            <span>À partir de</span>
                            <strong>{{ pro.startingPrice | number:'1.0-0' }} DH</strong>
                          } @else {
                            <span>Tarification</span>
                            <strong>Sur devis</strong>
                          }
                        </div>
                        <div class="wide-actions">
                          @if (auth.userRole() === 'ORGANIZER') {
                            <button
                              type="button"
                              class="icon-fav"
                              [class.active]="favoriteIds().has(pro.id)"
                              (click)="toggleFavorite(pro.id)"
                              [attr.aria-label]="favoriteIds().has(pro.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" [attr.fill]="favoriteIds().has(pro.id) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                            </button>
                          }
                          <a [routerLink]="['/professionals', pro.id]" class="btn btn-accent btn-sm">Découvrir la fiche</a>
                        </div>
                      </div>
                    </div>
                  </article>
                } @else {
                  <app-pro-card
                    class="card-enter"
                    [style.animation-delay.ms]="idx * 40"
                    [pro]="pro"
                    [favoritable]="auth.userRole() === 'ORGANIZER'"
                    [favorite]="favoriteIds().has(pro.id)"
                    (favoriteToggle)="toggleFavorite($event)"
                  />
                }
              }
            </div>
          }
        </section>
      </div>

      @if (!mobileFiltersOpen() && showMobileFab()) {
        <button
          type="button"
          class="mobile-fab-filter"
          (click)="openMobileFilters()"
          aria-label="Ouvrir les filtres de recherche"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>
          <span>Filtres</span>
          @if (activeChips().length > 0) {
            <span class="fab-dot">{{ activeChips().length }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: [`
    .explore-shell { padding-bottom: 4rem; }

    .cat-band {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 1rem 0 0.85rem;
    }

    .cat-rail {
      display: flex;
      gap: 0.65rem;
      overflow-x: auto;
      scrollbar-width: none;
      padding: 0.1rem 0;
    }
    .cat-rail::-webkit-scrollbar { display: none; }

    .cat-tile {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.35rem 0.9rem 0.35rem 0.35rem;
      border-radius: 14px;
      border: 1.5px solid var(--border);
      background: var(--bg);
      color: var(--heading);
      font-family: inherit;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.16s ease, background-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
    }
    .cat-tile:hover {
      border-color: var(--teal);
      transform: translateY(-1px);
    }
    .cat-tile.active {
      border-color: var(--teal);
      background: var(--teal-soft);
      color: var(--teal-dark);
      box-shadow: 0 4px 12px rgba(13, 148, 136, 0.14);
    }

    .cat-thumb {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      overflow: hidden;
      flex-shrink: 0;
      background: var(--surface-soft);
    }
    .cat-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .explore-layout {
      padding-top: 1.75rem;
      display: grid;
      grid-template-columns: 272px 1fr;
      gap: 1.85rem;
      align-items: start;
    }

    .mobile-filter-bar { display: none; }

    .filter-rail {
      position: sticky;
      top: 86px;
    }

    .rail-card {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1.2rem;
    }

    .rail-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--border);
    }
    .rail-head h2 { margin: 0; font-size: 1rem; }

    .rail-block {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .rail-label {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }

    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .budget-val {
      font-size: 0.84rem;
      font-weight: 700;
      color: var(--teal-dark);
    }

    .budget-slider {
      width: 100%;
      accent-color: var(--teal);
      cursor: pointer;
      margin: 0.1rem 0 0.25rem;
    }

    .pill-group {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }

    .choice-pill {
      padding: 0.34rem 0.72rem;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--heading);
      font-family: inherit;
      font-size: 0.81rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .choice-pill.sm { padding: 0.24rem 0.58rem; font-size: 0.75rem; }
    .choice-pill:hover { border-color: var(--teal); color: var(--teal-dark); }
    .choice-pill.active {
      background: var(--navy);
      border-color: var(--navy);
      color: #ffffff;
      font-weight: 600;
    }

    .input-icon-wrap { position: relative; }
    .lead-icon {
      position: absolute; left: 0.8rem; top: 50%; transform: translateY(-50%);
      color: var(--muted); pointer-events: none;
    }
    .form-control.with-icon { padding-left: 2.3rem; padding-right: 2.1rem; }
    .clear-btn {
      position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%);
      width: 26px; height: 26px; border-radius: 50%; border: none;
      background: transparent; color: var(--muted);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .clear-btn:hover { background: var(--surface-soft); color: var(--heading); }

    .results-col { min-width: 0; }

    .results-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1.15rem;
    }
    .results-heading h1 { margin: 0; font-size: clamp(1.35rem, 2.2vw, 1.7rem); }
    .results-sub { margin: 0.2rem 0 0; font-size: 0.88rem; color: var(--muted); }
    .date-banner {
      display: flex; align-items: center; gap: 0.6rem;
      padding: 0.72rem 1rem; margin-bottom: 1rem; border-radius: var(--radius-sm);
      background: var(--teal-soft); color: var(--heading); font-size: 0.88rem;
    }
    .db-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--teal); flex-shrink: 0; }

    .results-controls {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      flex-wrap: wrap;
    }

    .sort-pills {
      display: inline-flex;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 0.2rem;
      gap: 0.15rem;
    }
    .sort-btn {
      border: none;
      background: transparent;
      color: var(--muted);
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 600;
      padding: 0.36rem 0.7rem;
      border-radius: 8px;
      cursor: pointer;
      transition: background-color 0.14s ease, color 0.14s ease;
    }
    .sort-btn:hover { color: var(--heading); }
    .sort-btn.active { background: var(--surface-soft); color: var(--heading); }

    .view-toggle {
      display: inline-flex;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 0.2rem;
      gap: 0.15rem;
    }
    .view-btn {
      width: 32px;
      height: 30px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .view-btn.active { background: var(--teal-soft); color: var(--teal-dark); }

    .active-chips {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
      margin-bottom: 1.1rem;
    }
    .filter-chip {
      display: inline-flex; align-items: center; gap: 0.38rem;
      padding: 0.28rem 0.65rem; border-radius: 999px;
      border: 1px solid rgba(13, 148, 136, 0.3);
      background: var(--teal-soft); color: var(--teal-dark);
      font-family: inherit; font-size: 0.78rem; font-weight: 600; cursor: pointer;
    }
    .reset-link {
      border: none; background: transparent; color: var(--muted);
      font-family: inherit; font-size: 0.8rem; font-weight: 600; cursor: pointer;
      text-decoration: underline; padding: 0.15rem 0.25rem;
    }
    .reset-link:hover { color: var(--heading); }

    .editorial-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.35rem;
      transition: opacity 0.2s ease;
    }
    .spotlight-span { grid-column: 1 / -1; }

    .list-stack {
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
      transition: opacity 0.2s ease;
    }
    .editorial-grid.refreshing,
    .list-stack.refreshing { opacity: 0.55; pointer-events: none; }

    .card-enter {
      animation: cardFadeIn 0.28s ease both;
    }
    @keyframes cardFadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .wide-card {
      padding: 0;
      overflow: hidden;
      display: grid;
      grid-template-columns: 310px 1fr;
      transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
    }
    .wide-card:hover { transform: translateY(-3px); box-shadow: var(--shadow); border-color: var(--teal); }

    .wide-media {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 225px;
      background: linear-gradient(135deg, #0f2540 0%, #0d9488 100%);
      overflow: hidden;
    }
    .spotlight-media { min-height: 270px; }
    .wide-media img {
      width: 100%; height: 100%; object-fit: cover; display: block;
      transition: transform 0.55s ease;
    }
    .wide-card:hover .wide-media img { transform: scale(1.04); }
    .wide-initials { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 2.4rem; font-weight: 800; color: rgba(255,255,255,0.9); }

    .verified-pill,
    .spotlight-label {
      position: absolute; top: 12px; left: 12px;
      display: inline-flex; align-items: center; gap: 0.3rem;
      padding: 0.28rem 0.72rem; border-radius: 999px;
      font-size: 0.74rem; font-weight: 700;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
    }
    .verified-pill { background: rgba(255, 255, 255, 0.94); color: #0f766e; }
    .spotlight-label { background: rgba(15, 37, 64, 0.86); backdrop-filter: blur(6px); color: #99f6e4; }

    .wide-body {
      padding: 1.35rem 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }
    .spotlight-body { padding: 1.55rem 1.75rem; }

    .wide-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.85rem;
    }
    .wide-kicker {
      margin: 0 0 0.25rem;
      font-size: 0.79rem;
      font-weight: 600;
      color: var(--teal-dark);
      display: flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
    }
    .demo-tag {
      font-size: 0.69rem; font-weight: 600; color: var(--muted);
      border: 1px solid var(--border); padding: 0.08rem 0.45rem; border-radius: 999px;
    }
    .wide-top h2 { margin: 0; font-size: 1.25rem; line-height: 1.25; }
    .wide-top h2 a:hover { color: var(--teal-dark); }

    .rating-pill {
      display: inline-flex; align-items: center; gap: 0.25rem;
      padding: 0.25rem 0.6rem; border-radius: 999px;
      background: var(--surface-soft); font-size: 0.83rem; font-weight: 700;
      color: var(--heading); white-space: nowrap;
    }
    .rating-pill svg { color: var(--sand); }
    .rating-pill small { font-weight: 500; color: var(--muted); }

    .wide-desc {
      margin: 0; font-size: 0.91rem; color: var(--muted); line-height: 1.55;
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
    }
    .wide-cities { margin: 0; font-size: 0.82rem; color: var(--muted); }

    .wide-foot {
      margin-top: auto;
      padding-top: 0.9rem;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
    }
    .wide-price { display: flex; flex-direction: column; font-size: 0.76rem; color: var(--muted); }
    .wide-price strong { font-size: 1.12rem; color: var(--heading); }
    .wide-actions { display: flex; align-items: center; gap: 0.5rem; }

    .icon-fav {
      width: 36px; height: 36px; border-radius: 10px;
      border: 1px solid var(--border); background: var(--surface); color: var(--heading);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .icon-fav.active { color: #e11d48; border-color: rgba(225, 29, 72, 0.35); background: #fff1f2; }

    .skeleton-card { padding: 0; overflow: hidden; }
    .skeleton-body { padding: 1.25rem; display: flex; flex-direction: column; gap: 0.65rem; }

    .mobile-fab-filter { display: none; }

    @media (max-width: 980px) {
      .explore-shell { padding-bottom: 5.5rem; }
      .explore-layout { grid-template-columns: 1fr; gap: 1.15rem; }
      .mobile-filter-bar {
        display: flex; justify-content: space-between; align-items: center;
      }
      .mobile-count { font-size: 0.88rem; color: var(--muted); font-weight: 600; }
      .count-dot {
        min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
        background: var(--teal); color: #fff; font-size: 0.72rem;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .filter-rail { position: static; display: none; }
      .filter-rail.open { display: block; }
      .mobile-fab-filter {
        position: fixed;
        bottom: 1.15rem;
        left: 50%;
        transform: translateX(-50%);
        z-index: 60;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 46px;
        padding: 0.65rem 1.3rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: var(--navy);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.9rem;
        font-weight: 700;
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.28);
        cursor: pointer;
      }
      .fab-dot {
        min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
        background: var(--teal-btn); color: #ffffff; font-size: 0.74rem; font-weight: 700;
        display: inline-flex; align-items: center; justify-content: center;
      }
    }
    @media (max-width: 720px) {
      .editorial-grid { grid-template-columns: 1fr; }
      .wide-card { grid-template-columns: 1fr; }
      .wide-media, .spotlight-media { min-height: 205px; }
      .sort-pills { overflow-x: auto; max-width: 100%; }
    }
  `]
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
  protected readonly today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  protected readonly budgetPresets = [10000, 25000, 50000] as const;
  protected readonly sortOptions = [
    { value: 'score', label: 'Pertinence' },
    { value: 'rating', label: 'Mieux notés' },
    { value: 'price_asc', label: 'Prix croissant' },
    { value: 'price_desc', label: 'Prix décroissant' }
  ] as const;

  private readonly categoryPhotos = new Set([
    'salle', 'traiteur', 'dj-animation', 'photo-video',
    'decoration', 'patisserie', 'audiovisuel', 'transport'
  ]);
  private readonly reload$ = new Subject<void>();
  private readonly amountFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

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

  categoryImage(slug: string): string {
    return this.categoryPhotos.has(slug) ? `/images/${slug}.jpg` : '/images/hero-fes.jpg';
  }

  shortCatName(name: string): string {
    if (name === 'Photographe & Vidéaste') return 'Photo & Vidéo';
    if (name === 'Audiovisuel & Matériel') return 'Audiovisuel';
    return name;
  }

  resolveImg(url?: string | null): string | null {
    return this.proService.resolveImageUrl(url);
  }

  formatAmount(val: string | number): string {
    return this.amountFormatter.format(Number(val));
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
