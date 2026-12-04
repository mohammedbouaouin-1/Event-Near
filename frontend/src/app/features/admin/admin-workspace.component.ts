import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  AdminCategory,
  AdminCity,
  AdminEventType,
  AdminProfessional,
  AdminService,
  GlobalStats
} from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { ReferentialService } from '../../core/services/referential.service';
import { extractApiError } from '../../core/utils/api-error.util';
import { User, UserRole } from '../../core/models/auth.models';
import { ModerationStatus, ReviewItem, VerificationStatus } from '../../core/models/professional.models';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

type AdminTab = 'overview' | 'professionals' | 'referentials' | 'moderation';
type ProStatusFilter = 'ALL' | VerificationStatus;
type ReviewStatusFilter = 'ALL' | ModerationStatus;
type UserRoleFilter = 'ALL' | UserRole;

@Component({
  selector: 'app-admin-workspace',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    KpiCardComponent,
    EmptyStateComponent,
    IconComponent,
    ConfirmDialogComponent
  ],
  template: `
    <div class="container admin-wrap">
      <header class="ws-head">
        <div class="ws-title-block">
          <div class="eyebrow-row">
            <span class="eyebrow">Administration</span>
            <span class="live-pill">
              <span class="live-dot" aria-hidden="true"></span>
              {{ verifiedCount() }}/{{ professionals().length }} pros vérifiés
            </span>
          </div>
          <h1>Centre de pilotage EventNear</h1>
          <p class="ws-sub">Validation des prestataires, référentiels géographiques et modération en direct.</p>
        </div>

        <div class="ws-head-right">
          <button
            type="button"
            class="btn btn-outline btn-sm refresh-btn"
            (click)="refreshAll()"
            [disabled]="loading()"
            aria-label="Actualiser les données"
          >
            <app-icon name="refresh" [size]="15" />
            {{ loading() ? 'Actualisation...' : 'Actualiser' }}
          </button>
        </div>
      </header>

      <div class="tabs-row">
        <div class="tabs-bar" role="tablist" aria-label="Sections administration">
          <button
            type="button"
            role="tab"
            class="tab-btn"
            [class.active]="activeTab() === 'overview'"
            [attr.aria-selected]="activeTab() === 'overview'"
            (click)="activeTab.set('overview')"
          >
            <app-icon name="sparkles" [size]="15" />
            Vue d'ensemble
          </button>
          <button
            type="button"
            role="tab"
            class="tab-btn"
            [class.active]="activeTab() === 'professionals'"
            [attr.aria-selected]="activeTab() === 'professionals'"
            (click)="activeTab.set('professionals')"
          >
            <app-icon name="shield" [size]="15" />
            Professionnels
            @if (pendingCount() > 0) {
              <span class="tab-count pending">{{ pendingCount() }} en attente</span>
            } @else {
              <span class="tab-count">{{ professionals().length }}</span>
            }
          </button>
          <button
            type="button"
            role="tab"
            class="tab-btn"
            [class.active]="activeTab() === 'referentials'"
            [attr.aria-selected]="activeTab() === 'referentials'"
            (click)="activeTab.set('referentials')"
          >
            <app-icon name="map-pin" [size]="15" />
            Référentiels
          </button>
          <button
            type="button"
            role="tab"
            class="tab-btn"
            [class.active]="activeTab() === 'moderation'"
            [attr.aria-selected]="activeTab() === 'moderation'"
            (click)="activeTab.set('moderation')"
          >
            <app-icon name="users" [size]="15" />
            Avis & Utilisateurs
            <span class="tab-count">{{ reviews().length }}</span>
          </button>
        </div>
      </div>

      @if (activeTab() === 'overview') {
        @if (pendingPros().length > 0) {
          <section class="card priority-banner" aria-label="Validations en attente">
            <div class="priority-head">
              <div class="priority-title">
                <span class="priority-dot" aria-hidden="true"></span>
                <div>
                  <h2>
                    {{ pendingPros().length }}
                    {{ pendingPros().length > 1 ? 'profils prestataires attendent votre validation' : 'profil prestataire attend votre validation' }}
                  </h2>
                  <p class="muted">Vérifiez leur fiche publique avant de leur attribuer le badge Vérifié.</p>
                </div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" (click)="openPendingProfessionals()">
                Voir toute la file
              </button>
            </div>

            <div class="priority-list">
              @for (p of pendingPros().slice(0, 3); track p.id) {
                <div class="priority-item">
                  <div class="identity-cell">
                    <span class="avatar-circle amber">{{ initials(p.businessName) }}</span>
                    <div>
                      <a [routerLink]="['/professionals', p.id]" class="pro-link">{{ p.businessName }}</a>
                      <span class="cell-sub">{{ p.primaryCityName }} · {{ p.ownerName }}</span>
                    </div>
                  </div>
                  <div class="btn-row">
                    <a [routerLink]="['/professionals', p.id]" class="btn btn-outline btn-sm">Consulter</a>
                    <button type="button" class="btn btn-accent btn-sm" (click)="verifyPro(p.id, 'VERIFIED')">
                      Valider
                    </button>
                    <button type="button" class="btn btn-outline btn-sm danger-hover" (click)="askRejectPro(p)">
                      Rejeter
                    </button>
                  </div>
                </div>
              }
            </div>
          </section>
        }

        @if (stats(); as s) {
          <div class="kpi-grid">
            <app-kpi-card label="Utilisateurs inscrits" [value]="s.totalUsers" tone="navy" [hint]="s.totalOrganizers + ' organisateurs · ' + s.totalProfessionals + ' pros'" />
            <app-kpi-card label="Profils vérifiés" [value]="s.verifiedProfessionals + ' / ' + s.totalProfessionals" tone="teal" [hint]="s.pendingProfessionals + ' en attente de revue'" />
            <app-kpi-card label="Événements créés" [value]="s.totalEvents" tone="navy" [hint]="s.confirmedBookings + ' / ' + s.totalBookings + ' réservations confirmées'" />
            <app-kpi-card label="Avis publiés" [value]="s.totalReviews" tone="amber" [hint]="publishedReviewsCount() + ' visibles sur la plateforme'" />
          </div>

          <div class="overview-split">
            <section class="card panel">
              <div class="panel-head compact">
                <div>
                  <h2>Santé du catalogue</h2>
                  <p class="muted">Indicateurs calculés en direct sur la base EventNear.</p>
                </div>
              </div>

              <div class="meter-stack">
                <div class="meter-block">
                  <div class="meter-top">
                    <span>Taux de vérification prestataires</span>
                    <strong>{{ verificationRate() }} %</strong>
                  </div>
                  <div class="meter-track" role="progressbar" [attr.aria-valuenow]="verificationRate()" aria-valuemin="0" aria-valuemax="100">
                    <div class="meter-fill teal" [style.width.%]="verificationRate()"></div>
                  </div>
                  <div class="meter-legend">
                    <span><i class="dot teal"></i>{{ s.verifiedProfessionals }} vérifiés</span>
                    <span><i class="dot amber"></i>{{ s.pendingProfessionals }} en attente</span>
                    <span><i class="dot muted-dot"></i>{{ rejectedCount() }} rejetés</span>
                  </div>
                </div>

                <div class="meter-block">
                  <div class="meter-top">
                    <span>Réservations confirmées</span>
                    <strong>{{ bookingConfirmRate() }} %</strong>
                  </div>
                  <div class="meter-track" role="progressbar" [attr.aria-valuenow]="bookingConfirmRate()" aria-valuemin="0" aria-valuemax="100">
                    <div class="meter-fill navy" [style.width.%]="bookingConfirmRate()"></div>
                  </div>
                  <div class="meter-legend">
                    <span>{{ s.confirmedBookings }} confirmées sur {{ s.totalBookings }} au total</span>
                  </div>
                </div>

                <div class="meter-block">
                  <div class="meter-top">
                    <span>Répartition de la communauté</span>
                    <strong>{{ s.totalOrganizers + s.totalProfessionals }} membres</strong>
                  </div>
                  <div class="meter-track split">
                    <div class="meter-fill teal" [style.width.%]="organizerShare()"></div>
                    <div class="meter-fill sand" [style.width.%]="proShare()"></div>
                  </div>
                  <div class="meter-legend">
                    <span><i class="dot teal"></i>{{ s.totalOrganizers }} organisateurs ({{ organizerShare() }} %)</span>
                    <span><i class="dot sand"></i>{{ s.totalProfessionals }} professionnels ({{ proShare() }} %)</span>
                    @if (adminAccountsCount() > 0) {
                      <span><i class="dot muted-dot"></i>{{ adminAccountsCount() }} admin</span>
                    }
                  </div>
                </div>
              </div>
            </section>

            <section class="card panel">
              <div class="panel-head compact">
                <div>
                  <h2>Derniers avis clients</h2>
                  <p class="muted">Aperçu rapide des retours vérifiés.</p>
                </div>
                <button type="button" class="link-btn" (click)="activeTab.set('moderation')">
                  Modérer tout
                </button>
              </div>

              @if (reviews().length > 0) {
                <div class="mini-reviews">
                  @for (r of reviews().slice(0, 3); track r.id) {
                    <div class="mini-review">
                      <div class="mini-review-head">
                        <a [routerLink]="['/professionals', r.professionalId]" class="pro-link">{{ r.professionalName }}</a>
                        <span class="star-pill">
                          <app-icon name="star" [size]="12" />
                          {{ r.rating }}/5
                        </span>
                      </div>
                      @if (r.comment) {
                        <p class="mini-review-text">{{ r.comment }}</p>
                      }
                      <span class="cell-sub">{{ r.organizerName }} · {{ r.createdAt | date:'dd/MM/yyyy' }}</span>
                    </div>
                  }
                </div>
              } @else {
                <app-empty-state
                  icon="star"
                  title="Aucun avis enregistré"
                  description="Les avis laissés par les organisateurs apparaîtront ici dès qu'une prestation sera terminée."
                />
              }
            </section>
          </div>
        } @else {
          <div class="kpi-grid" aria-busy="true">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="card skeleton-kpi">
                <div class="skeleton" style="height: 12px; width: 48%"></div>
                <div class="skeleton" style="height: 28px; width: 36%"></div>
                <div class="skeleton" style="height: 11px; width: 65%"></div>
              </div>
            }
          </div>
        }
      }

      @if (activeTab() === 'professionals') {
        <section class="card panel">
          <div class="panel-head">
            <div>
              <h2>Validation des profils professionnels</h2>
              <p class="muted">{{ filteredProfessionals().length }} profil(s) affiché(s) sur {{ professionals().length }}</p>
            </div>
            <div class="filter-bar">
              <div class="search-wrap">
                <app-icon name="search" [size]="15" class="search-ico" />
                <input
                  type="search"
                  class="form-control search-input"
                  [ngModel]="proQuery()"
                  (ngModelChange)="proQuery.set($event)"
                  placeholder="Nom, propriétaire, ville..."
                  aria-label="Rechercher un prestataire"
                />
              </div>
              <div class="pill-group" role="group" aria-label="Filtrer par statut">
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'ALL'" (click)="proStatusFilter.set('ALL')">
                  Tous <span class="pill-num">{{ professionals().length }}</span>
                </button>
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'PENDING'" (click)="proStatusFilter.set('PENDING')">
                  En attente <span class="pill-num">{{ pendingCount() }}</span>
                </button>
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'VERIFIED'" (click)="proStatusFilter.set('VERIFIED')">
                  Vérifiés <span class="pill-num">{{ verifiedCount() }}</span>
                </button>
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'REJECTED'" (click)="proStatusFilter.set('REJECTED')">
                  Rejetés <span class="pill-num">{{ rejectedCount() }}</span>
                </button>
              </div>
            </div>
          </div>

          @if (filteredProfessionals().length > 0) {
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Prestataire</th>
                    <th>Ville</th>
                    <th>Statut</th>
                    <th>Note</th>
                    <th class="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of filteredProfessionals(); track p.id) {
                    <tr>
                      <td>
                        <div class="identity-cell">
                          <span
                            class="avatar-circle"
                            [class.teal]="p.verificationStatus === 'VERIFIED'"
                            [class.amber]="p.verificationStatus === 'PENDING'"
                            [class.danger]="p.verificationStatus === 'REJECTED'"
                          >
                            {{ initials(p.businessName) }}
                          </span>
                          <div>
                            <a [routerLink]="['/professionals', p.id]" class="pro-link">{{ p.businessName }}</a>
                            <span class="cell-sub">{{ p.ownerName }} · {{ p.ownerEmail }}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span class="city-chip">{{ p.primaryCityName }}</span>
                      </td>
                      <td>
                        <span
                          class="badge"
                          [class.badge-teal]="p.verificationStatus === 'VERIFIED'"
                          [class.badge-amber]="p.verificationStatus === 'PENDING'"
                          [class.badge-danger]="p.verificationStatus === 'REJECTED'"
                        >
                          {{ formatVerificationStatus(p.verificationStatus) }}
                        </span>
                      </td>
                      <td class="num-cell">
                        @if (p.reviewCount > 0) {
                          <span class="star-inline">
                            <app-icon name="star" [size]="13" />
                            <strong>{{ p.averageRating | number:'1.1-1' }}</strong>
                            <span class="muted">({{ p.reviewCount }})</span>
                          </span>
                        } @else {
                          <span class="muted">Aucun avis</span>
                        }
                      </td>
                      <td class="col-right">
                        <div class="btn-row end">
                          <a [routerLink]="['/professionals', p.id]" class="btn btn-outline btn-sm">Fiche</a>
                          @if (p.verificationStatus !== 'VERIFIED') {
                            <button type="button" class="btn btn-accent btn-sm" (click)="verifyPro(p.id, 'VERIFIED')">Valider</button>
                          }
                          @if (p.verificationStatus !== 'REJECTED') {
                            <button type="button" class="btn btn-outline btn-sm danger-hover" (click)="askRejectPro(p)">Rejeter</button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <app-empty-state
              icon="search"
              title="Aucun profil trouvé"
              description="Aucun prestataire ne correspond à votre recherche ou au statut sélectionné."
            >
              <button type="button" class="btn btn-outline btn-sm" (click)="resetProFilters()">Réinitialiser les filtres</button>
            </app-empty-state>
          }
        </section>
      }

      @if (activeTab() === 'referentials') {
        <div class="ref-grid">
          <section class="card panel">
            <div class="ref-head">
              <div class="ref-title">
                <span class="ref-icon"><app-icon name="map-pin" [size]="16" /></span>
                <div>
                  <h2>Villes</h2>
                  <p class="muted">{{ activeCitiesCount() }} active(s) sur {{ cities().length }}</p>
                </div>
              </div>
            </div>
            <div class="inline-form">
              <input
                type="text"
                class="form-control"
                [(ngModel)]="newCityName"
                (keyup.enter)="addCity()"
                placeholder="Ex. Agadir, Oujda..."
                aria-label="Nouvelle ville"
              />
              <button type="button" class="btn btn-accent btn-sm" [disabled]="!newCityName.trim()" (click)="addCity()">Ajouter</button>
            </div>
            <div class="ref-list">
              @for (c of cities(); track c.id) {
                <div class="ref-row" [class.inactive]="!c.active">
                  <div>
                    <span class="ref-name">{{ c.name }}</span>
                    <span class="ref-state">{{ c.active ? 'Visible' : 'Masquée' }}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    class="switch-btn"
                    [class.on]="c.active"
                    [attr.aria-checked]="c.active"
                    [attr.aria-label]="(c.active ? 'Désactiver ' : 'Activer ') + c.name"
                    (click)="toggleCity(c.id)"
                  >
                    <span class="switch-thumb"></span>
                  </button>
                </div>
              }
            </div>
          </section>

          <section class="card panel">
            <div class="ref-head">
              <div class="ref-title">
                <span class="ref-icon"><app-icon name="sparkles" [size]="16" /></span>
                <div>
                  <h2>Catégories</h2>
                  <p class="muted">{{ activeCategoriesCount() }} active(s) sur {{ categories().length }}</p>
                </div>
              </div>
            </div>
            <div class="inline-form">
              <input
                type="text"
                class="form-control"
                [(ngModel)]="newCategoryName"
                (keyup.enter)="addCategory()"
                placeholder="Ex. Negafa, Orchestre..."
                aria-label="Nouvelle catégorie"
              />
              <button type="button" class="btn btn-accent btn-sm" [disabled]="!newCategoryName.trim()" (click)="addCategory()">Ajouter</button>
            </div>
            <div class="ref-list">
              @for (cat of categories(); track cat.id) {
                <div class="ref-row" [class.inactive]="!cat.active">
                  <div>
                    <span class="ref-name">{{ cat.name }}</span>
                    <span class="ref-state">{{ cat.active ? 'Visible' : 'Masquée' }}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    class="switch-btn"
                    [class.on]="cat.active"
                    [attr.aria-checked]="cat.active"
                    [attr.aria-label]="(cat.active ? 'Désactiver ' : 'Activer ') + cat.name"
                    (click)="toggleCategory(cat.id)"
                  >
                    <span class="switch-thumb"></span>
                  </button>
                </div>
              }
            </div>
          </section>

          <section class="card panel">
            <div class="ref-head">
              <div class="ref-title">
                <span class="ref-icon"><app-icon name="calendar" [size]="16" /></span>
                <div>
                  <h2>Types d'événements</h2>
                  <p class="muted">{{ activeEventTypesCount() }} actif(s) sur {{ eventTypes().length }}</p>
                </div>
              </div>
            </div>
            <div class="inline-form">
              <input
                type="text"
                class="form-control"
                [(ngModel)]="newEventTypeName"
                (keyup.enter)="addEventType()"
                placeholder="Ex. Henné, Gala..."
                aria-label="Nouveau type d'événement"
              />
              <button type="button" class="btn btn-accent btn-sm" [disabled]="!newEventTypeName.trim()" (click)="addEventType()">Ajouter</button>
            </div>
            <div class="ref-list">
              @for (et of eventTypes(); track et.id) {
                <div class="ref-row" [class.inactive]="!et.active">
                  <div>
                    <span class="ref-name">{{ et.name }}</span>
                    <span class="ref-state">{{ et.active ? 'Actif' : 'Masqué' }}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    class="switch-btn"
                    [class.on]="et.active"
                    [attr.aria-checked]="et.active"
                    [attr.aria-label]="(et.active ? 'Désactiver ' : 'Activer ') + et.name"
                    (click)="toggleEventType(et.id)"
                  >
                    <span class="switch-thumb"></span>
                  </button>
                </div>
              }
            </div>
          </section>
        </div>
      }

      @if (activeTab() === 'moderation') {
        <section class="card panel section-gap">
          <div class="panel-head">
            <div>
              <h2>Modération des avis</h2>
              <p class="muted">{{ filteredReviews().length }} avis affiché(s) sur {{ reviews().length }}</p>
            </div>
            <div class="pill-group" role="group" aria-label="Filtrer les avis par statut">
              <button type="button" class="filter-pill" [class.active]="reviewStatusFilter() === 'ALL'" (click)="reviewStatusFilter.set('ALL')">
                Tous <span class="pill-num">{{ reviews().length }}</span>
              </button>
              <button type="button" class="filter-pill" [class.active]="reviewStatusFilter() === 'PUBLISHED'" (click)="reviewStatusFilter.set('PUBLISHED')">
                Publiés <span class="pill-num">{{ publishedReviewsCount() }}</span>
              </button>
              <button type="button" class="filter-pill" [class.active]="reviewStatusFilter() === 'FLAGGED'" (click)="reviewStatusFilter.set('FLAGGED')">
                Signalés <span class="pill-num">{{ flaggedReviewsCount() }}</span>
              </button>
              <button type="button" class="filter-pill" [class.active]="reviewStatusFilter() === 'HIDDEN'" (click)="reviewStatusFilter.set('HIDDEN')">
                Masqués <span class="pill-num">{{ hiddenReviewsCount() }}</span>
              </button>
            </div>
          </div>

          @if (filteredReviews().length > 0) {
            <div class="reviews-list">
              @for (r of filteredReviews(); track r.id) {
                <article class="review-row">
                  <div class="review-main">
                    <div class="review-top">
                      <span class="avatar-circle sm">{{ initials(r.organizerName) }}</span>
                      <div class="review-meta">
                        <div class="row-title">
                          <a [routerLink]="['/professionals', r.professionalId]" class="pro-link">{{ r.professionalName }}</a>
                          <span class="star-pill">
                            <app-icon name="star" [size]="12" />
                            {{ r.rating }}/5
                          </span>
                          <span
                            class="badge"
                            [class.badge-teal]="r.moderationStatus === 'PUBLISHED'"
                            [class.badge-amber]="r.moderationStatus === 'FLAGGED'"
                            [class.badge-danger]="r.moderationStatus === 'HIDDEN'"
                          >
                            {{ formatModerationStatus(r.moderationStatus) }}
                          </span>
                        </div>
                        <span class="cell-sub">Par {{ r.organizerName }} · {{ r.createdAt | date:'dd/MM/yyyy à HH:mm' }}</span>
                      </div>
                    </div>
                    @if (r.comment) {
                      <p class="review-comment">{{ r.comment }}</p>
                    }
                  </div>
                  <div class="btn-row">
                    @if (r.moderationStatus !== 'PUBLISHED') {
                      <button type="button" class="btn btn-accent btn-sm" (click)="moderateReview(r.id, 'PUBLISHED')">Publier</button>
                    }
                    @if (r.moderationStatus !== 'HIDDEN') {
                      <button type="button" class="btn btn-outline btn-sm danger-hover" (click)="askHideReview(r)">Masquer</button>
                    }
                  </div>
                </article>
              }
            </div>
          } @else {
            <app-empty-state
              icon="star"
              title="Aucun avis dans cette vue"
              description="Aucun avis client ne correspond au statut sélectionné."
            />
          }
        </section>

        <section class="card panel">
          <div class="panel-head">
            <div>
              <h2>Comptes utilisateurs</h2>
              <p class="muted">{{ filteredUsers().length }} compte(s) affiché(s) sur {{ users().length }}</p>
            </div>
            <div class="filter-bar">
              <div class="search-wrap">
                <app-icon name="search" [size]="15" class="search-ico" />
                <input
                  type="search"
                  class="form-control search-input"
                  [ngModel]="userQuery()"
                  (ngModelChange)="userQuery.set($event)"
                  placeholder="Nom ou email..."
                  aria-label="Filtrer les utilisateurs"
                />
              </div>
              <div class="pill-group" role="group" aria-label="Filtrer par rôle">
                <button type="button" class="filter-pill" [class.active]="userRoleFilter() === 'ALL'" (click)="userRoleFilter.set('ALL')">
                  Tous <span class="pill-num">{{ users().length }}</span>
                </button>
                <button type="button" class="filter-pill" [class.active]="userRoleFilter() === 'ORGANIZER'" (click)="userRoleFilter.set('ORGANIZER')">
                  Organisateurs <span class="pill-num">{{ organizerUsersCount() }}</span>
                </button>
                <button type="button" class="filter-pill" [class.active]="userRoleFilter() === 'PROFESSIONAL'" (click)="userRoleFilter.set('PROFESSIONAL')">
                  Professionnels <span class="pill-num">{{ proUsersCount() }}</span>
                </button>
                <button type="button" class="filter-pill" [class.active]="userRoleFilter() === 'ADMIN'" (click)="userRoleFilter.set('ADMIN')">
                  Admins <span class="pill-num">{{ adminAccountsCount() }}</span>
                </button>
              </div>
            </div>
          </div>

          @if (filteredUsers().length > 0) {
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Utilisateur</th>
                    <th>Rôle</th>
                    <th>Statut</th>
                    <th class="col-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (u of filteredUsers(); track u.id) {
                    <tr>
                      <td>
                        <div class="identity-cell">
                          <span
                            class="avatar-circle"
                            [class.teal]="u.role === 'ORGANIZER'"
                            [class.navy]="u.role === 'PROFESSIONAL'"
                            [class.amber]="u.role === 'ADMIN'"
                          >
                            {{ initials(u.firstName + ' ' + u.lastName) }}
                          </span>
                          <div>
                            <strong>{{ u.firstName }} {{ u.lastName }}</strong>
                            <span class="cell-sub">{{ u.email }}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          class="badge"
                          [class.badge-teal]="u.role === 'ORGANIZER'"
                          [class.badge-navy]="u.role === 'PROFESSIONAL'"
                          [class.badge-amber]="u.role === 'ADMIN'"
                        >
                          {{ formatRole(u.role) }}
                        </span>
                      </td>
                      <td>
                        <span class="badge" [class.badge-teal]="u.active" [class.badge-danger]="!u.active">
                          {{ u.active ? 'Actif' : 'Désactivé' }}
                        </span>
                      </td>
                      <td class="col-right">
                        @if (u.role !== 'ADMIN') {
                          <button
                            type="button"
                            class="btn btn-outline btn-sm"
                            [class.danger-hover]="u.active"
                            (click)="askToggleUser(u)"
                          >
                            {{ u.active ? 'Désactiver' : 'Réactiver' }}
                          </button>
                        } @else {
                          <span class="muted">Protégé</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <app-empty-state
              icon="users"
              title="Aucun utilisateur trouvé"
              description="Essayez un autre mot-clé ou réinitialisez le filtre de rôle."
            />
          }
        </section>
      }

      <app-confirm-dialog
        [open]="pendingConfirm() !== null"
        [title]="pendingConfirm()?.title ?? ''"
        [message]="pendingConfirm()?.message ?? ''"
        [confirmLabel]="pendingConfirm()?.confirmLabel ?? 'Confirmer'"
        [tone]="pendingConfirm()?.tone ?? 'danger'"
        (confirmed)="executePendingConfirm()"
        (cancelled)="pendingConfirm.set(null)"
      />
    </div>
  `,
  styles: [`
    .admin-wrap { padding: 1.75rem 1.25rem 4rem; }

    .ws-head {
      display: flex; justify-content: space-between; align-items: flex-end;
      gap: 1.25rem; flex-wrap: wrap;
      padding-bottom: 1.2rem; margin-bottom: 1.15rem; border-bottom: 1px solid var(--border);
    }
    .eyebrow-row { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 0.3rem; }
    .eyebrow {
      font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.07em; color: var(--teal-dark);
    }
    .live-pill {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.18rem 0.62rem; border-radius: 999px;
      background: var(--surface-soft); border: 1px solid var(--border);
      font-size: 0.75rem; font-weight: 600; color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--teal); }
    .ws-head h1 { margin: 0 0 0.25rem; font-size: clamp(1.55rem, 2.8vw, 2.05rem); letter-spacing: -0.025em; }
    .ws-sub { margin: 0; font-size: 0.92rem; color: var(--muted); }
    .refresh-btn { display: inline-flex; align-items: center; gap: 0.4rem; }

    .tabs-row { margin-bottom: 1.5rem; }
    .tab-btn { display: inline-flex; align-items: center; gap: 0.45rem; }
    .tab-count {
      margin-left: 0.15rem; font-size: 0.72rem; padding: 0.08rem 0.44rem;
      border-radius: 999px; background: var(--surface-soft); color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .tab-btn.active .tab-count { background: var(--teal-soft); color: var(--teal-dark); }
    .tab-count.pending,
    .tab-btn.active .tab-count.pending { background: var(--amber-soft); color: var(--amber); font-weight: 700; }

    .priority-banner {
      padding: 1.35rem 1.5rem; margin-bottom: 1.4rem; border-radius: 16px;
      border-left: 3px solid var(--sand);
      background: linear-gradient(135deg, var(--surface) 0%, var(--surface-soft) 100%);
    }
    .priority-head {
      display: flex; justify-content: space-between; align-items: center;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem;
    }
    .priority-title { display: flex; align-items: flex-start; gap: 0.75rem; }
    .priority-dot {
      width: 10px; height: 10px; border-radius: 50%; margin-top: 0.45rem; flex-shrink: 0;
      background: var(--sand); box-shadow: 0 0 0 4px var(--sand-soft);
    }
    .priority-head h2 { margin: 0; font-size: 1.06rem; }
    .priority-list { display: flex; flex-direction: column; gap: 0.65rem; }
    .priority-item {
      display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap;
      padding: 0.78rem 1rem; border-radius: 12px;
      background: var(--surface); border: 1px solid var(--border);
    }

    .kpi-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem; margin-bottom: 1.4rem;
    }
    .skeleton-kpi {
      padding: 1.25rem; border-radius: 16px;
      display: flex; flex-direction: column; gap: 0.65rem;
    }

    .overview-split {
      display: grid; grid-template-columns: 1.2fr 1fr; gap: 1.25rem; align-items: stretch;
    }

    .panel { padding: 1.5rem; border-radius: 16px; }
    .section-gap { margin-bottom: 1.35rem; }
    .panel-head {
      display: flex; justify-content: space-between; align-items: flex-start;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1.25rem;
    }
    .panel-head.compact { margin-bottom: 1rem; align-items: center; }
    .panel-head h2 { margin: 0; font-size: 1.12rem; }
    h2 { margin: 0 0 0.25rem; font-size: 1.12rem; }

    .meter-stack { display: flex; flex-direction: column; gap: 1.2rem; }
    .meter-block { display: flex; flex-direction: column; gap: 0.45rem; }
    .meter-top {
      display: flex; justify-content: space-between; align-items: baseline; gap: 0.75rem;
      font-size: 0.88rem; color: var(--text);
    }
    .meter-top strong { color: var(--heading); font-variant-numeric: tabular-nums; }
    .meter-track {
      height: 8px; width: 100%; border-radius: 999px;
      background: var(--surface-soft); overflow: hidden; display: flex;
    }
    .meter-fill { height: 100%; transition: width 0.45s ease; }
    .meter-fill.teal { background: var(--teal); }
    .meter-fill.navy { background: var(--navy); }
    .meter-fill.sand { background: var(--sand); }
    .meter-legend {
      display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;
      font-size: 0.78rem; color: var(--muted); font-variant-numeric: tabular-nums;
    }
    .meter-legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .dot.teal { background: var(--teal); }
    .dot.amber { background: var(--amber); }
    .dot.sand { background: var(--sand); }
    .dot.muted-dot { background: #94a3b8; }

    .link-btn {
      border: none; background: transparent; padding: 0; cursor: pointer;
      font-family: inherit; font-size: 0.85rem; font-weight: 600; color: var(--teal-dark);
    }
    .link-btn:hover { text-decoration: underline; }

    .mini-reviews { display: flex; flex-direction: column; gap: 0.85rem; }
    .mini-review {
      padding: 0.85rem 1rem; border-radius: 12px;
      background: var(--surface-soft); border: 1px solid var(--border);
    }
    .mini-review-head {
      display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;
      margin-bottom: 0.3rem;
    }
    .mini-review-text {
      margin: 0 0 0.35rem; font-size: 0.86rem; color: var(--text); line-height: 1.45;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }

    .star-pill {
      display: inline-flex; align-items: center; gap: 0.25rem;
      padding: 0.16rem 0.55rem; border-radius: 999px;
      background: var(--sand-soft); color: var(--heading);
      font-size: 0.76rem; font-weight: 700; font-variant-numeric: tabular-nums;
    }
    .star-pill app-icon, .star-inline app-icon { color: var(--sand); }
    .star-inline { display: inline-flex; align-items: center; gap: 0.3rem; }

    .filter-bar { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .search-wrap { position: relative; }
    .search-ico {
      position: absolute; left: 0.8rem; top: 50%; transform: translateY(-50%);
      color: var(--muted); pointer-events: none; display: inline-flex;
    }
    .search-input { width: 255px; padding-left: 2.3rem; min-height: 40px; font-size: 0.86rem; }
    .pill-group { display: inline-flex; gap: 0.35rem; flex-wrap: wrap; }
    .filter-pill {
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0.38rem 0.78rem; border-radius: 999px; border: 1px solid var(--border);
      background: var(--surface); color: var(--muted); font-family: inherit;
      font-size: 0.8rem; font-weight: 600; cursor: pointer;
      transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }
    .filter-pill:hover { border-color: var(--teal); color: var(--heading); }
    .filter-pill.active { background: var(--navy); border-color: var(--navy); color: #ffffff; }
    .pill-num {
      font-size: 0.72rem; opacity: 0.8; font-variant-numeric: tabular-nums;
    }

    .identity-cell { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
    .avatar-circle {
      width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.78rem; font-weight: 800;
      background: var(--surface-soft); color: var(--heading); border: 1px solid var(--border);
    }
    .avatar-circle.sm { width: 32px; height: 32px; font-size: 0.72rem; }
    .avatar-circle.teal { background: var(--teal-soft); color: var(--teal-dark); border-color: rgba(15, 118, 110, 0.22); }
    .avatar-circle.navy { background: var(--navy-soft); color: var(--navy); border-color: rgba(15, 37, 64, 0.18); }
    .avatar-circle.amber { background: var(--amber-soft); color: var(--amber); border-color: rgba(180, 83, 9, 0.22); }
    .avatar-circle.danger { background: var(--danger-soft); color: var(--danger); border-color: rgba(185, 28, 28, 0.22); }

    .city-chip {
      display: inline-block; padding: 0.2rem 0.6rem; border-radius: 999px;
      background: var(--surface-soft); font-size: 0.8rem; font-weight: 500; color: var(--text);
    }
    .cell-sub { display: block; font-size: 0.79rem; color: var(--muted); margin-top: 0.1rem; }
    .num-cell { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .col-right { text-align: right; }
    .btn-row { display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center; }
    .btn-row.end { justify-content: flex-end; }
    .danger-hover:hover { border-color: var(--danger); color: var(--danger); background: var(--danger-soft); }

    .pro-link { font-weight: 700; color: var(--heading); }
    .pro-link:hover { color: var(--teal-dark); text-decoration: underline; }
    .muted { color: var(--muted); margin: 0.18rem 0 0; font-size: 0.86rem; }

    .ref-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 1.2rem; align-items: start; }
    .ref-head { margin-bottom: 1rem; }
    .ref-title { display: flex; align-items: center; gap: 0.7rem; }
    .ref-icon {
      width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      background: var(--teal-soft); color: var(--teal-dark);
    }
    .inline-form { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
    .inline-form .form-control { min-height: 42px; }
    .ref-list { display: flex; flex-direction: column; }
    .ref-row {
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
      padding: 0.68rem 0; border-bottom: 1px solid var(--border);
      transition: opacity 0.16s ease;
    }
    .ref-row:last-child { border-bottom: none; }
    .ref-row.inactive .ref-name { color: var(--muted); font-weight: 500; }
    .ref-name { display: block; font-weight: 600; font-size: 0.9rem; color: var(--heading); }
    .ref-state { display: block; font-size: 0.74rem; color: var(--muted); }

    .switch-btn {
      width: 44px; height: 26px; border-radius: 999px; border: 1.5px solid #94a3b8;
      background: #cbd5e1; padding: 2px; cursor: pointer;
      display: inline-flex; align-items: center; flex-shrink: 0;
      transition: background-color 0.18s ease, border-color 0.18s ease;
    }
    .switch-btn:hover { border-color: #64748b; }
    .switch-btn.on { background: var(--teal-btn); border-color: var(--teal-btn); }
    .switch-btn.on:hover { background: var(--teal-btn-hover); border-color: var(--teal-btn-hover); }
    .switch-thumb {
      width: 18px; height: 18px; border-radius: 50%; background: #ffffff;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.3);
      transform: translateX(0); transition: transform 0.18s ease;
    }
    .switch-btn.on .switch-thumb { transform: translateX(18px); }

    .reviews-list { display: flex; flex-direction: column; gap: 0.8rem; }
    .review-row {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;
      padding: 1rem 1.15rem; border-radius: 14px;
      background: var(--surface-soft); border: 1px solid var(--border);
    }
    .review-main { flex: 1; min-width: 240px; }
    .review-top { display: flex; align-items: flex-start; gap: 0.7rem; }
    .review-meta { min-width: 0; }
    .row-title { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .review-comment { margin: 0.6rem 0 0; font-size: 0.9rem; color: var(--text); line-height: 1.55; }

    :host-context([data-theme="dark"]) .filter-pill.active {
      background: var(--teal-btn); border-color: var(--teal-btn); color: #ffffff;
    }
    :host-context([data-theme="dark"]) .meter-fill.navy {
      background: #93c5fd;
    }
    :host-context([data-theme="dark"]) .avatar-circle.navy {
      color: #cbd5e1; border-color: rgba(148, 163, 184, 0.28);
    }
    :host-context([data-theme="dark"]) .switch-btn {
      background: #334155; border-color: #64748b;
    }
    :host-context([data-theme="dark"]) .switch-btn.on {
      background: var(--teal-btn); border-color: var(--teal-btn);
    }

    @media (max-width: 960px) {
      .overview-split { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .admin-wrap { padding: 1.25rem 0.9rem 3.5rem; }
      .panel { padding: 1.15rem; }
      .search-wrap, .search-input { width: 100%; }
      .priority-banner { padding: 1.1rem; }
    }
  `]
})
export class AdminWorkspaceComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly referentialService = inject(ReferentialService);
  private readonly toast = inject(ToastService);

  protected readonly activeTab = signal<AdminTab>('overview');
  protected readonly loading = signal(false);
  protected readonly stats = signal<GlobalStats | null>(null);
  protected readonly professionals = signal<AdminProfessional[]>([]);
  protected readonly users = signal<User[]>([]);
  protected readonly reviews = signal<ReviewItem[]>([]);
  protected readonly cities = signal<AdminCity[]>([]);
  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly eventTypes = signal<AdminEventType[]>([]);
  protected readonly proQuery = signal('');
  protected readonly proStatusFilter = signal<ProStatusFilter>('ALL');
  protected readonly reviewStatusFilter = signal<ReviewStatusFilter>('ALL');
  protected readonly userQuery = signal('');
  protected readonly userRoleFilter = signal<UserRoleFilter>('ALL');
  protected readonly pendingConfirm = signal<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'accent';
    run: () => void;
  } | null>(null);

  protected newCityName = '';
  protected newCategoryName = '';
  protected newEventTypeName = '';

  protected readonly pendingPros = computed(
    () => this.professionals().filter((p) => p.verificationStatus === 'PENDING')
  );
  protected readonly pendingCount = computed(() => this.pendingPros().length);
  protected readonly verifiedCount = computed(
    () => this.professionals().filter((p) => p.verificationStatus === 'VERIFIED').length
  );
  protected readonly rejectedCount = computed(
    () => this.professionals().filter((p) => p.verificationStatus === 'REJECTED').length
  );

  protected readonly publishedReviewsCount = computed(
    () => this.reviews().filter((r) => r.moderationStatus === 'PUBLISHED').length
  );
  protected readonly flaggedReviewsCount = computed(
    () => this.reviews().filter((r) => r.moderationStatus === 'FLAGGED').length
  );
  protected readonly hiddenReviewsCount = computed(
    () => this.reviews().filter((r) => r.moderationStatus === 'HIDDEN').length
  );

  protected readonly activeCitiesCount = computed(() => this.cities().filter((c) => c.active).length);
  protected readonly activeCategoriesCount = computed(() => this.categories().filter((c) => c.active).length);
  protected readonly activeEventTypesCount = computed(() => this.eventTypes().filter((e) => e.active).length);

  protected readonly organizerUsersCount = computed(
    () => this.users().filter((u) => u.role === 'ORGANIZER').length
  );
  protected readonly proUsersCount = computed(
    () => this.users().filter((u) => u.role === 'PROFESSIONAL').length
  );
  protected readonly adminAccountsCount = computed(
    () => this.users().filter((u) => u.role === 'ADMIN').length
  );

  protected readonly verificationRate = computed(() => {
    const s = this.stats();
    if (!s || s.totalProfessionals === 0) return 0;
    return Math.round((s.verifiedProfessionals / s.totalProfessionals) * 100);
  });

  protected readonly bookingConfirmRate = computed(() => {
    const s = this.stats();
    if (!s || s.totalBookings === 0) return 0;
    return Math.round((s.confirmedBookings / s.totalBookings) * 100);
  });

  protected readonly organizerShare = computed(() => {
    const s = this.stats();
    const total = (s?.totalOrganizers ?? 0) + (s?.totalProfessionals ?? 0);
    if (!s || total === 0) return 0;
    return Math.round((s.totalOrganizers / total) * 100);
  });

  protected readonly proShare = computed(() => {
    const s = this.stats();
    const total = (s?.totalOrganizers ?? 0) + (s?.totalProfessionals ?? 0);
    if (!s || total === 0) return 0;
    return 100 - this.organizerShare();
  });

  protected readonly filteredProfessionals = computed(() => {
    const q = this.proQuery().trim().toLowerCase();
    const status = this.proStatusFilter();
    return this.professionals().filter((p) => {
      if (status !== 'ALL' && p.verificationStatus !== status) return false;
      if (!q) return true;
      return (
        p.businessName.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.ownerEmail.toLowerCase().includes(q) ||
        p.primaryCityName.toLowerCase().includes(q)
      );
    });
  });

  protected readonly filteredReviews = computed(() => {
    const status = this.reviewStatusFilter();
    if (status === 'ALL') return this.reviews();
    return this.reviews().filter((r) => r.moderationStatus === status);
  });

  protected readonly filteredUsers = computed(() => {
    const q = this.userQuery().trim().toLowerCase();
    const role = this.userRoleFilter();
    return this.users().filter((u) => {
      if (role !== 'ALL' && u.role !== role) return false;
      if (!q) return true;
      return (
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        this.formatRole(u.role).toLowerCase().includes(q)
      );
    });
  });

  ngOnInit(): void {
    this.loadAll();
  }

  executePendingConfirm(): void {
    const action = this.pendingConfirm();
    this.pendingConfirm.set(null);
    action?.run();
  }

  askRejectPro(p: AdminProfessional): void {
    this.pendingConfirm.set({
      title: 'Rejeter ce profil prestataire ?',
      message: `Le profil « ${p.businessName} » ne sera plus visible publiquement dans le catalogue.`,
      confirmLabel: 'Rejeter',
      tone: 'danger',
      run: () => this.verifyPro(p.id, 'REJECTED')
    });
  }

  askHideReview(r: ReviewItem): void {
    this.pendingConfirm.set({
      title: 'Masquer cet avis client ?',
      message: `L'avis ${r.rating}/5 de ${r.organizerName} sur « ${r.professionalName} » sera masqué et exclu du calcul de la note moyenne.`,
      confirmLabel: 'Masquer',
      tone: 'danger',
      run: () => this.moderateReview(r.id, 'HIDDEN')
    });
  }

  askToggleUser(u: User): void {
    if (!u.active) {
      this.toggleUser(u.id);
      return;
    }
    this.pendingConfirm.set({
      title: 'Désactiver ce compte utilisateur ?',
      message: `${u.firstName} ${u.lastName} (${u.email}) ne pourra plus se connecter à la plateforme tant que son compte restera désactivé.`,
      confirmLabel: 'Désactiver',
      tone: 'danger',
      run: () => this.toggleUser(u.id)
    });
  }

  refreshAll(): void {
    this.loadAll(true);
  }

  openPendingProfessionals(): void {
    this.proStatusFilter.set('PENDING');
    this.activeTab.set('professionals');
  }

  resetProFilters(): void {
    this.proQuery.set('');
    this.proStatusFilter.set('ALL');
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  private loadAll(notify = false): void {
    this.loading.set(true);
    this.adminService.getStats().subscribe({
      next: (d) => {
        this.stats.set(d);
        this.loading.set(false);
        if (notify) this.toast.info('Données actualisées.');
      },
      error: () => this.loading.set(false)
    });
    this.adminService.listProfessionals().subscribe({ next: (d) => this.professionals.set(d), error: () => {} });
    this.adminService.listUsers().subscribe({ next: (d) => this.users.set(d), error: () => {} });
    this.adminService.listReviews().subscribe({ next: (d) => this.reviews.set(d), error: () => {} });
    this.adminService.listCities().subscribe({ next: (d) => this.cities.set(d), error: () => {} });
    this.adminService.listCategories().subscribe({ next: (d) => this.categories.set(d), error: () => {} });
    this.adminService.listEventTypes().subscribe({ next: (d) => this.eventTypes.set(d), error: () => {} });
  }

  verifyPro(id: number, status: VerificationStatus): void {
    this.adminService.verifyProfessional(id, status).subscribe({
      next: () => {
        this.toast.success(status === 'VERIFIED' ? 'Prestataire validé avec succès.' : 'Profil prestataire rejeté.');
        this.loadAll();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Action impossible pour le moment.')
    });
  }

  moderateReview(id: number, status: ModerationStatus): void {
    this.adminService.moderateReview(id, status).subscribe({
      next: () => {
        this.toast.success(status === 'PUBLISHED' ? 'Avis publié.' : 'Avis masqué.');
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, 'Modération impossible pour le moment.'))
    });
  }

  toggleUser(id: number): void {
    this.adminService.toggleUserActive(id).subscribe({
      next: () => {
        this.toast.info('Statut du compte mis à jour.');
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, 'Action impossible pour le moment.'))
    });
  }

  addCity(): void {
    if (!this.newCityName.trim()) return;
    this.adminService.createCity(this.newCityName).subscribe({
      next: () => {
        this.newCityName = '';
        this.referentialService.invalidateCache();
        this.toast.success('Ville ajoutée.');
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, "Impossible d'ajouter cette ville."))
    });
  }

  toggleCity(id: number): void {
    this.adminService.toggleCity(id).subscribe({
      next: () => {
        this.referentialService.invalidateCache();
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, 'Mise à jour de la ville impossible.'))
    });
  }

  addCategory(): void {
    if (!this.newCategoryName.trim()) return;
    this.adminService.createCategory(this.newCategoryName).subscribe({
      next: () => {
        this.newCategoryName = '';
        this.referentialService.invalidateCache();
        this.toast.success('Catégorie ajoutée.');
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, "Impossible d'ajouter cette catégorie."))
    });
  }

  toggleCategory(id: number): void {
    this.adminService.toggleCategory(id).subscribe({
      next: () => {
        this.referentialService.invalidateCache();
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, 'Mise à jour de la catégorie impossible.'))
    });
  }

  addEventType(): void {
    if (!this.newEventTypeName.trim()) return;
    this.adminService.createEventType(this.newEventTypeName).subscribe({
      next: () => {
        this.newEventTypeName = '';
        this.referentialService.invalidateCache();
        this.toast.success("Type d'événement ajouté.");
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, "Impossible d'ajouter ce type d'événement."))
    });
  }

  toggleEventType(id: number): void {
    this.adminService.toggleEventType(id).subscribe({
      next: () => {
        this.referentialService.invalidateCache();
        this.loadAll();
      },
      error: (err) => this.toast.error(extractApiError(err, "Mise à jour du type d'événement impossible."))
    });
  }

  formatVerificationStatus(status: VerificationStatus): string {
    const labels: Record<VerificationStatus, string> = {
      PENDING: 'En attente',
      VERIFIED: 'Vérifié',
      REJECTED: 'Rejeté'
    };
    return labels[status];
  }

  formatModerationStatus(status: ModerationStatus): string {
    const labels: Record<ModerationStatus, string> = {
      PUBLISHED: 'Publié',
      HIDDEN: 'Masqué',
      FLAGGED: 'Signalé'
    };
    return labels[status];
  }

  formatRole(role: string): string {
    const labels: Record<string, string> = {
      ORGANIZER: 'Organisateur',
      PROFESSIONAL: 'Professionnel',
      ADMIN: 'Administrateur'
    };
    return labels[role] ?? role;
  }
}
