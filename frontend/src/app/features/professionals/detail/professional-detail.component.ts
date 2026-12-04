import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProfessionalService } from '../../../core/services/professional.service';
import { FavoriteService } from '../../../core/services/favorite.service';
import { EventService } from '../../../core/services/event.service';
import { PlannerService } from '../../../core/services/planner.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  AvailabilityStatus,
  PriceType,
  ProfessionalCard,
  ProfessionalDetail,
  ServiceOffering
} from '../../../core/models/professional.models';
import { EventItem } from '../../../core/models/event.models';
import { ProCardComponent } from '../../../shared/components/pro-card.component';

interface GalleryPhoto {
  url: string;
  caption: string;
}

interface CalendarCell {
  iso: string;
  day: number;
  isPast: boolean;
  isToday: boolean;
  unavailableStatus: AvailabilityStatus | null;
}

interface RatingBar {
  stars: number;
  count: number;
  percent: number;
}

@Component({
  selector: 'app-professional-detail',
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule, ProCardComponent],
  host: {
    '(document:keydown.escape)': 'closeLightbox()',
    '(document:keydown.arrowleft)': 'prevLightbox()',
    '(document:keydown.arrowright)': 'nextLightbox()'
  },
  template: `
    @if (loading()) {
      <div class="container detail-page">
        <div class="skeleton" style="height: 16px; width: 220px; margin-bottom: 1.25rem"></div>
        <div class="skeleton" style="height: 38px; width: 340px; margin-bottom: 0.75rem"></div>
        <div class="skeleton" style="height: 18px; width: 280px; margin-bottom: 1.5rem"></div>
        <div class="skeleton" style="height: 440px; border-radius: 18px; margin-bottom: 2.25rem"></div>
        <div class="detail-grid">
          <div class="skeleton" style="height: 300px; border-radius: 14px"></div>
          <div class="skeleton" style="height: 340px; border-radius: 18px"></div>
        </div>
      </div>
    } @else if (error()) {
      <div class="container detail-page">
        <a routerLink="/explore" class="crumb-back">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
          Retour au catalogue
        </a>
        <div class="alert-error" style="margin-top: 1rem">{{ error() }}</div>
      </div>
    } @else if (pro(); as p) {
      <div class="container detail-page">
        <div class="page-top">
          <nav class="breadcrumb" aria-label="Fil d'Ariane">
            <a routerLink="/explore">Catalogue</a>
            @if (primaryCategory()) {
              <span class="crumb-sep" aria-hidden="true">/</span>
              <a routerLink="/explore" [queryParams]="{ categoryId: primaryCategoryId() }">{{ primaryCategory() }}</a>
            }
            <span class="crumb-sep" aria-hidden="true">/</span>
            <span class="crumb-current">{{ p.businessName }}</span>
          </nav>

          <div class="top-actions">
            <button type="button" class="ghost-action" [class.copied]="linkCopied()" (click)="copyShareLink()">
              @if (linkCopied()) {
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                Lien copié
              } @else {
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                Partager
              }
            </button>
            @if (auth.userRole() === 'ORGANIZER') {
              <button type="button" class="ghost-action" [class.saved]="isFavorite()" (click)="toggleFavorite()">
                <svg width="15" height="15" viewBox="0 0 24 24" [attr.fill]="isFavorite() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
                {{ isFavorite() ? 'Enregistré' : 'Enregistrer' }}
              </button>
            }
          </div>
        </div>

        <header class="pro-head">
          <div class="title-row">
            <h1>{{ p.businessName }}</h1>
            @if (p.verificationStatus === 'VERIFIED') {
              <span class="verified-tag" title="Identité et informations contrôlées par EventNear">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                Vérifié
              </span>
            }
            @if (p.isDemo) {
              <span class="demo-tag">Démo</span>
            }
          </div>

          <div class="sub-meta">
            @if (primaryCategory()) {
              <span class="meta-strong">{{ primaryCategory() }}</span>
              <span class="sep" aria-hidden="true">·</span>
            }
            <span class="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              {{ formatLocation(p.primaryCityName, p.address) }}
            </span>
            @if (p.reviewCount > 0) {
              <span class="sep" aria-hidden="true">·</span>
              <button type="button" class="meta-rating" (click)="scrollToSection('avis')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/></svg>
                <strong>{{ p.averageRating | number:'1.1-1' }}</strong>
                <span class="rating-link">({{ p.reviewCount }} avis)</span>
              </button>
            }
          </div>
        </header>

        @if (galleryPhotos().length > 0) {
          <div class="gallery-shell">
            <section
              class="gallery-stage"
              [class.single]="galleryPhotos().length === 1"
              [class.duo]="galleryPhotos().length === 2"
              aria-label="Galerie photos du prestataire"
            >
              @for (photo of galleryPhotos().slice(0, 3); track photo.url; let idx = $index) {
                <button
                  type="button"
                  class="gallery-tile"
                  [class.primary]="idx === 0"
                  (click)="openLightbox(idx)"
                  [attr.aria-label]="'Afficher la photo ' + (idx + 1) + ' sur ' + galleryPhotos().length"
                >
                  <img
                    [src]="photo.url"
                    [alt]="photo.caption"
                    width="800"
                    height="520"
                    [style.view-transition-name]="idx === 0 ? 'pro-cover-' + p.id : null"
                    [attr.loading]="idx === 0 ? 'eager' : 'lazy'"
                  />
                </button>
              }
            </section>

            <button type="button" class="all-photos-btn" (click)="openLightbox(0)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="5" r="1.8"/><circle cx="12" cy="5" r="1.8"/><circle cx="19" cy="5" r="1.8"/>
                <circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>
                <circle cx="5" cy="19" r="1.8"/><circle cx="12" cy="19" r="1.8"/><circle cx="19" cy="19" r="1.8"/>
              </svg>
              {{ galleryPhotos().length > 1 ? ('Voir les ' + galleryPhotos().length + ' photos') : 'Agrandir' }}
            </button>
          </div>
        }

        <nav class="section-index" aria-label="Navigation dans la fiche">
          <button type="button" (click)="scrollToSection('presentation')">Présentation</button>
          <button type="button" (click)="scrollToSection('prestations')">
            Prestations <span class="idx-count">{{ p.services.length }}</span>
          </button>
          <button type="button" (click)="scrollToSection('disponibilites')">Disponibilités</button>
          <button type="button" (click)="scrollToSection('avis')">
            Avis
            @if (p.reviewCount > 0) {
              <span class="idx-count">{{ p.reviewCount }}</span>
            }
          </button>
        </nav>

        <div class="detail-grid">
          <div class="main-col">
            <section class="section-block" id="presentation">
              <h2>Présentation</h2>
              @if (p.description) {
                <p class="lead-desc">{{ p.description }}</p>
              } @else {
                <p class="muted">Aucune description renseignée pour le moment.</p>
              }

              <dl class="facts-grid">
                <div class="fact-col">
                  <dt>Adresse</dt>
                  <dd>{{ formatLocation(p.primaryCityName, p.address) }}</dd>
                </div>

                <div class="fact-col">
                  <dt>Zones d'intervention</dt>
                  <dd class="areas-list">
                    <span class="area-item">
                      <strong>{{ p.primaryCityName }}</strong>
                      <span class="area-fee">inclus</span>
                    </span>
                    @for (area of p.areas; track area.cityId) {
                      <span class="area-item">
                        <strong>{{ area.cityName }}</strong>
                        @if (area.travelFee) {
                          <span class="area-fee">+{{ area.travelFee | number:'1.0-0' }} DH</span>
                        }
                      </span>
                    }
                  </dd>
                </div>

                <div class="fact-col">
                  <dt>Contact direct</dt>
                  <dd class="contact-links">
                    @if (p.phone) {
                      <a [href]="'tel:' + p.phone">{{ formatPhone(p.phone) }}</a>
                    }
                    @if (p.instagramHandle) {
                      <a [href]="instagramUrl(p.instagramHandle)" target="_blank" rel="noopener">{{ p.instagramHandle }}</a>
                    }
                    @if (p.websiteUrl) {
                      <a [href]="p.websiteUrl" target="_blank" rel="noopener">Site officiel</a>
                    }
                    @if (!p.phone && !p.instagramHandle && !p.websiteUrl) {
                      <span class="muted">Messagerie EventNear</span>
                    }
                  </dd>
                </div>
              </dl>
            </section>

            <section class="section-block" id="prestations">
              <div class="sec-head">
                <h2>Prestations et tarifs</h2>
                <span class="sec-meta">{{ p.services.length }} {{ p.services.length > 1 ? 'offres disponibles' : 'offre disponible' }}</span>
              </div>

              <div class="offers-list">
                @for (service of orderedServices(); track service.id) {
                  <article class="card offer-card" [class.selected]="selectedProServiceId === '' + service.id">
                    <div class="offer-head">
                      <div>
                        <span class="offer-cat">{{ service.categoryName }}</span>
                        <h3>{{ service.title }}</h3>
                      </div>
                      <div class="offer-price">
                        <strong>{{ formatPriceMain(service.priceType, service.minPrice, service.maxPrice) }}</strong>
                        <span>{{ formatPriceType(service.priceType) }}</span>
                      </div>
                    </div>

                    @if (extractIncludedItems(service.description); as items) {
                      @if (items.length > 0) {
                        <ul class="included-list">
                          @for (item of items; track item) {
                            <li>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                              <span>{{ item }}</span>
                            </li>
                          }
                        </ul>
                      } @else if (service.description) {
                        <p class="offer-desc">{{ service.description }}</p>
                      }
                    }

                    @if (service.priceType === 'PER_GUEST' && service.minPrice) {
                      <div class="budget-ref">
                        <span class="budget-ref-label">Repère estimatif</span>
                        <span>100 invités : <strong>{{ service.maxPrice ? 'dès ' : '' }}{{ formatAmount(service.minPrice * 100) }} DH</strong></span>
                        <span class="sep" aria-hidden="true">·</span>
                        <span>200 invités : <strong>{{ service.maxPrice ? 'dès ' : '' }}{{ formatAmount(service.minPrice * 200) }} DH</strong></span>
                      </div>
                    }

                    @if (p.services.length > 1 && service.images.length > 0) {
                      <div class="offer-thumbs">
                        @for (img of service.images.slice(0, 3); track img.id) {
                          <button type="button" class="offer-thumb" (click)="openLightboxByUrl(resolveImg(img.imageUrl))" [attr.aria-label]="'Voir un aperçu de ' + service.title">
                            <img [src]="resolveImg(img.imageUrl)" [alt]="service.title" width="72" height="54" loading="lazy" />
                          </button>
                        }
                      </div>
                    }

                    <div class="offer-foot">
                      <span class="updated">Tarif actualisé le {{ service.priceUpdatedAt | date:'dd/MM/yyyy' }}</span>
                      <button
                        type="button"
                        class="btn btn-sm"
                        [class.btn-accent]="selectedProServiceId === '' + service.id"
                        [class.btn-outline]="selectedProServiceId !== '' + service.id"
                        (click)="pickServiceForQuote(service)"
                      >
                        @if (selectedProServiceId === '' + service.id) {
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                          Offre sélectionnée
                        } @else {
                          Choisir cette offre
                        }
                      </button>
                    </div>
                  </article>
                } @empty {
                  <p class="muted">Aucune prestation publiée pour le moment.</p>
                }
              </div>

              @if (estimatorTargetOffer(); as estOffer) {
                <div class="card estimator-box">
                  <div class="est-head">
                    <div>
                      <span class="est-kicker">Simulateur rapide</span>
                      <h3>{{ estOffer.title }}</h3>
                    </div>
                    <strong class="est-total">{{ estimatorTotalLabel() }}</strong>
                  </div>

                  <div class="est-controls">
                    @if (estOffer.priceType === 'PER_GUEST') {
                      <div class="est-field">
                        <div class="est-label-row">
                          <label for="est-guests">Nombre d'invités</label>
                          <strong>{{ estimatorGuests() }}</strong>
                        </div>
                        <input
                          id="est-guests"
                          type="range"
                          class="est-range"
                          min="30"
                          max="500"
                          step="10"
                          [value]="estimatorGuests()"
                          (input)="onEstimatorGuestsInput($event)"
                        />
                      </div>
                    }

                    @if (p.areas.length > 0) {
                      <div class="est-field">
                        <label for="est-city">Ville de réception</label>
                        <select
                          id="est-city"
                          class="form-control est-select"
                          [ngModel]="estimatorCityId()"
                          (ngModelChange)="estimatorCityId.set(+$event)"
                        >
                          <option [value]="p.primaryCityId">{{ p.primaryCityName }} (déplacement inclus)</option>
                          @for (area of p.areas; track area.cityId) {
                            <option [value]="area.cityId">
                              {{ area.cityName }} ({{ area.travelFee ? '+' + formatAmount(area.travelFee) + ' DH' : 'inclus' }})
                            </option>
                          }
                        </select>
                      </div>
                    }
                  </div>

                  <div class="est-foot">
                    <span class="muted">
                      Estimation indicative{{ estimatorTravelFee() > 0 ? ' incluant ' + formatAmount(estimatorTravelFee()) + ' DH de déplacement' : '' }}.
                    </span>
                    @if (auth.userRole() === 'ORGANIZER') {
                      <button type="button" class="btn btn-outline btn-sm" (click)="applyEstimateToQuote()">
                        Appliquer au devis
                      </button>
                    }
                  </div>
                </div>
              }
            </section>

            <section class="section-block" id="disponibilites">
              <div class="sec-head">
                <h2>Disponibilités</h2>
                <span class="sec-meta">
                  {{ p.upcomingUnavailableDates.length === 0 ? 'Agenda ouvert' : (p.upcomingUnavailableDates.length + (p.upcomingUnavailableDates.length > 1 ? ' dates indisponibles à venir' : ' date indisponible à venir')) }}
                </span>
              </div>

              <div class="avail-layout">
                <div class="card cal-box">
                  <div class="cal-head">
                    <button type="button" class="cal-nav" (click)="shiftMonth(-1)" aria-label="Mois précédent">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div class="cal-title-wrap">
                      <strong class="cal-month">{{ calendarMonthLabel() }}</strong>
                      @if (!isCurrentMonth()) {
                        <button type="button" class="cal-today-btn" (click)="resetToCurrentMonth()">Aujourd'hui</button>
                      }
                    </div>
                    <button type="button" class="cal-nav" (click)="shiftMonth(1)" aria-label="Mois suivant">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                  </div>

                  <div class="cal-weekdays">
                    @for (wd of weekdays; track wd) { <span>{{ wd }}</span> }
                  </div>

                  <div class="cal-grid">
                    @for (pad of calendarLeadingPads(); track pad) { <span aria-hidden="true"></span> }
                    @for (cell of calendarDays(); track cell.iso) {
                      <button
                        type="button"
                        class="cal-day"
                        [class.past]="cell.isPast"
                        [class.today]="cell.isToday"
                        [class.booked]="cell.unavailableStatus === 'BOOKED'"
                        [class.blocked]="cell.unavailableStatus === 'BLOCKED_MANUAL'"
                        [class.selected]="selectedCalendarDate() === cell.iso"
                        [disabled]="cell.isPast || cell.unavailableStatus !== null"
                        [attr.title]="cellTooltip(cell)"
                        (click)="selectCalendarDay(cell.iso)"
                      >
                        {{ cell.day }}
                      </button>
                    }
                  </div>
                </div>

                <div class="avail-notes">
                  <div class="legend-row">
                    <span><i class="dot free"></i>Disponible</span>
                    <span><i class="dot booked"></i>Réservée</span>
                    <span><i class="dot blocked"></i>Bloquée</span>
                  </div>

                  @if (p.upcomingUnavailableDates.length > 0) {
                    <div class="busy-block">
                      <span class="busy-title">Prochaines dates indisponibles</span>
                      <ul class="busy-list">
                        @for (d of p.upcomingUnavailableDates.slice(0, 5); track d.id) {
                          <li>
                            <span class="busy-date">{{ formatShortDate(d.unavailableDate) }}</span>
                            <span class="busy-status" [class.is-booked]="d.status === 'BOOKED'">
                              {{ d.status === 'BOOKED' ? 'Réservée' : 'Bloquée' }}
                            </span>
                          </li>
                        }
                      </ul>
                    </div>
                  } @else {
                    <p class="muted" style="margin: 0">
                      Aucune indisponibilité signalée sur les prochaines semaines. La date est verrouillée automatiquement dès la confirmation d'une réservation.
                    </p>
                  }

                  @if (selectedCalendarDate(); as dt) {
                    <div class="picked-note">
                      <div>
                        <span class="picked-label">Date repérée</span>
                        <strong>{{ formatLongDate(dt) }}</strong>
                      </div>
                      <div class="picked-actions">
                        <button type="button" class="link-btn" (click)="useSelectedDateForQuote()">Appliquer au devis</button>
                        <button type="button" class="link-btn muted-link" (click)="selectedCalendarDate.set(null)">Effacer</button>
                      </div>
                    </div>
                  } @else {
                    <p class="cal-hint">Cliquez sur une date disponible pour la pré-remplir dans votre demande de devis.</p>
                  }
                </div>
              </div>
            </section>

            <section class="section-block" id="avis">
              <div class="sec-head">
                <h2>Avis clients</h2>
                @if (p.reviewCount > 0) {
                  <span class="sec-meta">{{ p.reviewCount }} {{ p.reviewCount > 1 ? 'évaluations vérifiées' : 'évaluation vérifiée' }}</span>
                }
              </div>

              @if (p.reviewCount > 0 || p.reviews.length > 0) {
                <div class="rating-summary">
                  <div class="rating-hero">
                    <strong class="rating-big">{{ p.averageRating | number:'1.1-1' }}</strong>
                    <div>
                      <div class="stars-row" [attr.aria-label]="'Note de ' + p.averageRating + ' sur 5'">
                        @for (n of starScale; track n) {
                          <svg width="15" height="15" viewBox="0 0 24 24" [attr.fill]="n <= roundedRating() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/>
                          </svg>
                        }
                      </div>
                      <span class="rating-sub">
                        Sur {{ p.reviewCount }} {{ p.reviewCount > 1 ? 'prestations vérifiées' : 'prestation vérifiée' }}
                      </span>
                    </div>
                  </div>

                  @if (p.reviews.length > 0) {
                    <div class="rating-bars" aria-label="Répartition des notes">
                      @for (bar of ratingDistribution(); track bar.stars) {
                        <div class="rbar-row">
                          <span class="rbar-label">{{ bar.stars }}</span>
                          <div class="rbar-track">
                            <div class="rbar-fill" [style.width.%]="bar.percent"></div>
                          </div>
                          <span class="rbar-count">{{ bar.count }}</span>
                        </div>
                      }
                    </div>
                  }
                </div>
              }

              @if (p.reviews.length > 0) {
                <div class="reviews-list">
                  @for (rev of p.reviews; track rev.id; let idx = $index) {
                    <article class="card review-card" [class.featured]="idx === 0">
                      <div class="review-head">
                        <div class="reviewer">
                          <span class="rev-avatar" aria-hidden="true">{{ initialsOf(rev.organizerName) }}</span>
                          <div>
                            <strong>{{ rev.organizerName }}</strong>
                            <span class="updated" style="display: block">{{ formatReviewMonth(rev.createdAt) }}</span>
                          </div>
                        </div>
                        <span class="rev-score" [attr.aria-label]="rev.rating + ' sur 5'">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/></svg>
                          {{ rev.rating }},0
                        </span>
                      </div>
                      @if (rev.comment) {
                        <p class="review-text">{{ rev.comment }}</p>
                      }
                    </article>
                  }
                </div>
                <p class="trust-footnote">
                  Les avis sont publiés exclusivement par des organisateurs ayant finalisé une prestation sur EventNear.
                </p>
              } @else {
                <p class="muted" style="margin: 0">
                  @if (p.reviewCount > 0) {
                    Les évaluations détaillées sont publiées exclusivement après une réservation finalisée sur EventNear.
                  } @else {
                    Aucun avis publié pour le moment. Les évaluations sont réservées aux organisateurs ayant finalisé une prestation.
                  }
                </p>
              }
            </section>
          </div>

          <aside class="side-col" id="quote-panel">
            <div class="card quote-card">
              <div class="quote-head">
                <div class="quote-head-top">
                  <span class="quote-label">Tarif indicatif</span>
                  @if (p.verificationStatus === 'VERIFIED') {
                    <span class="quote-verified">Profil vérifié</span>
                  }
                </div>
                <strong class="quote-price">{{ activePriceLabel() }}</strong>
              </div>

              @if (selectedOffer() || selectedCalendarDate()) {
                <div class="selection-recap">
                  <div class="recap-lines">
                    @if (selectedOffer(); as off) {
                      <span>Offre : <strong>{{ off.title }}</strong></span>
                    }
                    @if (selectedCalendarDate(); as dt) {
                      <span>Date : <strong>{{ formatIsoDate(dt) }}</strong></span>
                    }
                  </div>
                  <button type="button" class="recap-clear" (click)="clearQuoteSelection()" aria-label="Réinitialiser la sélection">Effacer</button>
                </div>
              }

              @if (auth.userRole() === 'ORGANIZER') {
                @if (myEvents().length === 0) {
                  <p class="muted quote-copy">Créez d'abord un événement dans votre espace pour demander un devis personnalisé en dirhams.</p>
                  <a routerLink="/organizer" class="btn btn-accent full-width">Créer un événement</a>
                } @else {
                  <div class="quote-form">
                    <div class="form-group">
                      <label for="q-event">Événement *</label>
                      <select id="q-event" class="form-control" [ngModel]="selectedEventId()" (ngModelChange)="onSelectEvent($event)">
                        <option value="">Sélectionner un événement</option>
                        @for (ev of myEvents(); track ev.id) {
                          <option [value]="ev.id">{{ ev.title }} ({{ ev.eventDate | date:'dd/MM/yyyy' }})</option>
                        }
                      </select>
                      @if (selectedEventDateConflict(); as conflict) {
                        <p class="date-conflict" role="alert">
                          Ce prestataire est déjà {{ conflict === 'BOOKED' ? 'réservé' : 'indisponible' }} à la date de votre événement.
                        </p>
                      }
                    </div>

                    @if (selectedEventServices().length > 0) {
                      <div class="form-group">
                        <label for="q-srv">Besoin concerné *</label>
                        <select id="q-srv" class="form-control" [(ngModel)]="selectedEventServiceId">
                          <option value="">Sélectionner un besoin</option>
                          @for (srv of selectedEventServices(); track srv.id) {
                            <option [value]="srv.id" [disabled]="srv.status === 'CONFIRMED'">
                              {{ srv.categoryName }}{{ srv.status === 'CONFIRMED' ? ' (déjà confirmé)' : '' }}
                            </option>
                          }
                        </select>
                      </div>
                    }

                    @if (orderedServices().length > 0) {
                      <div class="form-group">
                        <label for="q-pro-srv">Prestation</label>
                        <select id="q-pro-srv" class="form-control" [ngModel]="selectedProServiceId" (ngModelChange)="onSelectOfferDropdown($event)">
                          <option value="">Toutes prestations</option>
                          @for (srv of orderedServices(); track srv.id) {
                            <option [value]="srv.id">{{ srv.title }}</option>
                          }
                        </select>
                      </div>
                    }

                    <div class="form-group">
                      <label for="q-budget">Budget indicatif (DH)</label>
                      <input id="q-budget" type="number" class="form-control" [(ngModel)]="budgetHint" min="0" placeholder="ex. 12 000" />
                    </div>

                    <div class="form-group">
                      <label for="q-msg">Message</label>
                      <textarea id="q-msg" rows="3" class="form-control" [(ngModel)]="quoteMessage" placeholder="Précisez la date, le nombre d'invités et vos attentes..."></textarea>
                    </div>

                    <button type="button" class="btn btn-accent full-width" [disabled]="submittingQuote()" (click)="sendQuoteRequest()">
                      {{ submittingQuote() ? 'Envoi en cours...' : 'Envoyer la demande de devis' }}
                    </button>
                  </div>
                }
              } @else if (!auth.isAuthenticated()) {
                <p class="muted quote-copy">
                  Connectez-vous avec un compte organisateur pour recevoir un devis détaillé en dirhams et comparer vos propositions.
                </p>
                <div class="quote-actions">
                  <a routerLink="/login" [queryParams]="{ returnUrl: '/professionals/' + p.id }" class="btn btn-accent full-width">Demander un devis</a>
                  <a routerLink="/register" class="btn btn-outline full-width">Créer un compte</a>
                </div>
              } @else {
                <p class="muted quote-copy">
                  Les demandes de devis sont réservées aux comptes organisateurs.
                </p>
              }

              @if (p.phone || p.instagramHandle) {
                <div class="direct-box">
                  <span class="direct-label">Contact direct</span>
                  <div class="direct-links">
                    @if (p.phone) {
                      <a [href]="'tel:' + p.phone" class="direct-item">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                        <span>{{ formatPhone(p.phone) }}</span>
                      </a>
                    }
                    @if (p.instagramHandle) {
                      <a [href]="instagramUrl(p.instagramHandle)" target="_blank" rel="noopener" class="direct-item">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                        <span>{{ p.instagramHandle }}</span>
                      </a>
                    }
                  </div>
                </div>
              }

              <ul class="trust-list">
                <li>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  Demande gratuite et sans engagement
                </li>
                <li>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  Tarifs transparents en dirhams (DH)
                </li>
                <li>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  Échange direct avec le prestataire
                </li>
              </ul>
            </div>
          </aside>
        </div>

        @if (relatedPros().length > 0) {
          <section class="related-block">
            <div class="sec-head">
              <h2>Autres prestataires à {{ p.primaryCityName }}</h2>
              <a routerLink="/explore" [queryParams]="{ cityId: p.primaryCityId }" class="see-all">Voir tout le catalogue</a>
            </div>
            <div class="related-grid">
              @for (item of relatedPros(); track item.id) {
                <app-pro-card [pro]="item" [compact]="true" />
              }
            </div>
          </section>
        }
      </div>

      <div class="mobile-cta-bar" aria-label="Action rapide">
        <div class="mobile-cta-price">
          <span>Tarif indicatif</span>
          <strong>{{ activePriceLabel() }}</strong>
        </div>
        <button type="button" class="btn btn-accent btn-sm" (click)="scrollToSection('quote-panel')">
          Demander un devis
        </button>
      </div>

      @if (lightboxIndex() !== null && galleryPhotos().length > 0) {
        <div class="lightbox" role="dialog" aria-modal="true" aria-label="Galerie photos" (click)="closeLightbox()">
          <div class="lb-topbar" (click)="$event.stopPropagation()">
            <span class="lb-brand">{{ p.businessName }}</span>
            <span class="lb-counter">{{ lightboxIndex()! + 1 }} / {{ galleryPhotos().length }}</span>
            <button type="button" class="lb-close" aria-label="Fermer la galerie" (click)="closeLightbox()">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          @if (galleryPhotos().length > 1) {
            <button type="button" class="lb-nav prev" aria-label="Photo précédente" (click)="$event.stopPropagation(); prevLightbox()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            </button>
          }

          <div class="lb-center" (click)="$event.stopPropagation()">
            <figure class="lb-figure">
              <img [src]="galleryPhotos()[lightboxIndex()!].url" [alt]="galleryPhotos()[lightboxIndex()!].caption" />
              <figcaption>{{ galleryPhotos()[lightboxIndex()!].caption }}</figcaption>
            </figure>

            @if (galleryPhotos().length > 1) {
              <div class="lb-strip">
                @for (photo of galleryPhotos(); track photo.url; let idx = $index) {
                  <button type="button" class="lb-thumb" [class.active]="lightboxIndex() === idx" (click)="openLightbox(idx)">
                    <img [src]="photo.url" [alt]="photo.caption" />
                  </button>
                }
              </div>
            }
          </div>

          @if (galleryPhotos().length > 1) {
            <button type="button" class="lb-nav next" aria-label="Photo suivante" (click)="$event.stopPropagation(); nextLightbox()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
            </button>
          }
        </div>
      }
    }
  `,
  styles: [`
    .detail-page { padding: 1.4rem 1.25rem 4.25rem; }

    .page-top {
      display: flex; justify-content: space-between; align-items: center;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1.25rem;
    }
    .breadcrumb {
      display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;
      font-size: 0.84rem; color: var(--muted);
    }
    .breadcrumb a { transition: color 0.15s ease; }
    .breadcrumb a:hover { color: var(--heading); text-decoration: underline; }
    .crumb-sep { opacity: 0.4; }
    .crumb-current { color: var(--heading); font-weight: 600; }
    .crumb-back {
      display: inline-flex; align-items: center; gap: 0.4rem;
      font-size: 0.88rem; font-weight: 600; color: var(--muted);
    }
    .crumb-back:hover { color: var(--heading); }

    .top-actions { display: flex; gap: 0.5rem; }
    .ghost-action {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.42rem 0.82rem; border-radius: 9px;
      border: 1px solid var(--border); background: var(--surface);
      color: var(--heading); font-family: inherit; font-size: 0.82rem; font-weight: 600;
      cursor: pointer; transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .ghost-action:hover { background: var(--surface-soft); }
    .ghost-action.copied { color: var(--teal-dark); border-color: var(--teal); background: var(--teal-soft); }
    .ghost-action.saved { color: #e11d48; border-color: rgba(225, 29, 72, 0.38); background: rgba(225, 29, 72, 0.09); }

    .pro-head { margin-bottom: 1.35rem; }
    .title-row { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 0.45rem; }
    .title-row h1 {
      margin: 0; font-size: clamp(1.75rem, 3vw, 2.3rem);
      font-weight: 800; line-height: 1.14; letter-spacing: -0.028em;
    }
    .verified-tag {
      display: inline-flex; align-items: center; gap: 0.28rem;
      padding: 0.24rem 0.64rem; border-radius: 999px;
      background: var(--teal-soft); color: var(--teal-dark); font-size: 0.74rem; font-weight: 700;
    }
    .demo-tag {
      padding: 0.2rem 0.54rem; border-radius: 999px;
      border: 1px solid var(--border); color: var(--muted); font-size: 0.71rem; font-weight: 600;
    }
    .sub-meta {
      display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem;
      font-size: 0.91rem; color: var(--muted);
    }
    .meta-strong { color: var(--heading); font-weight: 600; }
    .meta-item { display: inline-flex; align-items: center; gap: 0.32rem; }
    .meta-item svg { opacity: 0.7; }
    .sub-meta .sep { opacity: 0.4; }
    .meta-rating {
      display: inline-flex; align-items: center; gap: 0.28rem;
      border: none; background: transparent; padding: 0; font: inherit; color: var(--muted); cursor: pointer;
    }
    .meta-rating svg { color: var(--sand); }
    .meta-rating strong { color: var(--heading); }
    .meta-rating:hover .rating-link { text-decoration: underline; color: var(--heading); }

    .gallery-shell {
      position: relative; border-radius: 18px; overflow: hidden;
      margin-bottom: 1.35rem; background: var(--surface-soft);
    }
    .gallery-stage {
      display: grid; grid-template-columns: 1.55fr 1fr; grid-template-rows: 1fr 1fr;
      gap: 0.5rem; height: 440px;
    }
    .gallery-stage.single { grid-template-columns: 1fr; grid-template-rows: 1fr; }
    .gallery-stage.duo { grid-template-columns: 1.38fr 1fr; grid-template-rows: 1fr; }
    .gallery-tile {
      border: none; padding: 0; margin: 0; overflow: hidden;
      background: #0f172a; cursor: pointer; display: block;
    }
    .gallery-stage:not(.single):not(.duo) .gallery-tile.primary { grid-row: 1 / 3; }
    .gallery-tile img {
      width: 100%; height: 100%; object-fit: cover; display: block;
      transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), filter 0.25s ease;
    }
    .gallery-tile:hover img { transform: scale(1.024); filter: brightness(0.95); }
    .all-photos-btn {
      position: absolute; right: 16px; bottom: 16px; z-index: 2;
      display: inline-flex; align-items: center; gap: 0.45rem;
      padding: 0.48rem 0.9rem; border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(8px);
      color: #fff; font-family: inherit; font-size: 0.8rem; font-weight: 600; cursor: pointer;
      transition: background-color 0.15s ease;
    }
    .all-photos-btn:hover { background: rgba(15, 23, 42, 0.94); }

    .section-index {
      display: flex; align-items: center; gap: 1.65rem; flex-wrap: wrap;
      padding: 0.25rem 0 0.95rem; margin-bottom: 2rem;
      border-bottom: 1px solid var(--border);
    }
    .section-index button {
      border: none; background: transparent; padding: 0;
      display: inline-flex; align-items: center; gap: 0.38rem;
      font-family: inherit; font-size: 0.88rem; font-weight: 600; color: var(--muted);
      cursor: pointer; transition: color 0.15s ease;
    }
    .section-index button:hover { color: var(--heading); }
    .idx-count {
      font-size: 0.75rem; font-weight: 600; color: var(--muted);
      font-variant-numeric: tabular-nums;
      padding: 0.08rem 0.42rem; border-radius: 999px; background: var(--surface-soft);
    }

    .detail-grid {
      display: grid; grid-template-columns: minmax(0, 1fr) 380px;
      gap: 3rem; align-items: start;
    }

    .main-col { display: flex; flex-direction: column; gap: 2.5rem; min-width: 0; }
    .section-block {
      padding-bottom: 2.5rem; border-bottom: 1px solid var(--border);
      scroll-margin-top: 92px;
    }
    .section-block:last-child { border-bottom: none; padding-bottom: 0; }
    .section-block h2 { margin: 0 0 0.9rem; font-size: 1.24rem; font-weight: 700; letter-spacing: -0.018em; }

    .sec-head {
      display: flex; justify-content: space-between; align-items: baseline;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1.1rem;
    }
    .sec-head h2 { margin: 0; }
    .sec-meta { font-size: 0.84rem; color: var(--muted); }

    .lead-desc {
      margin: 0 0 1.6rem; max-width: 66ch;
      font-size: 0.98rem; line-height: 1.75; color: var(--text);
    }

    .facts-grid {
      margin: 0; padding-top: 1.35rem; border-top: 1px solid var(--border);
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.4rem;
    }
    .fact-col dt {
      font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--muted); margin-bottom: 0.4rem;
    }
    .fact-col dd { margin: 0; font-size: 0.89rem; color: var(--heading); line-height: 1.5; }
    .areas-list { display: flex; flex-direction: column; gap: 0.3rem; }
    .area-item { display: inline-flex; align-items: baseline; gap: 0.45rem; }
    .area-item strong { font-weight: 600; }
    .area-fee { font-size: 0.79rem; color: var(--muted); font-variant-numeric: tabular-nums; }
    .contact-links { display: flex; flex-direction: column; gap: 0.25rem; }
    .contact-links a { color: var(--teal-dark); font-weight: 600; font-variant-numeric: tabular-nums; }
    .contact-links a:hover { text-decoration: underline; }

    .offers-list { display: flex; flex-direction: column; gap: 1.05rem; }
    .offer-card {
      padding: 1.45rem 1.55rem; border-radius: 15px;
      border-left: 3px solid transparent;
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .offer-card:hover { box-shadow: var(--shadow-sm); }
    .offer-card.selected { border-color: var(--teal); border-left-color: var(--teal); box-shadow: var(--shadow-sm); }
    .offer-head {
      display: flex; justify-content: space-between; align-items: flex-start;
      gap: 1.25rem; flex-wrap: wrap; margin-bottom: 0.95rem;
    }
    .offer-cat { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .offer-head h3 { margin: 0.22rem 0 0; font-size: 1.08rem; font-weight: 700; }
    .offer-price { text-align: right; font-variant-numeric: tabular-nums; }
    .offer-price strong { display: block; font-size: 1.18rem; font-weight: 800; color: var(--heading); }
    .offer-price span { font-size: 0.78rem; color: var(--muted); }

    .included-list {
      list-style: none; margin: 0 0 1.05rem; padding: 0;
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem 1.1rem;
    }
    .included-list li { display: flex; align-items: flex-start; gap: 0.45rem; font-size: 0.89rem; color: var(--text); }
    .included-list svg { color: var(--teal); margin-top: 0.2rem; flex-shrink: 0; }
    .offer-desc { margin: 0 0 1.05rem; font-size: 0.91rem; color: var(--muted); line-height: 1.62; }

    .budget-ref {
      display: flex; align-items: center; flex-wrap: wrap; gap: 0.45rem;
      padding: 0.6rem 0.85rem; margin-bottom: 1rem; border-radius: 10px;
      background: var(--surface-soft); font-size: 0.82rem; color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .budget-ref-label {
      font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.05em; color: var(--muted); margin-right: 0.25rem;
    }
    .budget-ref strong { color: var(--heading); font-weight: 700; }
    .budget-ref .sep { opacity: 0.4; }

    .offer-thumbs { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .offer-thumb {
      width: 92px; height: 62px; padding: 0; border-radius: 8px; overflow: hidden;
      border: 1px solid var(--border); background: var(--surface-soft); cursor: pointer;
    }
    .offer-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.25s ease; }
    .offer-thumb:hover img { transform: scale(1.06); }

    .offer-foot {
      padding-top: 0.85rem; border-top: 1px solid var(--border);
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap;
    }
    .updated { font-size: 0.78rem; color: var(--muted); }

    .estimator-box {
      margin-top: 1.25rem; padding: 1.25rem 1.35rem; border-radius: var(--radius);
      background: var(--surface-soft); display: flex; flex-direction: column; gap: 1rem;
    }
    .est-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .est-kicker {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--teal-dark); margin-bottom: 0.15rem;
    }
    .est-head h3 { margin: 0; font-size: 1rem; }
    .est-total {
      font-family: 'Plus Jakarta Sans', sans-serif; font-size: 1.22rem; font-weight: 800;
      color: var(--teal-dark); font-variant-numeric: tabular-nums; white-space: nowrap;
    }
    .est-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.9rem; align-items: end; }
    .est-field { display: flex; flex-direction: column; gap: 0.35rem; }
    .est-field label { font-size: 0.82rem; font-weight: 600; color: var(--heading); }
    .est-label-row { display: flex; justify-content: space-between; align-items: center; font-variant-numeric: tabular-nums; }
    .est-range { width: 100%; accent-color: var(--teal); cursor: pointer; }
    .est-select { min-height: 40px; padding: 0.45rem 0.75rem; font-size: 0.88rem; background: var(--surface); }
    .est-foot { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }

    .avail-layout {
      display: grid; grid-template-columns: 316px 1fr; gap: 1.6rem; align-items: start;
    }
    .cal-box { padding: 1.1rem 1.15rem; border-radius: 15px; }
    .cal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem; }
    .cal-title-wrap { display: flex; flex-direction: column; align-items: center; gap: 0.12rem; }
    .cal-month { text-transform: capitalize; font-size: 0.93rem; color: var(--heading); }
    .cal-today-btn {
      border: none; background: transparent; padding: 0;
      font-family: inherit; font-size: 0.72rem; font-weight: 600; color: var(--teal-dark); cursor: pointer;
    }
    .cal-today-btn:hover { text-decoration: underline; }
    .cal-nav {
      width: 30px; height: 30px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--surface); color: var(--heading);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .cal-nav:hover { background: var(--surface-soft); }
    .cal-weekdays, .cal-grid {
      display: grid; grid-template-columns: repeat(7, 1fr); gap: 0.26rem; text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .cal-weekdays { margin-bottom: 0.35rem; font-size: 0.71rem; font-weight: 700; color: var(--muted); }
    .cal-day {
      height: 34px; border-radius: 8px; border: 1px solid transparent;
      background: transparent; color: var(--heading);
      font-family: inherit; font-size: 0.82rem; font-weight: 500; cursor: pointer;
      transition: background-color 0.14s ease, border-color 0.14s ease;
    }
    .cal-day:hover:not(:disabled) { background: var(--surface-soft); border-color: var(--border); }
    .cal-day.today { font-weight: 700; border-color: var(--teal); color: var(--teal-dark); }
    .cal-day.past { color: var(--muted); opacity: 0.32; cursor: default; }
    .cal-day.booked {
      background: repeating-linear-gradient(-45deg, var(--amber-soft), var(--amber-soft) 4px, transparent 4px, transparent 8px);
      color: var(--amber); font-weight: 600; text-decoration: line-through; cursor: not-allowed;
    }
    .cal-day.blocked {
      background: var(--surface-soft); color: var(--muted);
      text-decoration: line-through; opacity: 0.72; cursor: not-allowed;
    }
    .cal-day.selected { background: var(--navy); border-color: var(--navy); color: #fff; font-weight: 700; }

    .avail-notes { display: flex; flex-direction: column; gap: 1.05rem; padding-top: 0.2rem; }
    .legend-row { display: flex; flex-wrap: wrap; gap: 0.95rem; font-size: 0.82rem; color: var(--text); }
    .legend-row span { display: inline-flex; align-items: center; gap: 0.42rem; }
    .dot { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
    .dot.free { border: 1px solid var(--input-border); background: var(--surface); }
    .dot.booked { background: var(--amber-soft); border: 1px solid var(--amber); }
    .dot.blocked { background: var(--surface-soft); border: 1px solid var(--border); }

    .busy-title { display: block; font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); margin-bottom: 0.55rem; }
    .busy-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.42rem; }
    .busy-list li {
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
      padding: 0.48rem 0.75rem; border-radius: 9px; background: var(--surface-soft); font-size: 0.84rem;
    }
    .busy-date { color: var(--heading); font-weight: 600; text-transform: capitalize; font-variant-numeric: tabular-nums; }
    .busy-status { font-size: 0.76rem; font-weight: 600; color: var(--muted); }
    .busy-status.is-booked { color: var(--amber); }

    .picked-note {
      padding: 0.85rem 1rem; border-radius: 12px;
      border: 1px solid var(--border); background: var(--surface);
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap;
    }
    .picked-label { display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
    .picked-note strong { font-size: 0.88rem; color: var(--heading); text-transform: capitalize; }
    .picked-actions { display: flex; gap: 0.8rem; }
    .link-btn {
      border: none; background: transparent; padding: 0;
      color: var(--teal-dark); font-family: inherit; font-size: 0.82rem; font-weight: 600;
      cursor: pointer; text-decoration: underline;
    }
    .link-btn.muted-link { color: var(--muted); text-decoration: none; }
    .link-btn.muted-link:hover { color: var(--heading); }
    .cal-hint { margin: 0; font-size: 0.82rem; color: var(--muted); line-height: 1.5; }

    .rating-summary {
      display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2rem; align-items: center;
      padding: 1.2rem 1.35rem; border-radius: 14px;
      border: 1px solid var(--border); background: var(--surface);
      margin-bottom: 1.2rem;
    }
    .rating-hero { display: flex; align-items: center; gap: 1rem; }
    .rating-big {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 2.4rem; font-weight: 800; line-height: 1; color: var(--heading);
      font-variant-numeric: tabular-nums;
    }
    .stars-row { display: inline-flex; gap: 0.16rem; color: var(--sand); margin-bottom: 0.2rem; }
    .rating-sub { display: block; font-size: 0.82rem; color: var(--muted); }

    .rating-bars { display: flex; flex-direction: column; gap: 0.3rem; max-width: 280px; justify-self: end; width: 100%; }
    .rbar-row {
      display: grid; grid-template-columns: 14px 1fr 20px; gap: 0.55rem; align-items: center;
      font-size: 0.76rem; color: var(--muted); font-variant-numeric: tabular-nums;
    }
    .rbar-label { font-weight: 600; text-align: right; }
    .rbar-track { height: 6px; border-radius: 999px; background: var(--surface-soft); overflow: hidden; }
    .rbar-fill { height: 100%; border-radius: 999px; background: var(--heading); opacity: 0.78; }
    .rbar-count { text-align: right; }

    .reviews-list { display: flex; flex-direction: column; gap: 0.9rem; }
    .review-card { padding: 1.3rem 1.4rem; border-radius: var(--radius); }
    .review-card.featured {
      border-left: 3px solid var(--sand);
      background: var(--surface);
      padding: 1.5rem 1.6rem;
    }
    .review-card.featured .review-text { font-size: 0.98rem; color: var(--heading); line-height: 1.68; }
    .review-head { display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; margin-bottom: 0.65rem; }
    .reviewer { display: flex; align-items: center; gap: 0.65rem; }
    .rev-avatar {
      width: 36px; height: 36px; border-radius: 50%;
      background: var(--surface-soft); border: 1px solid var(--border); color: var(--heading);
      font-weight: 700; font-size: 0.79rem; display: inline-flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .rev-score {
      display: inline-flex; align-items: center; gap: 0.24rem;
      font-size: 0.82rem; font-weight: 700; color: var(--heading); font-variant-numeric: tabular-nums;
    }
    .rev-score svg { color: var(--sand); }
    .review-text { margin: 0; max-width: 64ch; font-size: 0.91rem; color: var(--text); line-height: 1.64; }
    .trust-footnote { margin: 0.9rem 0 0; font-size: 0.79rem; color: var(--muted); }

    .side-col { position: sticky; top: 88px; scroll-margin-top: 92px; }
    .quote-card { padding: 1.6rem; border-radius: 18px; box-shadow: var(--shadow); }
    .quote-head { padding-bottom: 1.05rem; margin-bottom: 1.1rem; border-bottom: 1px solid var(--border); }
    .quote-head-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .quote-label { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .quote-verified { font-size: 0.74rem; font-weight: 600; color: var(--teal-dark); }
    .quote-price {
      display: block; font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.44rem; font-weight: 800; color: var(--heading); margin-top: 0.25rem;
      font-variant-numeric: tabular-nums;
    }

    .selection-recap {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 0.65rem;
      padding: 0.72rem 0.85rem; margin-bottom: 1.05rem; border-radius: 10px;
      background: var(--surface-soft); font-size: 0.82rem; color: var(--text);
    }
    .recap-lines { display: flex; flex-direction: column; gap: 0.2rem; }
    .recap-lines strong { color: var(--heading); }
    .recap-clear {
      border: none; background: transparent; padding: 0;
      font-family: inherit; font-size: 0.76rem; font-weight: 600; color: var(--muted); cursor: pointer;
    }
    .date-conflict {
      margin: 0.45rem 0 0; padding: 0.5rem 0.72rem; border-radius: var(--radius-sm);
      background: var(--danger-soft); color: var(--danger);
      font-size: 0.81rem; font-weight: 600; line-height: 1.4;
    }
    .recap-clear:hover { color: var(--heading); text-decoration: underline; }

    .quote-copy { margin: 0 0 1.1rem; font-size: 0.89rem; line-height: 1.58; }
    .quote-actions { display: flex; flex-direction: column; gap: 0.55rem; }

    .direct-box {
      margin-top: 1.2rem; padding-top: 1.05rem; border-top: 1px solid var(--border);
    }
    .direct-label {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--muted); margin-bottom: 0.55rem;
    }
    .direct-links { display: flex; flex-direction: column; gap: 0.4rem; }
    .direct-item {
      display: inline-flex; align-items: center; gap: 0.5rem;
      font-size: 0.87rem; font-weight: 600; color: var(--heading);
      font-variant-numeric: tabular-nums; transition: color 0.15s ease;
    }
    .direct-item svg { color: var(--teal); flex-shrink: 0; }
    .direct-item:hover { color: var(--teal-dark); }

    .trust-list {
      list-style: none; margin: 1.15rem 0 0; padding: 1rem 0 0; border-top: 1px solid var(--border);
      display: flex; flex-direction: column; gap: 0.42rem;
    }
    .trust-list li {
      display: flex; align-items: center; gap: 0.45rem;
      font-size: 0.79rem; color: var(--muted);
    }
    .trust-list svg { color: var(--teal); flex-shrink: 0; }

    .related-block { margin-top: 3.4rem; padding-top: 2.35rem; border-top: 1px solid var(--border); }
    .see-all { font-size: 0.88rem; font-weight: 600; color: var(--teal-dark); }
    .see-all:hover { text-decoration: underline; }
    .related-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; }

    .muted { color: var(--muted); font-size: 0.89rem; }
    .full-width { width: 100%; }

    .mobile-cta-bar { display: none; }

    @media (max-width: 960px) {
      .detail-page { padding-bottom: 5.5rem; }
      .detail-grid { grid-template-columns: 1fr; gap: 2.25rem; }
      .side-col { position: static; }
      .gallery-stage { height: 340px; }
      .avail-layout { grid-template-columns: 1fr; }
      .rating-summary { grid-template-columns: 1fr; gap: 1.1rem; }
      .rating-bars { justify-self: start; max-width: 100%; }
      .related-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .mobile-cta-bar {
        position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
        display: flex; justify-content: space-between; align-items: center; gap: 1rem;
        padding: 0.78rem 1.25rem;
        background: var(--nav-bg); backdrop-filter: blur(12px);
        border-top: 1px solid var(--border); box-shadow: 0 -6px 20px rgba(15, 23, 42, 0.08);
      }
      .mobile-cta-price span { display: block; font-size: 0.72rem; color: var(--muted); }
      .mobile-cta-price strong { font-size: 1rem; color: var(--heading); font-variant-numeric: tabular-nums; }
    }
    @media (max-width: 640px) {
      .facts-grid, .included-list, .related-grid { grid-template-columns: 1fr; }
      .gallery-stage, .gallery-stage.duo {
        display: flex; overflow-x: auto; scroll-snap-type: x mandatory;
        height: 260px; gap: 0.45rem; scrollbar-width: none;
      }
      .gallery-stage::-webkit-scrollbar { display: none; }
      .gallery-stage .gallery-tile { flex: 0 0 100%; scroll-snap-align: start; height: 100%; }
      .section-index { gap: 1.1rem; }
    }
  `]
})
export class ProfessionalDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly proService = inject(ProfessionalService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly eventService = inject(EventService);
  private readonly plannerService = inject(PlannerService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly pro = signal<ProfessionalDetail | null>(null);
  protected readonly relatedPros = signal<ProfessionalCard[]>([]);
  protected readonly myEvents = signal<EventItem[]>([]);
  protected readonly selectedEventId = signal<string>('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly isFavorite = signal(false);
  protected readonly linkCopied = signal(false);
  protected readonly submittingQuote = signal(false);
  protected readonly lightboxIndex = signal<number | null>(null);
  protected readonly calendarBase = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly selectedCalendarDate = signal<string | null>(null);
  protected readonly selectedOfferId = signal<string>('');
  protected readonly estimatorGuests = signal(150);
  protected readonly estimatorCityId = signal<number>(0);

  protected selectedEventServiceId = '';
  protected selectedProServiceId = '';
  protected budgetHint: number | null = null;
  protected quoteMessage = '';

  protected readonly weekdays = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'] as const;
  protected readonly starScale = [1, 2, 3, 4, 5] as const;

  private readonly amountFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  private readonly monthFormatter = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
  private readonly shortDateFormatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  private readonly longDateFormatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  private readonly todayDate = new Date();
  private readonly todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  protected readonly orderedServices = computed<ServiceOffering[]>(() =>
    [...(this.pro()?.services ?? [])].sort((a, b) => a.id - b.id)
  );

  protected readonly primaryCategory = computed(() => this.orderedServices()[0]?.categoryName ?? '');
  protected readonly primaryCategoryId = computed(() => this.orderedServices()[0]?.categoryId ?? null);

  protected readonly galleryPhotos = computed<GalleryPhoto[]>(() => {
    const services = this.orderedServices();
    const seen = new Set<string>();
    const photos: GalleryPhoto[] = [];
    for (const s of services) {
      for (const img of s.images ?? []) {
        const resolved = this.proService.resolveImageUrl(img.imageUrl);
        if (resolved && !seen.has(resolved)) {
          seen.add(resolved);
          photos.push({ url: resolved, caption: s.title });
        }
      }
    }
    return photos;
  });

  protected readonly selectedOffer = computed<ServiceOffering | null>(() => {
    const id = Number(this.selectedOfferId());
    if (!id) return null;
    return this.pro()?.services.find((s) => s.id === id) ?? null;
  });

  protected readonly activePriceLabel = computed(() => {
    const picked = this.selectedOffer();
    if (picked) {
      const main = this.formatPriceMain(picked.priceType, picked.minPrice, picked.maxPrice);
      return picked.priceType === 'PER_GUEST' ? `${main} / invité` : main;
    }
    const services = this.pro()?.services ?? [];
    const priced = services
      .filter((s) => s.minPrice != null)
      .sort((a, b) => Number(a.minPrice) - Number(b.minPrice));
    if (priced.length === 0) return 'Sur devis';
    const first = priced[0];
    const amt = this.amountFormatter.format(Number(first.minPrice));
    if (first.priceType === 'PER_GUEST') return `${amt} DH / invité`;
    return `À partir de ${amt} DH`;
  });

  protected readonly estimatorTargetOffer = computed<ServiceOffering | null>(() => {
    const picked = this.selectedOffer();
    if (picked && picked.minPrice != null && picked.priceType !== 'ON_QUOTE') return picked;
    return this.orderedServices().find((s) => s.minPrice != null && s.priceType !== 'ON_QUOTE') ?? null;
  });

  protected readonly estimatorTravelFee = computed<number>(() => {
    const p = this.pro();
    const cityId = this.estimatorCityId();
    if (!p || !cityId || cityId === p.primaryCityId) return 0;
    const area = p.areas.find((a) => a.cityId === cityId);
    return area?.travelFee ? Number(area.travelFee) : 0;
  });

  protected readonly estimatorTotalMin = computed<number>(() => {
    const offer = this.estimatorTargetOffer();
    if (!offer || offer.minPrice == null) return 0;
    const base = offer.priceType === 'PER_GUEST'
      ? Number(offer.minPrice) * this.estimatorGuests()
      : Number(offer.minPrice);
    return Math.round(base + this.estimatorTravelFee());
  });

  protected readonly estimatorTotalLabel = computed<string>(() => {
    const offer = this.estimatorTargetOffer();
    if (!offer || offer.minPrice == null) return 'Sur devis';
    const minTotal = this.estimatorTotalMin();
    if (offer.maxPrice != null && (offer.priceType === 'PER_GUEST' || offer.priceType === 'INDICATIVE' || offer.priceType === 'STARTING_FROM')) {
      const maxBase = offer.priceType === 'PER_GUEST'
        ? Number(offer.maxPrice) * this.estimatorGuests()
        : Number(offer.maxPrice);
      const maxTotal = Math.round(maxBase + this.estimatorTravelFee());
      return `${this.amountFormatter.format(minTotal)} - ${this.amountFormatter.format(maxTotal)} DH`;
    }
    return `${this.amountFormatter.format(minTotal)} DH`;
  });

  protected readonly roundedRating = computed(() => Math.round(Number(this.pro()?.averageRating ?? 0)));

  protected readonly ratingDistribution = computed<RatingBar[]>(() => {
    const reviews = this.pro()?.reviews ?? [];
    const total = reviews.length;
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = reviews.filter((r) => r.rating === stars).length;
      return {
        stars,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0
      };
    });
  });

  protected readonly selectedEventServices = computed(() => {
    const id = Number(this.selectedEventId());
    return this.myEvents().find((e) => e.id === id)?.services ?? [];
  });

  protected readonly selectedEventDateConflict = computed<AvailabilityStatus | null>(() => {
    const id = Number(this.selectedEventId());
    const ev = this.myEvents().find((e) => e.id === id);
    if (!ev) return null;
    const hit = (this.pro()?.upcomingUnavailableDates ?? []).find((u) => u.unavailableDate === ev.eventDate);
    return hit?.status ?? null;
  });

  protected readonly calendarMonthLabel = computed(() => this.monthFormatter.format(this.calendarBase()));

  protected readonly isCurrentMonth = computed(() => {
    const base = this.calendarBase();
    return base.getFullYear() === this.todayDate.getFullYear() && base.getMonth() === this.todayDate.getMonth();
  });

  protected readonly calendarLeadingPads = computed(() => {
    const firstDay = this.calendarBase().getDay();
    return Array.from({ length: (firstDay + 6) % 7 }, (_, i) => i);
  });

  protected readonly calendarDays = computed<CalendarCell[]>(() => {
    const base = this.calendarBase();
    const year = base.getFullYear();
    const month = base.getMonth();
    const daysCount = new Date(year, month + 1, 0).getDate();
    const unavailable = new Map<string, AvailabilityStatus>();
    for (const item of this.pro()?.upcomingUnavailableDates ?? []) {
      unavailable.set(item.unavailableDate, item.status);
    }

    const cells: CalendarCell[] = [];
    for (let day = 1; day <= daysCount; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        iso,
        day,
        isPast: iso < this.todayIso,
        isToday: iso === this.todayIso,
        unavailableStatus: unavailable.get(iso) ?? null
      });
    }
    return cells;
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = Number(params.get('id'));
        if (!id) return;
        this.loadProfile(id);
      });
  }

  private loadProfile(id: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.lightboxIndex.set(null);
    this.selectedCalendarDate.set(null);
    this.selectedOfferId.set('');
    this.selectedProServiceId = '';
    this.relatedPros.set([]);
    this.resetToCurrentMonth();

    this.proService.getPublicDetail(id).subscribe({
      next: (data) => {
        this.pro.set(data);
        this.estimatorCityId.set(data.primaryCityId);
        this.loading.set(false);
        this.proService.search({ cityId: data.primaryCityId, sortBy: 'score' }).subscribe({
          next: (list) => this.relatedPros.set(list.filter((item) => item.id !== data.id).slice(0, 3)),
          error: () => {}
        });
        if (this.auth.userRole() === 'ORGANIZER') {
          this.favoriteService.list().subscribe({
            next: (favs) => this.isFavorite.set(favs.some((f) => f.id === id)),
            error: () => {}
          });
          this.eventService.listMyEvents().subscribe({
            next: (events) => this.myEvents.set(events),
            error: () => {}
          });
        }
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Prestataire introuvable.');
        this.loading.set(false);
      }
    });
  }

  scrollToSection(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  formatLocation(city: string, address?: string | null): string {
    if (!address || !address.trim()) return city;
    const cleanAddr = address.trim();
    const norm = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (norm(cleanAddr).includes(norm(city))) {
      return cleanAddr;
    }
    return `${cleanAddr}, ${city}`;
  }

  formatPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 10) {
      return digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
    }
    return phone;
  }

  formatAmount(value: number): string {
    return this.amountFormatter.format(value);
  }

  extractIncludedItems(desc?: string | null): string[] {
    if (!desc || desc.length > 240) return [];
    const cleaned = desc.trim().replace(/\.$/, '');
    const rawParts = cleaned
      .split(/,(?!\d)\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 3);

    const parts: string[] = [];
    rawParts.forEach((seg, idx) => {
      if (idx === rawParts.length - 1 && /\s+et\s+/i.test(seg)) {
        const pair = seg.split(/\s+et\s+/i).map((s) => s.trim());
        if (pair.length === 2 && pair[0].split(/\s+/).length >= 2 && pair[1].split(/\s+/).length >= 2) {
          parts.push(pair[0], pair[1]);
          return;
        }
      }
      parts.push(seg);
    });

    const filtered = parts.filter((s) => s.length >= 3 && s.length <= 68);
    if (filtered.length < 3 || filtered.length > 8) return [];
    return filtered.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  }

  shiftMonth(delta: number): void {
    const base = this.calendarBase();
    this.calendarBase.set(new Date(base.getFullYear(), base.getMonth() + delta, 1));
  }

  resetToCurrentMonth(): void {
    this.calendarBase.set(new Date(this.todayDate.getFullYear(), this.todayDate.getMonth(), 1));
  }

  selectCalendarDay(iso: string): void {
    this.selectedCalendarDate.set(this.selectedCalendarDate() === iso ? null : iso);
  }

  cellTooltip(cell: CalendarCell): string | null {
    if (cell.unavailableStatus === 'BOOKED') return 'Date déjà réservée';
    if (cell.unavailableStatus === 'BLOCKED_MANUAL') return 'Date bloquée par le prestataire';
    return null;
  }

  useSelectedDateForQuote(): void {
    const picked = this.selectedCalendarDate();
    if (!picked) return;
    if (!this.quoteMessage.trim()) {
      this.quoteMessage = `Bonjour, je souhaite vérifier votre disponibilité pour le ${this.formatIsoDate(picked)}.`;
    }
    this.scrollToSection('quote-panel');
  }

  formatIsoDate(iso: string): string {
    const [y, m, d] = iso.split('-');
    return d && m && y ? `${d}/${m}/${y}` : iso;
  }

  formatShortDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return this.shortDateFormatter.format(new Date(y, m - 1, d));
  }

  formatLongDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return this.longDateFormatter.format(new Date(y, m - 1, d));
  }

  formatReviewMonth(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '';
    return this.monthFormatter.format(parsed);
  }

  initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  instagramUrl(handle: string): string {
    const clean = handle.replace(/^@/, '').trim();
    return `https://instagram.com/${encodeURIComponent(clean)}`;
  }

  openLightbox(index: number): void {
    this.lightboxIndex.set(index);
  }

  openLightboxByUrl(url: string): void {
    const idx = this.galleryPhotos().findIndex((p) => p.url === url);
    this.lightboxIndex.set(idx >= 0 ? idx : 0);
  }

  closeLightbox(): void {
    this.lightboxIndex.set(null);
  }

  prevLightbox(): void {
    const current = this.lightboxIndex();
    const total = this.galleryPhotos().length;
    if (current === null || total < 2) return;
    this.lightboxIndex.set((current - 1 + total) % total);
  }

  nextLightbox(): void {
    const current = this.lightboxIndex();
    const total = this.galleryPhotos().length;
    if (current === null || total < 2) return;
    this.lightboxIndex.set((current + 1) % total);
  }

  pickServiceForQuote(service: ServiceOffering): void {
    const id = String(service.id);
    if (this.selectedProServiceId === id) {
      this.selectedProServiceId = '';
      this.selectedOfferId.set('');
      return;
    }
    this.selectedProServiceId = id;
    this.selectedOfferId.set(id);
    if (service.minPrice != null && service.priceType !== 'PER_GUEST') {
      this.budgetHint = Number(service.minPrice);
    }
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      this.scrollToSection('quote-panel');
    }
  }

  onSelectOfferDropdown(id: string): void {
    this.selectedProServiceId = id;
    this.selectedOfferId.set(id);
  }

  clearQuoteSelection(): void {
    this.selectedProServiceId = '';
    this.selectedOfferId.set('');
    this.selectedCalendarDate.set(null);
  }

  copyShareLink(): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).then(
        () => {
          this.linkCopied.set(true);
          this.toast.success('Lien de la fiche copié.');
          setTimeout(() => this.linkCopied.set(false), 2200);
        },
        () => this.toast.info(window.location.href)
      );
    }
  }

  onSelectEvent(eventId: string): void {
    this.selectedEventId.set(eventId);
    const ev = this.myEvents().find((e) => String(e.id) === eventId);
    if (ev) {
      if (ev.guestCount > 0) {
        this.estimatorGuests.set(Math.min(500, Math.max(30, ev.guestCount)));
      }
      const p = this.pro();
      if (p && (ev.cityId === p.primaryCityId || p.areas.some((a) => a.cityId === ev.cityId))) {
        this.estimatorCityId.set(ev.cityId);
      }
    }
    const services = this.selectedEventServices();
    const proCatIds = new Set((this.pro()?.services ?? []).map((s) => s.categoryId));
    const matched = services.find((srv) => proCatIds.has(srv.categoryId));
    this.selectedEventServiceId = matched ? String(matched.id) : '';
  }

  onEstimatorGuestsInput(event: Event): void {
    this.estimatorGuests.set(Number((event.target as HTMLInputElement).value));
  }

  applyEstimateToQuote(): void {
    const offer = this.estimatorTargetOffer();
    if (!offer) return;
    this.selectedProServiceId = String(offer.id);
    this.selectedOfferId.set(String(offer.id));
    this.budgetHint = this.estimatorTotalMin();
    this.toast.info(`Estimation de ${this.amountFormatter.format(this.budgetHint)} DH appliquée au devis.`);
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      this.scrollToSection('quote-panel');
    }
  }

  sendQuoteRequest(): void {
    const currentPro = this.pro();
    const eventId = Number(this.selectedEventId());
    const eventServiceId = Number(this.selectedEventServiceId);
    if (!currentPro || !eventId || !eventServiceId) {
      this.toast.error('Sélectionnez un événement et un besoin concerné.');
      return;
    }

    this.submittingQuote.set(true);
    this.plannerService.sendQuoteRequest(eventId, {
      eventServiceId,
      professionalId: currentPro.id,
      serviceId: this.selectedProServiceId ? Number(this.selectedProServiceId) : null,
      budgetHint: this.budgetHint,
      message: this.quoteMessage
    }).subscribe({
      next: () => {
        this.submittingQuote.set(false);
        this.toast.success('Demande de devis envoyée avec succès.');
        this.quoteMessage = '';
        this.budgetHint = null;
      },
      error: (err) => {
        this.submittingQuote.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'envoi de la demande.");
      }
    });
  }

  toggleFavorite(): void {
    const current = this.pro();
    if (!current) return;
    if (this.isFavorite()) {
      this.favoriteService.remove(current.id).subscribe(() => {
        this.isFavorite.set(false);
        this.toast.info('Retiré de vos favoris.');
      });
    } else {
      this.favoriteService.add(current.id).subscribe(() => {
        this.isFavorite.set(true);
        this.toast.success('Ajouté à vos favoris.');
      });
    }
  }

  resolveImg(url: string): string {
    return this.proService.resolveImageUrl(url) ?? '';
  }

  formatPriceMain(type: PriceType, min?: number | null, max?: number | null): string {
    if (type === 'ON_QUOTE' || min === null || min === undefined) return 'Sur devis';
    const minStr = this.amountFormatter.format(min);
    if (type === 'PER_GUEST') {
      return max ? `${minStr} - ${this.amountFormatter.format(max)} DH` : `${minStr} DH`;
    }
    if (type === 'INDICATIVE' && max) return `${minStr} - ${this.amountFormatter.format(max)} DH`;
    if (type === 'STARTING_FROM' && max) return `${minStr} - ${this.amountFormatter.format(max)} DH`;
    return `${minStr} DH`;
  }

  formatPriceType(type: PriceType): string {
    const labels: Record<PriceType, string> = {
      FIXED: 'Prix fixe',
      PER_GUEST: 'par invité',
      STARTING_FROM: 'à partir de',
      INDICATIVE: 'tarif indicatif',
      ON_QUOTE: 'personnalisé'
    };
    return labels[type];
  }
}
