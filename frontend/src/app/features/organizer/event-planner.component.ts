import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PlannerService } from '../../core/services/planner.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiError } from '../../core/utils/api-error.util';
import { BookingStatus, EventPlannerData, ProposalItem, ProposalStatus, QuoteRequestStatus } from '../../core/models/planner.models';
import { EventServiceStatus } from '../../core/models/event.models';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

@Component({
  selector: 'app-event-planner',
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule, ConfirmDialogComponent],
  template: `
    @if (loading()) {
      <div class="container planner-wrap">
        <div class="skeleton" style="height: 28px; width: 260px; margin-bottom: 1.25rem"></div>
        <div class="skeleton" style="height: 150px; border-radius: 16px; margin-bottom: 1.5rem"></div>
      </div>
    } @else if (data(); as d) {
      <div class="container planner-wrap">
        <header class="planner-head">
          <div>
            <a routerLink="/organizer" class="back-link">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
              Retour à mes événements
            </a>
            <div class="title-line">
              <h1>{{ d.event.title }}</h1>
              <span class="badge">{{ d.event.eventTypeName }}</span>
            </div>
            <p class="sub-line">
              {{ d.event.cityName }} · {{ d.event.eventDate | date:'dd/MM/yyyy' }} · {{ d.event.guestCount }} invités
            </p>
          </div>

          <div class="head-actions no-print">
            <button type="button" class="btn btn-outline btn-sm" (click)="printRoadmap()">
              Imprimer la feuille de route
            </button>
            <a
              [routerLink]="['/explore']"
              [queryParams]="{ cityId: d.event.cityId, eventDate: d.event.eventDate }"
              class="btn btn-accent btn-sm"
            >
              Chercher des prestataires
            </a>
          </div>
        </header>

        <section class="planner-section">
          <div class="sec-head">
            <div>
              <h2>Budget</h2>
              <p class="human-summary">{{ budgetHumanSentence() }}</p>
            </div>
            @if (d.budget.overBudget) {
              <span class="badge badge-danger">Dépassement</span>
            } @else if (d.budget.atRisk) {
              <span class="badge badge-amber">Proche du plafond</span>
            } @else {
              <span class="badge badge-teal">Maîtrisé</span>
            }
          </div>

          <div class="stacked-bar" role="img" [attr.aria-label]="budgetHumanSentence()">
            <div class="bar-confirmed" [class.over]="d.budget.overBudget" [style.width.%]="confirmedPercent()"></div>
            <div class="bar-pending" [style.width.%]="pendingPercent()"></div>
          </div>

          <dl class="budget-figures">
            <div>
              <dt>Budget global</dt>
              <dd>{{ d.budget.totalBudget | number:'1.0-0' }} DH</dd>
            </div>
            <div>
              <dt><i class="leg-dot confirmed"></i>Confirmé</dt>
              <dd>{{ d.budget.confirmedAmount | number:'1.0-0' }} DH</dd>
            </div>
            <div>
              <dt><i class="leg-dot pending"></i>Réservations en attente</dt>
              <dd>{{ d.budget.pendingAmount | number:'1.0-0' }} DH</dd>
            </div>
            <div>
              <dt>Disponible</dt>
              <dd [class.danger-text]="d.budget.overBudget">{{ d.budget.remainingBudget | number:'1.0-0' }} DH</dd>
            </div>
          </dl>
          @if (d.budget.estimatedPendingProposalsMin > 0) {
            <p class="budget-note">
              Devis reçus en cours de réflexion (estimation basse) : <strong>{{ d.budget.estimatedPendingProposalsMin | number:'1.0-0' }} DH</strong>
            </p>
          }
        </section>

        <section class="planner-section">
          <div class="sec-head">
            <div>
              <h2>Prestations recherchées</h2>
              <p class="human-summary">{{ servicesHumanSentence() }}</p>
            </div>
          </div>

          <div class="services-grid">
            @for (srv of d.event.services; track srv.id) {
              <div class="service-item" [class.done]="srv.status === 'CONFIRMED'">
                <div>
                  <strong>{{ srv.categoryName }}</strong>
                  <span class="srv-status">{{ formatEventServiceStatus(srv.status) }}</span>
                </div>
                @if (srv.status !== 'CONFIRMED') {
                  <a
                    [routerLink]="['/explore']"
                    [queryParams]="{ cityId: d.event.cityId, categoryId: srv.categoryId, eventDate: d.event.eventDate }"
                    class="link-sm"
                  >
                    Trouver
                  </a>
                }
              </div>
            }
          </div>
        </section>

        <section class="planner-section">
          <div class="sec-head">
            <h2>Propositions reçues ({{ d.proposals.length }})</h2>
          </div>

          @if (d.proposals.length > 0) {
            <div class="proposals-grid" [class.compare]="d.proposals.length >= 2">
              @for (p of d.proposals; track p.id) {
                <article class="card proposal-card">
                  <div class="row-title">
                    <a [routerLink]="['/professionals', p.professionalId]" class="pro-link">{{ p.professionalName }}</a>
                    <span class="badge">{{ p.categoryName }}</span>
                    @if (isLowestForCategory(p.id, p.categoryName)) {
                      <span class="badge badge-teal">Meilleur tarif</span>
                    }
                  </div>
                  <p class="price-big">{{ p.proposedPrice | number:'1.0-0' }} DH</p>
                  <p class="muted">Valide jusqu'au {{ p.validUntil | date:'dd/MM/yyyy' }} · {{ formatProposalStatus(p.status) }}</p>
                  <p class="prop-copy"><strong>Inclus :</strong> {{ p.includedServices }}</p>
                  @if (p.conditions) {
                    <p class="prop-copy"><strong>Conditions :</strong> {{ p.conditions }}</p>
                  }

                  @if (p.status === 'PENDING' && !isProposalExpired(p.validUntil)) {
                    <div class="row-actions no-print">
                      <button type="button" class="btn btn-accent btn-sm" [disabled]="busyId() === p.id" (click)="askAcceptProposal(p)">
                        {{ busyId() === p.id ? 'Traitement...' : 'Accepter le devis' }}
                      </button>
                      <button type="button" class="btn btn-outline btn-sm" [disabled]="busyId() === p.id" (click)="askRejectProposal(p)">Refuser</button>
                    </div>
                  } @else if (p.status === 'PENDING' && isProposalExpired(p.validUntil)) {
                    <span class="badge badge-danger" style="margin-top: 0.65rem">Proposition expirée</span>
                  }
                </article>
              }
            </div>
          } @else {
            <p class="muted">Pas encore de devis. Les prestataires répondent en général sous 48 h.</p>
          }
        </section>

        <section class="planner-section">
          <div class="sec-head">
            <h2>Demandes de devis envoyées ({{ d.quoteRequests.length }})</h2>
          </div>

          @for (qr of d.quoteRequests; track qr.id) {
            <div class="flat-row">
              <div class="row-main">
                <div class="row-title">
                  <a [routerLink]="['/professionals', qr.professionalId]" class="pro-link">{{ qr.professionalName }}</a>
                  <span class="badge">{{ qr.categoryName }}</span>
                  <span
                    class="badge"
                    [class.badge-teal]="qr.status === 'QUOTED'"
                    [class.badge-amber]="qr.status === 'SENT'"
                    [class.badge-danger]="qr.status === 'DECLINED' || qr.status === 'CANCELLED'"
                  >
                    {{ formatQuoteRequestStatus(qr.status) }}
                  </span>
                </div>
                <p class="muted">
                  Envoyée le {{ qr.createdAt | date:'dd/MM/yyyy' }}
                  @if (qr.serviceTitle) { · {{ qr.serviceTitle }} }
                  @if (qr.budgetHint) { · Budget indicatif : <strong>{{ qr.budgetHint | number:'1.0-0' }} DH</strong> }
                </p>
                @if (qr.message) {
                  <p class="muted" style="margin-top: 0.25rem">{{ qr.message }}</p>
                }
              </div>
              <a [routerLink]="['/professionals', qr.professionalId]" class="btn btn-outline btn-sm">Voir la fiche</a>
            </div>
          } @empty {
            <p class="muted">Aucune demande envoyée pour le moment.</p>
          }
        </section>

        <section class="planner-section last">
          <div class="sec-head">
            <h2>Réservations et suivi ({{ d.bookings.length }})</h2>
          </div>

          @for (b of d.bookings; track b.id) {
            <div class="booking-row">
              <div class="flat-row no-border">
                <div class="row-main">
                  <div class="row-title">
                    <a [routerLink]="['/professionals', b.professionalId]" class="pro-link">{{ b.professionalName }}</a>
                    <span class="badge">{{ b.categoryName }}</span>
                    <span
                      class="badge"
                      [class.badge-teal]="b.status === 'CONFIRMED' || b.status === 'COMPLETED'"
                      [class.badge-amber]="b.status === 'PENDING_CONFIRMATION'"
                      [class.badge-danger]="b.status === 'CANCELLED'"
                    >
                      {{ formatBookingStatus(b.status) }}
                    </span>
                    @if (b.reviewed) {
                      <span class="badge badge-teal">Avis publié</span>
                    }
                  </div>
                  <p class="price-line">{{ b.agreedPrice | number:'1.0-0' }} DH · Date {{ b.eventDate | date:'dd/MM/yyyy' }}</p>
                </div>

                <div class="row-actions no-print">
                  @if (b.status === 'CONFIRMED') {
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      [disabled]="!canCompleteBooking(b.eventDate) || busyId() === b.id"
                      [title]="canCompleteBooking(b.eventDate) ? 'Marquer cette prestation terminée' : 'Disponible à partir du ' + (b.eventDate | date:'dd/MM/yyyy')"
                      (click)="completeBooking(b.id)"
                    >
                      {{ canCompleteBooking(b.eventDate) ? 'Marquer terminée' : 'Terminable dès le ' + (b.eventDate | date:'dd/MM') }}
                    </button>
                  }
                  @if (b.status === 'COMPLETED' && !b.reviewed) {
                    <button type="button" class="btn btn-accent btn-sm" (click)="openReviewPanel(b.id)">Laisser un avis</button>
                  }
                  @if (b.status === 'PENDING_CONFIRMATION' || b.status === 'CONFIRMED') {
                    <button type="button" class="btn btn-outline btn-sm" (click)="openCancelPanel(b.id)">Annuler</button>
                  }
                </div>
              </div>

              @if (reviewingBookingId() === b.id) {
                <div class="inline-panel no-print">
                  <div class="star-picker" role="radiogroup" aria-label="Note sur 5">
                    @for (n of [1, 2, 3, 4, 5]; track n) {
                      <button
                        type="button"
                        class="star-btn"
                        [class.active]="n <= (hoverRating() || reviewRating)"
                        (mouseenter)="hoverRating.set(n)"
                        (mouseleave)="hoverRating.set(0)"
                        (click)="reviewRating = n"
                        [attr.aria-label]="n + ' sur 5'"
                        [attr.aria-checked]="reviewRating === n"
                        role="radio"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" [attr.fill]="n <= (hoverRating() || reviewRating) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                          <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/>
                        </svg>
                      </button>
                    }
                    <span class="star-val">{{ reviewRating }}/5</span>
                  </div>
                  <input type="text" class="form-control" [(ngModel)]="reviewComment" placeholder="Votre retour sur la prestation..." aria-label="Commentaire sur la prestation" />
                  <button type="button" class="btn btn-accent btn-sm" (click)="submitReview(b.id)">Publier</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="reviewingBookingId.set(null)">Fermer</button>
                </div>
              }

              @if (cancellingBookingId() === b.id) {
                <div class="inline-panel no-print">
                  <input type="text" class="form-control" [(ngModel)]="cancelReason" placeholder="Motif de l'annulation..." aria-label="Motif de l'annulation" />
                  <button type="button" class="btn btn-primary btn-sm" (click)="confirmCancel(b.id)">Confirmer</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="cancellingBookingId.set(null)">Fermer</button>
                </div>
              }

              @if (b.history.length > 0) {
                <ul class="timeline">
                  @for (h of b.history; track h.id) {
                    <li>
                      <span class="tl-dot" aria-hidden="true"></span>
                      <div>
                        <strong>{{ formatBookingStatus(h.newStatus) }}</strong>
                        <span class="muted"> · {{ h.changedByName }} · {{ h.changedAt | date:'dd/MM/yyyy HH:mm' }}</span>
                        @if (h.reason) { <p class="tl-reason">{{ h.reason }}</p> }
                      </div>
                    </li>
                  }
                </ul>
              }
            </div>
          } @empty {
            <p class="muted">Aucune réservation confirmée pour cet événement.</p>
          }
        </section>

        <app-confirm-dialog
          [open]="pendingConfirm() !== null"
          [title]="pendingConfirm()?.title ?? ''"
          [message]="pendingConfirm()?.message ?? ''"
          [confirmLabel]="pendingConfirm()?.confirmLabel ?? 'Confirmer'"
          [tone]="pendingConfirm()?.tone ?? 'accent'"
          (confirmed)="executePendingConfirm()"
          (cancelled)="pendingConfirm.set(null)"
        />
      </div>
    } @else {
      <div class="container planner-wrap">
        <div class="card error-box" role="alert">
          <h2>Impossible d'afficher cet événement</h2>
          <p class="muted">La feuille de route n'a pas pu être chargée ou cet événement n'est plus accessible.</p>
          <div class="row-actions" style="margin-top: 1rem">
            <button type="button" class="btn btn-accent btn-sm" (click)="loadPlanner()">Réessayer</button>
            <a routerLink="/organizer" class="btn btn-outline btn-sm">Retour à mes événements</a>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .planner-wrap { padding: 1.75rem 1.25rem 4.25rem; max-width: 1020px; }
    .planner-head {
      display: flex; justify-content: space-between; align-items: flex-end;
      gap: 1.25rem; flex-wrap: wrap;
      padding-bottom: 1.4rem; margin-bottom: 2rem; border-bottom: 1px solid var(--border);
    }
    .back-link {
      display: inline-flex; align-items: center; gap: 0.4rem; margin-bottom: 0.65rem;
      font-size: 0.85rem; font-weight: 600; color: var(--muted);
    }
    .back-link:hover { color: var(--heading); }
    .title-line { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .title-line h1 { margin: 0; font-size: clamp(1.5rem, 2.8vw, 2rem); letter-spacing: -0.025em; }
    .sub-line { margin: 0.3rem 0 0; font-size: 0.91rem; color: var(--muted); }

    .planner-section { padding-bottom: 2.25rem; margin-bottom: 2.25rem; border-bottom: 1px solid var(--border); }
    .planner-section.last { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
    .sec-head { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.15rem; }
    h2 { margin: 0; font-size: 1.2rem; }
    .human-summary { margin: 0.28rem 0 0; font-size: 0.92rem; color: var(--muted); }

    .stacked-bar {
      height: 11px; border-radius: 999px; background: var(--surface-soft);
      overflow: hidden; display: flex; margin-bottom: 1.2rem;
    }
    .bar-confirmed { background: var(--teal); height: 100%; transition: width 0.3s ease; }
    .bar-confirmed.over { background: var(--danger); }
    .bar-pending { background: var(--sand); height: 100%; transition: width 0.3s ease; }
    .head-actions { display: flex; align-items: center; gap: 0.55rem; flex-wrap: wrap; }
    .budget-note { margin: 0.9rem 0 0; font-size: 0.85rem; color: var(--muted); }
    .budget-note strong { color: var(--heading); font-variant-numeric: tabular-nums; }
    .error-box { padding: 1.75rem; max-width: 560px; margin: 2rem auto; text-align: center; }
    .error-box .row-actions { justify-content: center; }
    @media print {
      .no-print, .back-link { display: none !important; }
      .planner-wrap { padding: 0; max-width: none; }
      .planner-section { break-inside: avoid; }
    }

    .budget-figures {
      margin: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem;
    }
    .budget-figures dt {
      display: inline-flex; align-items: center; gap: 0.4rem;
      font-size: 0.78rem; font-weight: 600; color: var(--muted); margin-bottom: 0.25rem;
    }
    .budget-figures dd {
      margin: 0; font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.25rem; font-weight: 800; color: var(--heading);
      font-variant-numeric: tabular-nums;
    }
    .danger-text { color: var(--danger) !important; }
    .leg-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .leg-dot.confirmed { background: var(--teal); }
    .leg-dot.pending { background: var(--sand); }

    .services-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.75rem; }
    .service-item {
      padding: 0.85rem 1rem; border-radius: var(--radius-sm);
      border: 1px solid var(--border); background: var(--surface);
      display: flex; justify-content: space-between; align-items: center; gap: 0.6rem;
    }
    .service-item.done { border-color: rgba(13, 148, 136, 0.35); background: var(--teal-soft); }
    .service-item strong { display: block; font-size: 0.92rem; color: var(--heading); }
    .srv-status { font-size: 0.78rem; color: var(--muted); }
    .link-sm { color: var(--teal-dark); font-weight: 600; font-size: 0.83rem; }
    .link-sm:hover { text-decoration: underline; }

    .proposals-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
    .proposals-grid.compare { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .proposal-card { padding: 1.35rem; border-radius: var(--radius); display: flex; flex-direction: column; gap: 0.45rem; }
    .price-big { margin: 0.15rem 0 0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 1.35rem; font-weight: 800; color: var(--heading); font-variant-numeric: tabular-nums; }
    .prop-copy { margin: 0; font-size: 0.87rem; color: var(--text); line-height: 1.5; }

    .flat-row {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;
      padding: 0.95rem 0; border-bottom: 1px solid var(--border);
    }
    .flat-row:last-child { border-bottom: none; }
    .flat-row.no-border { border-bottom: none; padding: 0 0 0.6rem; }
    .row-main { flex: 1; min-width: 240px; }
    .row-title { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.3rem; }
    .pro-link { font-weight: 700; color: var(--heading); font-size: 0.97rem; }
    .pro-link:hover { color: var(--teal-dark); text-decoration: underline; }
    .price-line { margin: 0; font-weight: 700; color: var(--heading); font-size: 0.94rem; font-variant-numeric: tabular-nums; }
    .muted { color: var(--muted); margin: 0; font-size: 0.87rem; }
    .muted strong { color: var(--heading); font-variant-numeric: tabular-nums; }
    .row-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.4rem; }

    .booking-row { padding: 1rem 0; border-bottom: 1px solid var(--border); }
    .booking-row:last-child { border-bottom: none; }
    .inline-panel { display: flex; gap: 0.6rem; flex-wrap: wrap; padding: 0.7rem 0; align-items: center; }
    .inline-panel .form-control { max-width: 340px; }
    .star-picker { display: inline-flex; align-items: center; gap: 0.15rem; padding: 0.25rem 0.55rem; border-radius: var(--radius-sm); background: var(--surface-soft); }
    .star-btn {
      width: 34px; height: 34px; border: none; background: transparent; padding: 0;
      color: var(--muted); cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      border-radius: 8px; transition: transform 0.12s ease, color 0.12s ease;
    }
    .star-btn:hover { transform: scale(1.12); }
    .star-btn.active { color: var(--sand); }
    .star-val { font-size: var(--fs-xs); font-weight: 700; color: var(--heading); margin-left: 0.35rem; font-variant-numeric: tabular-nums; }

    .timeline {
      list-style: none; padding: 0.3rem 0 0 0.45rem; margin: 0.45rem 0 0;
      border-left: 1.5px solid var(--border); display: flex; flex-direction: column; gap: 0.48rem; font-size: 0.82rem;
    }
    .timeline li { position: relative; padding-left: 0.85rem; }
    .tl-dot {
      position: absolute; left: -0.75rem; top: 0.34rem;
      width: 7px; height: 7px; border-radius: 50%; background: var(--teal);
    }
    .tl-reason { margin: 0.12rem 0 0; color: var(--muted); }

    @media (max-width: 760px) {
      .budget-figures { grid-template-columns: repeat(2, 1fr); }
      .proposals-grid.compare { grid-template-columns: 1fr; }
    }
  `]
})
export class EventPlannerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly plannerService = inject(PlannerService);
  private readonly toast = inject(ToastService);

  protected readonly data = signal<EventPlannerData | null>(null);
  protected readonly loading = signal(true);
  protected readonly cancellingBookingId = signal<number | null>(null);
  protected readonly reviewingBookingId = signal<number | null>(null);
  protected readonly hoverRating = signal(0);
  protected cancelReason = '';
  protected reviewRating = 5;
  protected reviewComment = '';

  private readonly fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  private eventId = 0;

  protected readonly confirmedPercent = computed(() => {
    const b = this.data()?.budget;
    if (!b || b.totalBudget <= 0) return 0;
    return Math.min(100, Math.round((b.confirmedAmount / b.totalBudget) * 100));
  });

  protected readonly pendingPercent = computed(() => {
    const b = this.data()?.budget;
    if (!b || b.totalBudget <= 0) return 0;
    const raw = Math.round((b.pendingAmount / b.totalBudget) * 100);
    return Math.min(100 - this.confirmedPercent(), raw);
  });

  protected readonly budgetHumanSentence = computed(() => {
    const b = this.data()?.budget;
    if (!b) return '';
    if (b.overBudget) {
      return `Vos prestations confirmées dépassent votre budget de ${this.fmt.format(Math.abs(b.remainingBudget))} DH.`;
    }
    if (b.atRisk) {
      return `Si vos réservations en attente sont confirmées, votre budget global sera dépassé.`;
    }
    return `Vous êtes dans votre budget, avec ${this.fmt.format(b.remainingBudget)} DH encore disponibles.`;
  });

  protected readonly servicesHumanSentence = computed(() => {
    const services = this.data()?.event.services ?? [];
    const remaining = services.filter((s) => s.status !== 'CONFIRMED').map((s) => s.categoryName);
    if (remaining.length === 0) return 'Toutes vos prestations sont confirmées.';
    return `Il vous reste ${remaining.length} prestation(s) à finaliser : ${remaining.join(', ')}.`;
  });

  private readonly destroyRef = inject(DestroyRef);
  protected readonly today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  protected readonly busyId = signal<number | null>(null);
  protected readonly pendingConfirm = signal<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'accent';
    run: () => void;
  } | null>(null);

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.eventId = Number(params.get('id'));
        this.loading.set(true);
        this.loadPlanner();
      });
  }

  executePendingConfirm(): void {
    const action = this.pendingConfirm();
    this.pendingConfirm.set(null);
    action?.run();
  }

  askAcceptProposal(p: ProposalItem): void {
    const b = this.data()?.budget;
    const price = p.proposedPrice ?? 0;
    let msg = `Vous allez accepter le devis de ${p.professionalName} (${p.categoryName}) pour ${this.fmt.format(price)} DH.`;
    if (b) {
      const projected = b.confirmedAmount + b.pendingAmount + price;
      const remainingAfter = b.totalBudget - projected;
      const pct = b.totalBudget > 0 ? Math.round((projected / b.totalBudget) * 100) : 0;
      msg += `\n\nImpact budget : ${this.fmt.format(projected)} DH engagés sur ${this.fmt.format(b.totalBudget)} DH (${pct} %).`;
      if (remainingAfter < 0) {
        msg += ` Attention : dépassement estimé de ${this.fmt.format(Math.abs(remainingAfter))} DH.`;
      } else {
        msg += ` Il vous restera ${this.fmt.format(remainingAfter)} DH disponibles.`;
      }
    }
    this.pendingConfirm.set({
      title: 'Accepter ce devis ?',
      message: msg,
      confirmLabel: 'Confirmer le devis',
      tone: 'accent',
      run: () => this.acceptProposal(p.id)
    });
  }

  askRejectProposal(p: ProposalItem): void {
    this.pendingConfirm.set({
      title: 'Refuser ce devis ?',
      message: `La proposition de ${p.professionalName} (${this.fmt.format(p.proposedPrice)} DH) sera marquée comme refusée.`,
      confirmLabel: 'Refuser',
      tone: 'danger',
      run: () => this.rejectProposal(p.id)
    });
  }

  printRoadmap(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  isProposalExpired(validUntil: string): boolean {
    return !!validUntil && validUntil < this.today;
  }

  canCompleteBooking(eventDate: string): boolean {
    return !eventDate || eventDate <= this.today;
  }

  openReviewPanel(bookingId: number): void {
    this.cancellingBookingId.set(null);
    this.reviewingBookingId.set(bookingId);
  }

  openCancelPanel(bookingId: number): void {
    this.reviewingBookingId.set(null);
    this.cancellingBookingId.set(bookingId);
  }

  isLowestForCategory(proposalId: number, categoryName: string): boolean {
    const same = (this.data()?.proposals ?? []).filter(
      (p) => p.categoryName === categoryName && p.status === 'PENDING'
    );
    if (same.length < 2) return false;
    const min = Math.min(...same.map((p) => p.proposedPrice));
    return same.some((p) => p.id === proposalId && p.proposedPrice === min);
  }

  loadPlanner(): void {
    this.plannerService.getEventPlanner(this.eventId).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.toast.error(err?.error?.message ?? 'Impossible de charger cet événement.');
        this.loading.set(false);
      }
    });
  }

  acceptProposal(proposalId: number): void {
    this.busyId.set(proposalId);
    this.plannerService.acceptProposal(proposalId).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Proposition acceptée. En attente de confirmation du prestataire.');
        this.loadPlanner();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractApiError(err, "Oups, cette action n'a pas pu aboutir. Réessayez dans un instant."));
      }
    });
  }

  rejectProposal(proposalId: number): void {
    this.busyId.set(proposalId);
    this.plannerService.rejectProposal(proposalId).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.info('Proposition refusée.');
        this.loadPlanner();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractApiError(err, "Oups, cette action n'a pas pu aboutir. Réessayez dans un instant."));
      }
    });
  }

  confirmCancel(bookingId: number): void {
    if (!this.cancelReason.trim()) {
      this.toast.error("Indiquez un motif d'annulation.");
      return;
    }
    this.plannerService.cancelBookingAsOrganizer(bookingId, this.cancelReason).subscribe({
      next: () => {
        this.cancellingBookingId.set(null);
        this.cancelReason = '';
        this.toast.info('Réservation annulée.');
        this.loadPlanner();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Annulation impossible.')
    });
  }

  completeBooking(bookingId: number): void {
    this.plannerService.completeBookingAsOrganizer(bookingId).subscribe({
      next: () => {
        this.toast.success('Prestation marquée comme terminée.');
        this.loadPlanner();
      },
      error: (err) => this.toast.error(err?.error?.message ?? "Clôture impossible avant la date de l'événement.")
    });
  }

  submitReview(bookingId: number): void {
    this.plannerService.submitReview(bookingId, this.reviewRating, this.reviewComment).subscribe({
      next: () => {
        this.reviewingBookingId.set(null);
        this.reviewComment = '';
        this.reviewRating = 5;
        this.toast.success('Votre avis vérifié a été publié.');
        this.loadPlanner();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Impossible de publier cet avis.')
    });
  }

  formatEventServiceStatus(status: EventServiceStatus): string {
    const labels: Record<EventServiceStatus, string> = {
      TO_SEARCH: 'À rechercher',
      QUOTE_REQUESTED: 'Demande envoyée',
      PROPOSAL_RECEIVED: 'Devis reçu',
      PENDING_CONFIRMATION: 'En attente',
      CONFIRMED: 'Confirmé'
    };
    return labels[status];
  }

  formatQuoteRequestStatus(status: QuoteRequestStatus): string {
    const labels: Record<QuoteRequestStatus, string> = {
      SENT: 'Envoyée',
      QUOTED: 'Devis reçu',
      DECLINED: 'Déclinée',
      CANCELLED: 'Annulée',
      EXPIRED: 'Expirée'
    };
    return labels[status];
  }

  formatProposalStatus(status: ProposalStatus): string {
    const labels: Record<ProposalStatus, string> = {
      PENDING: 'En attente',
      ACCEPTED: 'Acceptée',
      REJECTED: 'Refusée',
      WITHDRAWN: 'Retirée',
      EXPIRED: 'Expirée'
    };
    return labels[status];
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
}
