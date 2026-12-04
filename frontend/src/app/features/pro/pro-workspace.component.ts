import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { ReferentialService } from '../../core/services/referential.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { PlannerService } from '../../core/services/planner.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, City } from '../../core/models/referential.models';
import {
  Availability,
  PriceType,
  ProfessionalDetail,
  ReviewItem,
  ServiceOffering,
  VerificationStatus
} from '../../core/models/professional.models';
import { BookingItem, BookingStatus, ProposalItem, ProposalStatus, QuoteRequestItem } from '../../core/models/planner.models';
import { extractApiError } from '../../core/utils/api-error.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';

type ProTab = 'profile' | 'services' | 'availabilities' | 'requests' | 'bookings' | 'reviews';

@Component({
  selector: 'app-pro-workspace',
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DatePipe, DecimalPipe, ConfirmDialogComponent, KpiCardComponent],
  template: `
    <div class="container workspace-wrap">
      <header class="ws-head">
        <div>
          <span class="eyebrow">Espace Professionnel</span>
          <div class="title-line">
            <h1>{{ profile()?.businessName || ((auth.currentUser()?.firstName ?? '') + ' ' + (auth.currentUser()?.lastName ?? '')) }}</h1>
            @if (profile(); as p) {
              <span
                class="badge"
                [class.badge-teal]="p.verificationStatus === 'VERIFIED'"
                [class.badge-amber]="p.verificationStatus === 'PENDING'"
                [class.badge-danger]="p.verificationStatus === 'REJECTED'"
              >
                {{ formatVerification(p.verificationStatus) }}
              </span>
            }
          </div>
          <p class="ws-sub">Pilotez votre vitrine publique, vos offres tarifaires, vos disponibilités et vos réservations.</p>
        </div>

        @if (profile(); as p) {
          <a [routerLink]="['/professionals', p.id]" class="btn btn-outline btn-sm">
            Voir ma fiche publique
          </a>
        }
      </header>

      <div class="tabs-bar ws-tabs" role="tablist" aria-label="Sections professionnel">
        <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'profile'" [attr.aria-selected]="activeTab() === 'profile'" (click)="activeTab.set('profile')">
          Profil
        </button>
        <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'services'" [attr.aria-selected]="activeTab() === 'services'" (click)="activeTab.set('services')" [disabled]="!profile()">
          Prestations <span class="tab-count">{{ services().length }}</span>
        </button>
        <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'availabilities'" [attr.aria-selected]="activeTab() === 'availabilities'" (click)="activeTab.set('availabilities')" [disabled]="!profile()">
          Disponibilités <span class="tab-count">{{ availabilities().length }}</span>
        </button>
        <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'requests'" [attr.aria-selected]="activeTab() === 'requests'" (click)="openRequestsTab()" [disabled]="!profile()">
          Demandes <span class="tab-count">{{ quoteRequests().length }}</span>
        </button>
        <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'bookings'" [attr.aria-selected]="activeTab() === 'bookings'" (click)="openBookingsTab()" [disabled]="!profile()">
          Réservations <span class="tab-count">{{ bookings().length }}</span>
        </button>
        <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'reviews'" [attr.aria-selected]="activeTab() === 'reviews'" (click)="activeTab.set('reviews')" [disabled]="!profile()">
          Avis <span class="tab-count">{{ reviews().length }}</span>
        </button>
      </div>

      @if (completeness(); as comp) {
        @if (comp.percent < 100) {
          <div class="completeness-bar">
            <div class="comp-top">
              <div>
                <strong>Complétude de votre vitrine : {{ comp.percent }} %</strong>
                <span class="muted"> · {{ comp.nextHint }}</span>
              </div>
              <button type="button" class="link-btn" (click)="activeTab.set(comp.nextTab)">Compléter</button>
            </div>
            <div class="comp-track"><div class="comp-fill" [style.width.%]="comp.percent"></div></div>
          </div>
        }
      }

      @if (stats(); as st) {
        <div class="stats-strip">
          <app-kpi-card label="Prestations" [value]="st.totalServices" tone="navy" />
          <app-kpi-card label="Demandes reçues" [value]="st.receivedQuoteRequests" tone="amber" />
          <app-kpi-card label="Réservations confirmées" [value]="st.confirmedBookings + st.completedBookings" tone="teal" />
          <app-kpi-card
            label="Note moyenne"
            [value]="st.reviewCount > 0 ? ((st.averageRating | number:'1.1-1') + '/5') : 'Aucune'"
            [hint]="st.reviewCount + ' avis vérifié(s)'"
            tone="teal"
          />
        </div>
      }

      @if (activeTab() === 'profile') {
        <div class="profile-split">
          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="card panel">
            <h2>Informations de votre activité</h2>
          <div class="grid-2">
            <div class="form-group">
              <label for="p-name">Nom commercial *</label>
              <input id="p-name" type="text" formControlName="businessName" class="form-control" placeholder="ex. Palais Atlas Fès" />
            </div>
            <div class="form-group">
              <label for="p-city">Ville principale *</label>
              <select id="p-city" formControlName="primaryCityId" class="form-control">
                <option value="">Sélectionner une ville</option>
                @for (city of cities(); track city.id) {
                  <option [value]="city.id">{{ city.name }}</option>
                }
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="p-desc">Présentation</label>
            <textarea id="p-desc" formControlName="description" rows="3" class="form-control" placeholder="Décrivez votre expérience et vos services..."></textarea>
          </div>

          <div class="grid-3">
            <div class="form-group">
              <label for="p-addr">Adresse</label>
              <input id="p-addr" type="text" formControlName="address" class="form-control" />
            </div>
            <div class="form-group">
              <label for="p-ig">Instagram</label>
              <input id="p-ig" type="text" formControlName="instagramHandle" class="form-control" placeholder="@monactivite" />
            </div>
            <div class="form-group">
              <label for="p-web">Site web</label>
              <input id="p-web" type="url" formControlName="websiteUrl" class="form-control" placeholder="https://..." />
            </div>
          </div>

          <fieldset class="form-group areas-fieldset">
            <legend>Zones d'intervention supplémentaires</legend>
            <div class="checkbox-row">
              @for (city of extraAreaCities(); track city.id) {
                <label class="chip-check" [for]="'area-city-' + city.id" [class.checked]="selectedAreaCityIds().has(city.id)">
                  <input
                    [id]="'area-city-' + city.id"
                    [name]="'areaCity_' + city.id"
                    type="checkbox"
                    [checked]="selectedAreaCityIds().has(city.id)"
                    (change)="toggleAreaCity(city.id)"
                  />
                  {{ city.name }}
                </label>
              }
            </div>
          </fieldset>

            <button type="submit" class="btn btn-accent">Enregistrer mon profil</button>
          </form>

          <aside class="preview-aside">
            <span class="preview-label">Aperçu dans le catalogue</span>
            <article class="card preview-card">
              <div class="preview-media">
                @if (previewCoverUrl(); as url) {
                  <img [src]="url" alt="" />
                } @else {
                  <span class="preview-initials">{{ previewInitials() }}</span>
                }
                @if (profile()?.verificationStatus === 'VERIFIED') {
                  <span class="preview-verified">Vérifié</span>
                }
              </div>
              <div class="preview-body">
                <span class="preview-kicker">{{ previewCityName() }}</span>
                <h3>{{ profileForm.controls.businessName.value || 'Nom de votre activité' }}</h3>
                <p class="muted preview-desc">
                  {{ profileForm.controls.description.value || 'Votre présentation apparaîtra ici auprès des organisateurs.' }}
                </p>
              </div>
            </article>
          </aside>
        </div>
      }

      @if (activeTab() === 'services') {
        <div class="split-layout">
          <form [formGroup]="serviceForm" (ngSubmit)="saveService()" class="card panel">
            <h2>{{ editingServiceId() ? 'Modifier la prestation' : 'Ajouter une prestation' }}</h2>

            <div class="form-group">
              <label for="s-cat">Catégorie *</label>
              <select id="s-cat" formControlName="categoryId" class="form-control">
                <option value="">Choisir une catégorie</option>
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </div>

            <div class="form-group">
              <label for="s-title">Titre *</label>
              <input id="s-title" type="text" formControlName="title" class="form-control" placeholder="ex. Pack Mariage Complet" />
            </div>

            <div class="form-group">
              <label for="s-ptype">Type de tarif *</label>
              <select id="s-ptype" formControlName="priceType" class="form-control">
                <option value="FIXED">Prix fixe</option>
                <option value="STARTING_FROM">À partir de</option>
                <option value="INDICATIVE">Prix indicatif (fourchette)</option>
                <option value="PER_GUEST">Par invité</option>
                <option value="ON_QUOTE">Sur devis uniquement</option>
              </select>
            </div>

            @if (serviceForm.controls.priceType.value !== 'ON_QUOTE') {
              <div class="grid-2">
                <div class="form-group">
                  <label for="s-min">Tarif minimum (DH) *</label>
                  <input id="s-min" type="number" formControlName="minPrice" class="form-control" min="0" />
                </div>
                <div class="form-group">
                  <label for="s-max">Tarif maximum (DH)</label>
                  <input id="s-max" type="number" formControlName="maxPrice" class="form-control" min="0" />
                </div>
              </div>
            }

            <div class="form-group">
              <label for="s-desc">Description</label>
              <textarea id="s-desc" formControlName="description" rows="3" class="form-control"></textarea>
            </div>

            <div class="btn-row">
              <button type="submit" class="btn btn-accent">
                {{ editingServiceId() ? 'Mettre à jour' : 'Ajouter' }}
              </button>
              @if (editingServiceId()) {
                <button type="button" class="btn btn-outline" (click)="cancelEditService()">Annuler</button>
              }
            </div>
          </form>

          <div class="list-col">
            @for (s of services(); track s.id) {
              <div class="card panel">
                <div class="item-head">
                  <div>
                    <span class="badge">{{ s.categoryName }}</span>
                    <h3>{{ s.title }}</h3>
                    <p class="muted price-meta">
                      @if (s.priceType === 'ON_QUOTE') {
                        Sur devis
                      } @else if (s.maxPrice) {
                        {{ s.minPrice | number:'1.0-0' }} - {{ s.maxPrice | number:'1.0-0' }} DH · {{ formatPriceType(s.priceType) }}
                      } @else {
                        {{ s.minPrice | number:'1.0-0' }} DH · {{ formatPriceType(s.priceType) }}
                      }
                    </p>
                  </div>
                  <div class="btn-row">
                    <button type="button" class="btn btn-outline btn-sm" (click)="editService(s)">Modifier</button>
                    <button type="button" class="btn btn-outline btn-sm" (click)="askDeleteService(s)">Supprimer</button>
                  </div>
                </div>

                <div class="upload-row">
                  <label class="btn btn-outline btn-sm" [for]="'upload-img-' + s.id">
                    + Ajouter une photo
                    <input [id]="'upload-img-' + s.id" [name]="'serviceImage_' + s.id" type="file" accept="image/jpeg,image/png,image/webp" hidden (change)="onImageSelected($event, s.id)" />
                  </label>
                </div>

                @if (s.images.length > 0) {
                  <div class="thumbs">
                    @for (img of s.images; track img.id) {
                      <div class="thumb">
                        <img [src]="resolveImg(img.imageUrl)" [alt]="s.title" />
                        <button type="button" class="thumb-del" aria-label="Supprimer la photo" (click)="deleteImage(s.id, img.id)">×</button>
                      </div>
                    }
                  </div>
                }
              </div>
            } @empty {
              <div class="card panel"><p class="muted">Aucune prestation créée pour le moment.</p></div>
            }
          </div>
        </div>
      }

      @if (activeTab() === 'availabilities') {
        <div class="split-layout">
          <form [formGroup]="availForm" (ngSubmit)="blockDate()" class="card panel">
            <h2>Bloquer une date</h2>
            <div class="form-group">
              <label for="a-date">Date indisponible *</label>
              <input id="a-date" type="date" formControlName="unavailableDate" class="form-control" />
            </div>
            <div class="form-group">
              <label for="a-note">Note (optionnel)</label>
              <input id="a-note" type="text" formControlName="note" class="form-control" placeholder="ex. Événement privé" />
            </div>
            <button type="submit" class="btn btn-accent">Marquer indisponible</button>
          </form>

          <div class="card panel">
            <h2>Dates indisponibles ({{ availabilities().length }})</h2>
            @for (a of availabilities(); track a.id) {
              <div class="avail-row">
                <div>
                  <strong>{{ a.unavailableDate | date:'dd/MM/yyyy' }}</strong>
                  <span class="badge" [class.badge-teal]="a.status === 'BOOKED'" style="margin-left: 0.5rem">
                    {{ a.status === 'BOOKED' ? 'Réservée' : 'Bloquée' }}
                  </span>
                  @if (a.note) { <p class="muted">{{ a.note }}</p> }
                </div>
                @if (a.status !== 'BOOKED') {
                  <button type="button" class="btn btn-outline btn-sm" (click)="unblockDate(a.id)">Libérer</button>
                }
              </div>
            } @empty {
              <p class="muted">Votre agenda est entièrement ouvert.</p>
            }
          </div>
        </div>
      }

      @if (activeTab() === 'requests') {
        @if (quoteRequests().length === 0) {
          <div class="card panel">
            <h2>Boîte de réception</h2>
            <p class="muted">Aucune demande de devis reçue pour le moment. Dès qu'un organisateur vous sollicite, sa demande apparaît ici.</p>
          </div>
        } @else {
          <div class="inbox-layout">
            <div class="card inbox-list" role="listbox" aria-label="Demandes de devis">
              @for (qr of quoteRequests(); track qr.id) {
                <button
                  type="button"
                  class="inbox-item"
                  [class.active]="activeRequest()?.id === qr.id"
                  (click)="selectRequest(qr)"
                >
                  <div class="inbox-item-top">
                    <strong>{{ qr.eventTitle }}</strong>
                    <span class="badge" [class.badge-teal]="qr.status === 'QUOTED'" [class.badge-amber]="qr.status === 'SENT'">
                      {{ formatQuoteRequestStatus(qr.status) }}
                    </span>
                  </div>
                  <span class="muted">{{ qr.organizerName }} · {{ qr.requestedDate | date:'dd/MM/yyyy' }}</span>
                </button>
              }
            </div>

            @if (activeRequest(); as qr) {
              <div class="card panel inbox-detail">
                <div class="deal-row no-border">
                  <div class="deal-info">
                    <div class="row-title">
                      <h2>{{ qr.eventTitle }}</h2>
                      <span class="badge">{{ qr.categoryName }}</span>
                      <span class="badge" [class.badge-teal]="qr.status === 'QUOTED'" [class.badge-amber]="qr.status === 'SENT'">
                        {{ formatQuoteRequestStatus(qr.status) }}
                      </span>
                    </div>
                    <p class="muted">
                      Organisateur : <strong>{{ qr.organizerName }}</strong> · Date : <strong>{{ qr.requestedDate | date:'dd/MM/yyyy' }}</strong> · {{ qr.guestCount }} invités
                      @if (qr.budgetHint) { · Budget indicatif : <strong>{{ qr.budgetHint | number:'1.0-0' }} DH</strong> }
                    </p>
                  </div>
                </div>

                @if (qr.message) {
                  <p class="inbox-msg">{{ qr.message }}</p>
                }

                @if (qr.status === 'SENT') {
                  <form [formGroup]="proposalForm" (ngSubmit)="submitProposal(qr.id)" class="proposal-box">
                    <h3>Envoyer votre proposition</h3>
                    <div class="grid-2">
                      <div class="form-group">
                        <label for="prop-price">Prix proposé (DH) *</label>
                        <input id="prop-price" name="proposedPrice" type="number" formControlName="proposedPrice" class="form-control" min="0" />
                      </div>
                      <div class="form-group">
                        <label for="prop-valid">Valide jusqu'au *</label>
                        <input id="prop-valid" name="validUntil" type="date" formControlName="validUntil" class="form-control" />
                      </div>
                    </div>
                    <div class="form-group">
                      <label for="prop-services">Prestations incluses *</label>
                      <textarea id="prop-services" name="includedServices" rows="3" formControlName="includedServices" class="form-control" placeholder="Détaillez ce qui est compris..."></textarea>
                    </div>
                    <div class="form-group">
                      <label for="prop-conditions">Conditions</label>
                      <input id="prop-conditions" name="conditions" type="text" formControlName="conditions" class="form-control" placeholder="ex. Acompte 30 % à la confirmation" />
                    </div>
                    <div class="btn-row">
                      <button type="submit" class="btn btn-accent btn-sm">Transmettre la proposition</button>
                      <button type="button" class="btn btn-outline btn-sm" (click)="askDeclineRequest(qr)">Décliner la demande</button>
                    </div>
                  </form>
                } @else {
                  @if (proposalForRequest(qr.id); as prop) {
                    <div class="sent-proposal-box">
                      <div class="row-title">
                        <strong>Votre proposition : {{ prop.proposedPrice | number:'1.0-0' }} DH</strong>
                        <span
                          class="badge"
                          [class.badge-teal]="prop.status === 'ACCEPTED'"
                          [class.badge-amber]="prop.status === 'PENDING'"
                          [class.badge-danger]="prop.status === 'REJECTED' || prop.status === 'WITHDRAWN' || prop.status === 'EXPIRED'"
                        >
                          {{ formatProposalStatus(prop.status) }}
                        </span>
                      </div>
                      <p class="muted">Valide jusqu'au {{ prop.validUntil | date:'dd/MM/yyyy' }}</p>
                      <p class="sent-prop-detail"><strong>Inclus :</strong> {{ prop.includedServices }}</p>
                      @if (prop.conditions) {
                        <p class="sent-prop-detail"><strong>Conditions :</strong> {{ prop.conditions }}</p>
                      }
                      @if (prop.status === 'PENDING') {
                        <div class="btn-row" style="margin-top: 0.75rem">
                          <button type="button" class="btn btn-outline btn-sm" (click)="askWithdrawProposal(prop)">
                            Retirer la proposition
                          </button>
                        </div>
                      }
                    </div>
                  } @else {
                    <p class="muted" style="margin-top: 0.75rem">Statut actuel : {{ formatQuoteRequestStatus(qr.status) }}.</p>
                  }
                }
              </div>
            }
          </div>
        }
      }

      @if (activeTab() === 'bookings') {
        <div class="card panel">
          <h2>Mes réservations ({{ bookings().length }})</h2>
          @for (b of bookings(); track b.id) {
            <div class="deal-row">
              <div class="deal-info">
                <div class="row-title">
                  <strong>{{ b.eventTitle }}</strong>
                  <span class="badge">{{ b.categoryName }}</span>
                  <span
                    class="badge"
                    [class.badge-teal]="b.status === 'CONFIRMED' || b.status === 'COMPLETED'"
                    [class.badge-amber]="b.status === 'PENDING_CONFIRMATION'"
                    [class.badge-danger]="b.status === 'CANCELLED'"
                  >
                    {{ formatBookingStatus(b.status) }}
                  </span>
                </div>
                <p class="muted">
                  Client : {{ b.organizerName }} · Date : {{ b.eventDate | date:'dd/MM/yyyy' }} · Montant : <strong>{{ b.agreedPrice | number:'1.0-0' }} DH</strong>
                </p>
              </div>

              <div class="btn-row">
                @if (b.status === 'PENDING_CONFIRMATION') {
                  <button type="button" class="btn btn-accent btn-sm" (click)="confirmBooking(b.id)">Confirmer disponibilité</button>
                }
                @if (b.status === 'CONFIRMED') {
                  <button type="button" class="btn btn-primary btn-sm" (click)="completeBooking(b.id)">Marquer terminée</button>
                }
                @if (b.status === 'PENDING_CONFIRMATION' || b.status === 'CONFIRMED') {
                  <button type="button" class="btn btn-outline btn-sm" (click)="cancellingBookingId.set(b.id)">Annuler</button>
                }
              </div>
            </div>

            @if (cancellingBookingId() === b.id) {
              <div class="cancel-row">
                <input
                  [id]="'cancel-reason-' + b.id"
                  name="cancelReason"
                  type="text"
                  class="form-control"
                  [(ngModel)]="cancelReason"
                  placeholder="Motif d'annulation..."
                  aria-label="Motif d'annulation"
                />
                <button type="button" class="btn btn-primary btn-sm" (click)="cancelBooking(b.id)">Valider annulation</button>
                <button type="button" class="btn btn-outline btn-sm" (click)="cancellingBookingId.set(null)">Fermer</button>
              </div>
            }
          } @empty {
            <p class="muted">Aucune réservation enregistrée pour le moment.</p>
          }
        </div>
      }

      @if (activeTab() === 'reviews') {
        <div class="card panel">
          <h2>Avis clients vérifiés ({{ reviews().length }})</h2>
          @for (rev of reviews(); track rev.id) {
            <div class="deal-row">
              <div class="deal-info">
                <div class="row-title">
                  <strong>{{ rev.organizerName }}</strong>
                  <span class="rev-score">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/></svg>
                    {{ rev.rating }}/5
                  </span>
                  <span class="muted">{{ rev.createdAt | date:'dd/MM/yyyy' }}</span>
                </div>
                @if (rev.comment) {
                  <p class="review-body">{{ rev.comment }}</p>
                }
              </div>
            </div>
          } @empty {
            <p class="muted">Aucun avis client publié pour le moment. Les avis sont déposés après une prestation terminée.</p>
          }
        </div>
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
    .workspace-wrap { padding: 1.75rem 1.25rem 4rem; }
    .ws-head {
      display: flex; justify-content: space-between; align-items: flex-end;
      gap: 1.25rem; flex-wrap: wrap;
      padding-bottom: 1.25rem; margin-bottom: 1.2rem; border-bottom: 1px solid var(--border);
    }
    .eyebrow {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--teal-dark); margin-bottom: 0.25rem;
    }
    .title-line { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .title-line h1 { margin: 0; font-size: clamp(1.5rem, 2.8vw, 2rem); letter-spacing: -0.025em; }
    .ws-sub { margin: 0.25rem 0 0; font-size: 0.91rem; color: var(--muted); }
    .ws-tabs { margin-bottom: 1.35rem; }
    .tab-count {
      margin-left: 0.3rem; font-size: 0.73rem; padding: 0.06rem 0.4rem;
      border-radius: 999px; background: var(--surface-soft); color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .tab-btn.active .tab-count { background: var(--teal-soft); color: var(--teal-dark); }

    .stats-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.9rem; margin-bottom: 1.4rem; align-items: stretch; }
    .areas-fieldset { border: none; padding: 0; margin: 0 0 1rem; }
    .areas-fieldset legend {
      display: block; font-size: var(--fs-sm); font-weight: 600;
      color: var(--heading); margin-bottom: 0.4rem; padding: 0;
    }
    .completeness-bar {
      padding: 0.95rem 1.15rem; margin-bottom: 1.25rem; border-radius: var(--radius);
      border: 1px solid var(--border); background: var(--surface);
      display: flex; flex-direction: column; gap: 0.55rem;
    }
    .comp-top { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; font-size: 0.87rem; }
    .comp-track { height: 6px; border-radius: 999px; background: var(--surface-soft); overflow: hidden; }
    .comp-fill { height: 100%; border-radius: 999px; background: var(--teal); transition: width 0.25s ease; }
    .link-btn {
      border: none; background: transparent; padding: 0; font-family: inherit;
      font-size: 0.83rem; font-weight: 600; color: var(--teal-dark); cursor: pointer; text-decoration: underline;
    }
    .inbox-layout { display: grid; grid-template-columns: 310px minmax(0, 1fr); gap: 1.15rem; align-items: start; }
    .inbox-list { padding: 0.45rem; border-radius: var(--radius); display: flex; flex-direction: column; gap: 0.3rem; }
    .inbox-item {
      width: 100%; text-align: left; border: 1px solid transparent; background: transparent;
      padding: 0.8rem 0.85rem; border-radius: var(--radius-sm); cursor: pointer; font-family: inherit;
      display: flex; flex-direction: column; gap: 0.28rem; transition: background-color 0.14s ease, border-color 0.14s ease;
    }
    .inbox-item:hover { background: var(--surface-soft); }
    .inbox-item.active { background: var(--teal-soft); border-color: rgba(13, 148, 136, 0.35); }
    .inbox-item-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .inbox-item strong { font-size: 0.9rem; color: var(--heading); }
    .inbox-msg {
      margin: 0.65rem 0 1.1rem; padding: 0.85rem 1rem; border-radius: var(--radius-sm);
      background: var(--surface-soft); font-size: 0.9rem; color: var(--text); line-height: 1.55;
    }
    .proposal-box h3 { margin: 0 0 0.85rem; font-size: 1rem; }
    .deal-row.no-border { border-bottom: none; padding: 0; }
    .panel { padding: 1.5rem; border-radius: var(--radius); }
    h2 { margin: 0 0 1.05rem; font-size: 1.16rem; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.9rem; }
    .checkbox-row { display: flex; flex-wrap: wrap; gap: 0.55rem; margin-top: 0.35rem; }
    .chip-check {
      display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.88rem;
      border: 1px solid var(--border); padding: 0.42rem 0.78rem; border-radius: 9px; cursor: pointer; background: var(--surface);
    }
    .chip-check.checked { border-color: var(--teal); background: var(--teal-soft); }
    .split-layout { display: grid; grid-template-columns: 1fr 1.35fr; gap: 1.25rem; align-items: start; }
    .profile-split { display: grid; grid-template-columns: minmax(0, 1.45fr) 310px; gap: 1.35rem; align-items: start; }
    .preview-aside { position: sticky; top: 88px; }
    .preview-label {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--muted); margin-bottom: 0.55rem;
    }
    .preview-card { padding: 0; overflow: hidden; border-radius: var(--radius); }
    .preview-media {
      position: relative; height: 175px; background: linear-gradient(135deg, var(--navy) 0%, var(--teal) 100%);
      display: flex; align-items: center; justify-content: center; overflow: hidden;
    }
    .preview-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .preview-initials { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 2rem; font-weight: 800; color: rgba(255,255,255,0.9); }
    .preview-verified {
      position: absolute; top: 10px; left: 10px; padding: 0.2rem 0.58rem; border-radius: 999px;
      background: rgba(255, 255, 255, 0.92); color: #0f766e; font-size: 0.72rem; font-weight: 700;
    }
    .preview-body { padding: 1.05rem 1.15rem 1.2rem; }
    .preview-kicker { display: block; font-size: 0.76rem; font-weight: 600; color: var(--teal-dark); margin-bottom: 0.25rem; }
    .preview-body h3 { margin: 0 0 0.35rem; font-size: 1.04rem; }
    .preview-desc { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .list-col { display: flex; flex-direction: column; gap: 1rem; }
    .item-head, .deal-row { display: flex; justify-content: space-between; gap: 0.75rem; align-items: flex-start; flex-wrap: wrap; }
    .deal-row { padding: 1rem 0; border-bottom: 1px solid var(--border); }
    .deal-row:last-child { border-bottom: none; }
    .row-title { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.3rem; }
    .item-head h3 { margin: 0.35rem 0 0.2rem; }
    .price-meta { font-variant-numeric: tabular-nums; }
    .muted { color: var(--muted); margin: 0; font-size: 0.88rem; }
    .muted strong { color: var(--heading); font-variant-numeric: tabular-nums; }
    .btn-row { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .upload-row { margin-top: 0.75rem; }
    .thumbs { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.75rem; }
    .thumb { position: relative; width: 88px; height: 70px; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 8px; }
    .thumb-del {
      position: absolute; top: -6px; right: -6px; width: 22px; height: 22px;
      border-radius: 50%; border: none; background: var(--danger); color: #fff; cursor: pointer;
    }
    .avail-row { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 0; border-bottom: 1px solid var(--border); }
    .avail-row:last-child { border-bottom: none; }
    .proposal-box { background: var(--surface-soft); border: 1px solid var(--border); border-radius: 12px; padding: 1.1rem; margin: 0.5rem 0 1rem; }
    .sent-proposal-box { background: var(--surface-soft); border: 1px solid var(--border); border-radius: 12px; padding: 1rem 1.15rem; margin-top: 0.75rem; }
    .sent-prop-detail { margin: 0.35rem 0 0; font-size: 0.88rem; color: var(--text); }
    .cancel-row { display: flex; gap: 0.5rem; flex-wrap: wrap; padding: 0.5rem 0 1rem; }
    .cancel-row .form-control { max-width: 340px; }
    .rev-score { display: inline-flex; align-items: center; gap: 0.22rem; font-size: 0.84rem; font-weight: 700; color: var(--heading); font-variant-numeric: tabular-nums; }
    .rev-score svg { color: var(--sand); }
    .review-body { margin: 0.35rem 0 0; max-width: 66ch; font-size: 0.9rem; line-height: 1.6; color: var(--text); }
    @media (max-width: 820px) { .grid-2, .grid-3, .split-layout, .inbox-layout, .profile-split { grid-template-columns: 1fr; } .preview-aside { position: static; } }
  `]
})
export class ProWorkspaceComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly referentialService = inject(ReferentialService);
  private readonly proService = inject(ProfessionalService);
  private readonly plannerService = inject(PlannerService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly activeTab = signal<ProTab>('profile');
  protected readonly pendingConfirm = signal<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'accent';
    run: () => void;
  } | null>(null);
  protected readonly cities = signal<City[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly profile = signal<ProfessionalDetail | null>(null);
  protected readonly services = signal<ServiceOffering[]>([]);
  protected readonly availabilities = signal<Availability[]>([]);
  protected readonly reviews = signal<ReviewItem[]>([]);
  protected readonly quoteRequests = signal<QuoteRequestItem[]>([]);
  protected readonly proposals = signal<ProposalItem[]>([]);
  protected readonly bookings = signal<BookingItem[]>([]);
  protected readonly stats = signal<{
    totalServices: number;
    receivedQuoteRequests: number;
    sentProposals: number;
    confirmedBookings: number;
    completedBookings: number;
    averageRating: number;
    reviewCount: number;
  } | null>(null);
  protected readonly selectedAreaCityIds = signal<Set<number>>(new Set());
  private readonly areaDetailsByCity = new Map<number, { travelFee?: number | null; note?: string | null }>();
  protected readonly editingServiceId = signal<number | null>(null);
  protected readonly replyingRequestId = signal<number | null>(null);
  protected readonly selectedRequestId = signal<number | null>(null);
  protected readonly cancellingBookingId = signal<number | null>(null);
  protected cancelReason = '';

  protected readonly activeRequest = computed<QuoteRequestItem | null>(() => {
    const list = this.quoteRequests();
    if (list.length === 0) return null;
    const id = this.selectedRequestId();
    return list.find((q) => q.id === id) ?? list[0];
  });

  protected readonly completeness = computed<{ percent: number; nextHint: string; nextTab: ProTab } | null>(() => {
    const p = this.profile();
    if (!p) return null;
    const photoCount = this.services().reduce((sum, s) => sum + (s.images?.length ?? 0), 0);
    const checks: { ok: boolean; hint: string; tab: ProTab }[] = [
      { ok: !!p.businessName && !!p.primaryCityId, hint: 'Renseignez votre nom commercial et votre ville.', tab: 'profile' },
      { ok: !!(p.description && p.description.trim().length >= 20), hint: 'Ajoutez une courte présentation de votre activité.', tab: 'profile' },
      { ok: !!(p.address || p.instagramHandle || p.websiteUrl), hint: 'Ajoutez votre adresse ou compte Instagram.', tab: 'profile' },
      { ok: this.services().length > 0, hint: 'Publiez au moins une prestation tarifée.', tab: 'services' },
      { ok: photoCount >= 2, hint: 'Ajoutez au moins 2 photos pour enrichir votre vitrine.', tab: 'services' }
    ];
    const done = checks.filter((c) => c.ok).length;
    const firstMissing = checks.find((c) => !c.ok);
    return {
      percent: Math.round((done / checks.length) * 100),
      nextHint: firstMissing?.hint ?? '',
      nextTab: firstMissing?.tab ?? 'profile'
    };
  });

  protected readonly profileForm = this.fb.nonNullable.group({
    businessName: ['', [Validators.required]],
    primaryCityId: ['', [Validators.required]],
    description: [''],
    address: [''],
    instagramHandle: [''],
    websiteUrl: ['']
  });

  protected readonly serviceForm = this.fb.nonNullable.group({
    categoryId: ['', [Validators.required]],
    title: ['', [Validators.required]],
    priceType: ['FIXED' as PriceType, [Validators.required]],
    minPrice: [''],
    maxPrice: [''],
    description: ['']
  });

  protected readonly availForm = this.fb.nonNullable.group({
    unavailableDate: ['', [Validators.required]],
    note: ['']
  });

  protected readonly proposalForm = this.fb.nonNullable.group({
    proposedPrice: [0, [Validators.required, Validators.min(0)]],
    includedServices: ['', [Validators.required]],
    conditions: [''],
    validUntil: ['', [Validators.required]]
  });

  ngOnInit(): void {
    this.referentialService.getCities().subscribe({ next: (d) => this.cities.set(d), error: () => {} });
    this.referentialService.getCategories().subscribe({ next: (d) => this.categories.set(d), error: () => {} });
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((qp) => {
        const tab = qp.get('tab') as ProTab | null;
        const validTabs: ProTab[] = ['profile', 'services', 'availabilities', 'requests', 'bookings', 'reviews'];
        if (tab && validTabs.includes(tab)) {
          this.activeTab.set(tab);
        }
      });
    this.loadProfile();
  }

  executePendingConfirm(): void {
    const action = this.pendingConfirm();
    this.pendingConfirm.set(null);
    action?.run();
  }

  askDeleteService(s: ServiceOffering): void {
    this.pendingConfirm.set({
      title: 'Supprimer cette prestation ?',
      message: `La prestation « ${s.title} » et ses photos associées seront supprimées de votre vitrine.`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      run: () => this.deleteService(s.id)
    });
  }

  askDeclineRequest(qr: QuoteRequestItem): void {
    this.pendingConfirm.set({
      title: 'Décliner cette demande de devis ?',
      message: `L'organisateur ${qr.organizerName} sera informé que vous ne donnez pas suite pour « ${qr.eventTitle} ».`,
      confirmLabel: 'Décliner',
      tone: 'danger',
      run: () => this.declineRequest(qr.id)
    });
  }

  askWithdrawProposal(prop: ProposalItem): void {
    this.pendingConfirm.set({
      title: 'Retirer votre proposition ?',
      message: `Votre devis de ${prop.proposedPrice} DH pour « ${prop.eventTitle} » ne pourra plus être accepté par l'organisateur.`,
      confirmLabel: 'Retirer',
      tone: 'danger',
      run: () => this.withdrawProposal(prop.id)
    });
  }

  openRequestsTab(): void {
    this.activeTab.set('requests');
    this.refreshQuoteRequests();
    this.refreshProposals();
  }

  openBookingsTab(): void {
    this.activeTab.set('bookings');
    this.refreshBookings();
  }

  selectRequest(qr: QuoteRequestItem): void {
    this.selectedRequestId.set(qr.id);
    this.startReply(qr);
  }

  startReply(qr: QuoteRequestItem): void {
    const in14Days = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    this.proposalForm.reset({
      proposedPrice: qr.budgetHint ?? 0,
      includedServices: qr.serviceTitle ?? '',
      conditions: '',
      validUntil: in14Days
    });
    this.replyingRequestId.set(qr.id);
  }

  private loadProfile(): void {
    this.proService.getMyProfile().subscribe({
      next: (data) => {
        this.profile.set(data);
        this.services.set(data.services);
        this.availabilities.set(data.upcomingUnavailableDates);
        this.reviews.set(data.reviews ?? []);
        this.profileForm.patchValue({
          businessName: data.businessName,
          primaryCityId: String(data.primaryCityId),
          description: data.description ?? '',
          address: data.address ?? '',
          instagramHandle: data.instagramHandle ?? '',
          websiteUrl: data.websiteUrl ?? ''
        });
        this.areaDetailsByCity.clear();
        for (const area of data.areas) {
          this.areaDetailsByCity.set(area.cityId, { travelFee: area.travelFee ?? null, note: area.note ?? null });
        }
        this.selectedAreaCityIds.set(new Set(data.areas.map((a) => a.cityId)));
        this.refreshQuoteRequests();
        this.refreshProposals();
        this.refreshBookings();
        this.refreshStats();
      },
      error: () => this.profile.set(null)
    });
  }

  toggleAreaCity(cityId: number): void {
    const set = new Set(this.selectedAreaCityIds());
    if (set.has(cityId)) set.delete(cityId);
    else set.add(cityId);
    this.selectedAreaCityIds.set(set);
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const raw = this.profileForm.getRawValue();
    const primaryId = Number(raw.primaryCityId);
    const areas = Array.from(this.selectedAreaCityIds())
      .filter((cityId) => cityId !== primaryId)
      .map((cityId) => {
        const meta = this.areaDetailsByCity.get(cityId);
        return {
          cityId,
          travelFee: meta?.travelFee ?? null,
          note: meta?.note ?? undefined
        };
      });
    this.proService.saveMyProfile({
      businessName: raw.businessName,
      primaryCityId: primaryId,
      description: raw.description,
      address: raw.address,
      instagramHandle: raw.instagramHandle,
      websiteUrl: raw.websiteUrl,
      areas
    }).subscribe({
      next: (saved) => {
        this.profile.set(saved);
        this.services.set(saved.services);
        this.availabilities.set(saved.upcomingUnavailableDates);
        this.reviews.set(saved.reviews ?? []);
        this.areaDetailsByCity.clear();
        for (const area of saved.areas) {
          this.areaDetailsByCity.set(area.cityId, { travelFee: area.travelFee ?? null, note: area.note ?? null });
        }
        this.selectedAreaCityIds.set(new Set(saved.areas.map((a) => a.cityId)));
        this.refreshStats();
        this.toast.success('Profil professionnel enregistré.');
      },
      error: (err) => this.toast.error(extractApiError(err, 'Erreur lors de la sauvegarde.'))
    });
  }

  saveService(): void {
    if (this.serviceForm.invalid) {
      this.serviceForm.markAllAsTouched();
      return;
    }
    const raw = this.serviceForm.getRawValue();
    const payload = {
      categoryId: Number(raw.categoryId),
      title: raw.title,
      priceType: raw.priceType,
      minPrice: raw.priceType === 'ON_QUOTE' || !raw.minPrice ? null : Number(raw.minPrice),
      maxPrice: raw.priceType === 'ON_QUOTE' || !raw.maxPrice ? null : Number(raw.maxPrice),
      description: raw.description,
      active: true
    };

    const editId = this.editingServiceId();
    const obs = editId ? this.proService.updateService(editId, payload) : this.proService.createService(payload);
    obs.subscribe({
      next: () => {
        this.cancelEditService();
        this.refreshServices();
        this.refreshStats();
        this.toast.success(editId ? 'Prestation mise à jour.' : 'Prestation ajoutée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Erreur sur la prestation.')
    });
  }

  editService(s: ServiceOffering): void {
    this.editingServiceId.set(s.id);
    this.serviceForm.patchValue({
      categoryId: String(s.categoryId),
      title: s.title,
      priceType: s.priceType,
      minPrice: s.minPrice != null ? String(s.minPrice) : '',
      maxPrice: s.maxPrice != null ? String(s.maxPrice) : '',
      description: s.description ?? ''
    });
  }

  cancelEditService(): void {
    this.editingServiceId.set(null);
    this.serviceForm.reset({ categoryId: '', title: '', priceType: 'FIXED', minPrice: '', maxPrice: '', description: '' });
  }

  deleteService(id: number): void {
    this.proService.deleteService(id).subscribe({
      next: () => {
        this.refreshServices();
        this.refreshStats();
        this.toast.info('Prestation supprimée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Suppression impossible.')
    });
  }

  onImageSelected(event: Event, serviceId: number): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.proService.uploadServiceImage(serviceId, file).subscribe({
      next: () => {
        this.refreshServices();
        this.toast.success('Photo ajoutée au portfolio.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Upload échoué (JPEG/PNG/WEBP, 5 Mo max).')
    });
    input.value = '';
  }

  deleteImage(serviceId: number, imageId: number): void {
    this.proService.deleteServiceImage(serviceId, imageId).subscribe({
      next: () => {
        this.refreshServices();
        this.toast.info('Photo supprimée.');
      },
      error: (err) => this.toast.error(extractApiError(err, 'Suppression de la photo impossible.'))
    });
  }

  blockDate(): void {
    if (this.availForm.invalid) return;
    const raw = this.availForm.getRawValue();
    this.proService.blockDate(raw.unavailableDate, raw.note || undefined).subscribe({
      next: () => {
        this.availForm.reset({ unavailableDate: '', note: '' });
        this.refreshAvailabilities();
        this.toast.success('Date marquée indisponible.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Erreur lors du blocage.')
    });
  }

  unblockDate(id: number): void {
    this.proService.unblockDate(id).subscribe({
      next: () => {
        this.refreshAvailabilities();
        this.toast.info('Date libérée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Impossible de libérer cette date.')
    });
  }

  submitProposal(quoteRequestId: number): void {
    if (this.proposalForm.invalid) {
      this.proposalForm.markAllAsTouched();
      return;
    }
    const raw = this.proposalForm.getRawValue();
    this.plannerService.submitProposal(quoteRequestId, {
      proposedPrice: Number(raw.proposedPrice),
      includedServices: raw.includedServices,
      conditions: raw.conditions || undefined,
      validUntil: raw.validUntil
    }).subscribe({
      next: () => {
        this.replyingRequestId.set(null);
        this.proposalForm.reset({ proposedPrice: 0, includedServices: '', conditions: '', validUntil: '' });
        this.refreshQuoteRequests();
        this.refreshProposals();
        this.refreshStats();
        this.toast.success("Proposition transmise à l'organisateur.");
      },
      error: (err) => this.toast.error(extractApiError(err, "Erreur lors de l'envoi du devis."))
    });
  }

  declineRequest(quoteRequestId: number): void {
    this.plannerService.declineQuoteRequest(quoteRequestId).subscribe({
      next: () => {
        this.refreshQuoteRequests();
        this.toast.info('Demande déclinée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Action impossible.')
    });
  }

  confirmBooking(bookingId: number): void {
    this.plannerService.confirmBooking(bookingId).subscribe({
      next: () => {
        this.refreshBookings();
        this.refreshAvailabilities();
        this.refreshStats();
        this.toast.success('Réservation confirmée et date bloquée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Confirmation impossible.')
    });
  }

  cancelBooking(bookingId: number): void {
    if (!this.cancelReason.trim()) {
      this.toast.error("Indiquez un motif d'annulation.");
      return;
    }
    this.plannerService.cancelBookingAsPro(bookingId, this.cancelReason).subscribe({
      next: () => {
        this.cancellingBookingId.set(null);
        this.cancelReason = '';
        this.refreshBookings();
        this.refreshAvailabilities();
        this.refreshStats();
        this.toast.info('Réservation annulée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Annulation impossible.')
    });
  }

  completeBooking(bookingId: number): void {
    this.plannerService.completeBookingAsPro(bookingId).subscribe({
      next: () => {
        this.refreshBookings();
        this.refreshStats();
        this.toast.success('Réservation clôturée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? "Clôture impossible avant la date de l'événement.")
    });
  }

  formatVerification(status: VerificationStatus): string {
    const labels: Record<VerificationStatus, string> = {
      VERIFIED: 'Profil vérifié',
      PENDING: 'En attente de validation',
      REJECTED: 'Profil à corriger'
    };
    return labels[status];
  }

  formatPriceType(type: PriceType): string {
    const labels: Record<PriceType, string> = {
      FIXED: 'Prix fixe',
      STARTING_FROM: 'À partir de',
      INDICATIVE: 'Indicatif',
      PER_GUEST: 'Par invité',
      ON_QUOTE: 'Sur devis'
    };
    return labels[type];
  }

  formatQuoteRequestStatus(status: string): string {
    const labels: Record<string, string> = {
      SENT: 'Reçue',
      QUOTED: 'Devis envoyé',
      DECLINED: 'Déclinée',
      CANCELLED: 'Annulée',
      EXPIRED: 'Expirée'
    };
    return labels[status] ?? status;
  }

  formatBookingStatus(status: BookingStatus): string {
    const labels: Record<BookingStatus, string> = {
      PENDING_CONFIRMATION: 'En attente',
      CONFIRMED: 'Confirmée',
      CANCELLED: 'Annulée',
      COMPLETED: 'Terminée'
    };
    return labels[status];
  }

  resolveImg(url: string): string {
    return this.proService.resolveImageUrl(url) ?? '';
  }

  extraAreaCities(): City[] {
    const primaryId = Number(this.profileForm.controls.primaryCityId.value);
    return this.cities().filter((c) => c.id !== primaryId);
  }

  previewCoverUrl(): string {
    const ordered = [...this.services()].sort((a, b) => a.id - b.id);
    const firstImg = ordered
      .flatMap((s) => s.images ?? [])
      .find((i) => !!i.imageUrl);
    return firstImg ? this.resolveImg(firstImg.imageUrl) : '';
  }

  previewInitials(): string {
    const name = this.profileForm.controls.businessName.value.trim();
    return name ? name.slice(0, 2).toUpperCase() : 'EN';
  }

  previewCityName(): string {
    const id = Number(this.profileForm.controls.primaryCityId.value);
    return this.cities().find((c) => c.id === id)?.name ?? 'Ville principale';
  }

  private refreshServices(): void {
    this.proService.listMyServices().subscribe({ next: (list) => this.services.set(list) });
  }

  private refreshAvailabilities(): void {
    this.proService.listMyAvailabilities().subscribe({ next: (list) => this.availabilities.set(list) });
  }

  private refreshQuoteRequests(): void {
    this.plannerService.listProQuoteRequests().subscribe({
      next: (list) => {
        this.quoteRequests.set(list);
        const current = this.activeRequest();
        if (current && current.status === 'SENT') {
          this.startReply(current);
        }
      },
      error: () => {}
    });
  }

  proposalForRequest(quoteRequestId: number): ProposalItem | null {
    return this.proposals().find((p) => p.quoteRequestId === quoteRequestId) ?? null;
  }

  withdrawProposal(proposalId: number): void {
    this.plannerService.withdrawProposal(proposalId).subscribe({
      next: () => {
        this.toast.info('Proposition retirée.');
        this.refreshProposals();
        this.refreshQuoteRequests();
        this.refreshStats();
      },
      error: (err) => this.toast.error(extractApiError(err, 'Impossible de retirer cette proposition.'))
    });
  }

  formatProposalStatus(status: ProposalStatus): string {
    const labels: Record<ProposalStatus, string> = {
      PENDING: 'En attente',
      ACCEPTED: 'Acceptée',
      REJECTED: 'Refusée',
      WITHDRAWN: 'Retirée',
      EXPIRED: 'Expirée'
    };
    return labels[status] ?? status;
  }

  private refreshProposals(): void {
    this.plannerService.listProProposals().subscribe({ next: (list) => this.proposals.set(list), error: () => {} });
  }

  private refreshBookings(): void {
    this.plannerService.listProBookings().subscribe({ next: (list) => this.bookings.set(list), error: () => {} });
  }

  private refreshStats(): void {
    this.proService.getMyStats().subscribe({ next: (s) => this.stats.set(s), error: () => {} });
  }
}
