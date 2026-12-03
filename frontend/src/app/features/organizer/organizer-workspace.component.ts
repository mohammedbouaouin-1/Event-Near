import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { timeGreeting } from '../../core/utils/greeting';
import { extractApiError } from '../../core/utils/api-error.util';
import { ReferentialService } from '../../core/services/referential.service';
import { EventService } from '../../core/services/event.service';
import { FavoriteService } from '../../core/services/favorite.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, City, EventType } from '../../core/models/referential.models';
import { EventItem, EventStatus } from '../../core/models/event.models';
import { ProfessionalCard } from '../../core/models/professional.models';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { ProCardComponent } from '../../shared/components/pro-card.component';

type OrgTab = 'events' | 'create' | 'favorites';

@Component({
  selector: 'app-organizer-workspace',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, DecimalPipe, EmptyStateComponent, ProCardComponent],
  template: `
    <div class="container workspace-wrap">
      <header class="ws-head">
        <div>
          <span class="eyebrow">Espace Organisateur</span>
          <h1>{{ greeting }}{{ auth.currentUser()?.firstName ? ' ' + auth.currentUser()?.firstName : '' }}</h1>
          <p class="ws-sub">{{ humanSubtitle() }}</p>
        </div>

        <div class="tabs-bar" role="tablist" aria-label="Sections organisateur">
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'events'" [attr.aria-selected]="activeTab() === 'events'" (click)="activeTab.set('events')">
            Mes événements
            <span class="tab-count">{{ events().length }}</span>
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'create'" [attr.aria-selected]="activeTab() === 'create'" (click)="openCreateTab()">
            {{ editingEventId() ? 'Modifier' : '+ Nouvel événement' }}
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'favorites'" [attr.aria-selected]="activeTab() === 'favorites'" (click)="activeTab.set('favorites')">
            Favoris
            <span class="tab-count">{{ favorites().length }}</span>
          </button>
        </div>
      </header>

      @if (activeTab() === 'events') {
        @if (loadingEvents()) {
          <div class="card spotlight-event" aria-busy="true">
            <div class="skeleton" style="height: 20px; width: 32%; margin-bottom: 0.75rem"></div>
            <div class="skeleton" style="height: 28px; width: 55%; margin-bottom: 0.75rem"></div>
            <div class="skeleton" style="height: 16px; width: 70%"></div>
          </div>
        } @else if (events().length === 0) {
          <app-empty-state
            title="Aucun événement planifié"
            description="Créez votre premier événement pour organiser vos prestations, comparer les devis et suivre votre budget."
          >
            <button type="button" class="btn btn-accent" (click)="startCreate()">Créer mon événement</button>
          </app-empty-state>
        } @else {
          @if (featuredEvent(); as main) {
            <article class="card spotlight-event">
              <div class="spot-main">
                <div class="spot-top">
                  <div class="spot-meta">
                    <span class="spot-tag">{{ main.eventTypeName }} · {{ formatEventStatus(main.status) }}</span>
                    <h2>{{ main.title }}</h2>
                    <p class="muted">
                      {{ main.cityName }} · {{ main.eventDate | date:'dd/MM/yyyy' }} · {{ main.guestCount }} invités ·
                      <strong>{{ main.totalBudget | number:'1.0-0' }} DH</strong>
                    </p>
                  </div>

                  <div class="countdown-big" aria-label="Compte à rebours">
                    <strong>{{ formatCountdownBadge(main.eventDate) }}</strong>
                    <span>{{ formatCountdownSub(main.eventDate) }}</span>
                  </div>
                </div>

                <p class="next-step-line">{{ nextStepMessage(main) }}</p>

                <div class="progress-wrap">
                  <div class="progress-track">
                    <div class="progress-fill" [style.width.%]="progressPercent(main)"></div>
                  </div>
                  <span class="progress-num">{{ confirmedServicesCount(main) }} / {{ main.services.length }} confirmées</span>
                </div>

                <div class="tags">
                  @for (srv of main.services; track srv.id) {
                    <span
                      class="srv-chip"
                      [class.confirmed]="srv.status === 'CONFIRMED'"
                      [class.active]="srv.status === 'PROPOSAL_RECEIVED' || srv.status === 'QUOTE_REQUESTED' || srv.status === 'PENDING_CONFIRMATION'"
                    >
                      {{ srv.categoryName }}
                    </span>
                  }
                </div>

                <div class="event-foot">
                  <div class="event-actions">
                    <a [routerLink]="['/organizer/events', main.id, 'planner']" class="btn btn-accent">
                      Ouvrir l'Event Planner
                    </a>
                    <a [routerLink]="['/explore']" [queryParams]="{ cityId: main.cityId, eventDate: main.eventDate }" class="btn btn-outline">
                      Trouver des prestataires
                    </a>
                  </div>

                  <div class="row-manage">
                    @if (confirmDeleteId() === main.id) {
                      <span class="confirm-label">Supprimer ?</span>
                      <button type="button" class="link-action danger" (click)="deleteEvent(main.id)">Confirmer</button>
                      <button type="button" class="link-action" (click)="confirmDeleteId.set(null)">Annuler</button>
                    } @else {
                      <button type="button" class="link-action" (click)="editEvent(main)">Modifier</button>
                      <button type="button" class="link-action danger" (click)="confirmDeleteId.set(main.id)">Supprimer</button>
                    }
                  </div>
                </div>
              </div>
            </article>
          }

          @if (otherEvents().length > 0) {
            <section class="other-events">
              <h3>Autres événements ({{ otherEvents().length }})</h3>
              <div class="compact-list">
                @for (ev of otherEvents(); track ev.id) {
                  <div class="compact-row">
                    <div>
                      <div class="compact-title">
                        <strong>{{ ev.title }}</strong>
                        <span class="badge">{{ ev.eventTypeName }}</span>
                      </div>
                      <p class="muted">
                        {{ ev.cityName }} · {{ ev.eventDate | date:'dd/MM/yyyy' }} · {{ confirmedServicesCount(ev) }}/{{ ev.services.length }} confirmées · {{ ev.totalBudget | number:'1.0-0' }} DH
                      </p>
                    </div>
                    <div class="event-actions">
                      <a [routerLink]="['/organizer/events', ev.id, 'planner']" class="btn btn-outline btn-sm">Event Planner</a>
                      <button type="button" class="link-action" (click)="editEvent(ev)">Modifier</button>
                      @if (confirmDeleteId() === ev.id) {
                        <button type="button" class="link-action danger" (click)="deleteEvent(ev.id)">Confirmer</button>
                        <button type="button" class="link-action" (click)="confirmDeleteId.set(null)">Annuler</button>
                      } @else {
                        <button type="button" class="link-action danger" (click)="confirmDeleteId.set(ev.id)">Supprimer</button>
                      }
                    </div>
                  </div>
                }
              </div>
            </section>
          }
        }
      }

      @if (activeTab() === 'create') {
        <div class="card wizard-card">
          <ol class="stepper" aria-label="Étapes de création">
            <li [class.active]="step() >= 1" [class.current]="step() === 1">1. Général</li>
            <li [class.active]="step() >= 2" [class.current]="step() === 2">2. Invités & Budget</li>
            <li [class.active]="step() >= 3" [class.current]="step() === 3">3. Prestations</li>
            <li [class.active]="step() >= 4" [class.current]="step() === 4">4. Confirmation</li>
          </ol>

          <form [formGroup]="eventForm" (ngSubmit)="submitEvent()">
            @if (step() === 1) {
              <div class="form-group">
                <label for="ev-title">Nom de l'événement *</label>
                <input id="ev-title" type="text" formControlName="title" class="form-control" placeholder="ex. Mariage Amine & Salma" />
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label for="ev-type">Type d'événement *</label>
                  <select id="ev-type" formControlName="eventTypeId" class="form-control">
                    <option value="">Sélectionner</option>
                    @for (et of eventTypes(); track et.id) {
                      <option [value]="et.id">{{ et.name }}</option>
                    }
                  </select>
                </div>
                <div class="form-group">
                  <label for="ev-city">Ville *</label>
                  <select id="ev-city" formControlName="cityId" class="form-control">
                    <option value="">Sélectionner</option>
                    @for (c of cities(); track c.id) {
                      <option [value]="c.id">{{ c.name }}</option>
                    }
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label for="ev-date">Date de l'événement *</label>
                <input id="ev-date" type="date" [min]="today" formControlName="eventDate" class="form-control" />
              </div>
            }

            @if (step() === 2) {
              <div class="grid-2">
                <div class="form-group">
                  <label for="ev-guests">Nombre d'invités *</label>
                  <input id="ev-guests" type="number" formControlName="guestCount" class="form-control" min="1" />
                </div>
                <div class="form-group">
                  <label for="ev-budget">Budget global (DH) *</label>
                  <input id="ev-budget" type="number" formControlName="totalBudget" class="form-control" min="0" />
                </div>
              </div>
              <div class="form-group">
                <label for="ev-desc">Description et précisions</label>
                <textarea id="ev-desc" formControlName="description" rows="3" class="form-control" placeholder="Précisez vos attentes..."></textarea>
              </div>
            }

            @if (step() === 3) {
              <p class="muted" style="margin-bottom: 0.85rem">Sélectionnez les prestations recherchées pour cet événement :</p>
              <div class="cat-grid">
                @for (cat of categories(); track cat.id) {
                  <label class="cat-choice" [class.selected]="selectedCategories().has(cat.id)">
                    <input type="checkbox" [checked]="selectedCategories().has(cat.id)" (change)="toggleCategory(cat.id)" />
                    <span>{{ cat.name }}</span>
                  </label>
                }
              </div>
            }

            @if (step() === 4) {
              <h3>Récapitulatif de votre événement</h3>
              <dl class="recap-grid">
                <div><dt>Événement</dt><dd>{{ eventForm.controls.title.value }}</dd></div>
                <div><dt>Type</dt><dd>{{ selectedEventTypeName() }}</dd></div>
                <div><dt>Ville</dt><dd>{{ selectedCityName() }}</dd></div>
                <div><dt>Date</dt><dd>{{ eventForm.controls.eventDate.value | date:'dd/MM/yyyy' }}</dd></div>
                <div><dt>Invités</dt><dd>{{ eventForm.controls.guestCount.value }} personnes</dd></div>
                <div><dt>Budget global</dt><dd>{{ eventForm.controls.totalBudget.value | number:'1.0-0' }} DH</dd></div>
              </dl>
              <div class="recap-cats">
                <span class="recap-cats-label">Prestations recherchées ({{ selectedCategoryNames().length }})</span>
                <div class="tags">
                  @for (name of selectedCategoryNames(); track name) {
                    <span class="badge badge-teal">{{ name }}</span>
                  }
                </div>
              </div>
            }

            <div class="wizard-actions">
              @if (step() > 1) {
                <button type="button" class="btn btn-outline" (click)="step.set(step() - 1)">Précédent</button>
              } @else {
                <span></span>
              }
              @if (step() < 4) {
                <button type="button" class="btn btn-primary" (click)="nextStep()">Suivant</button>
              } @else {
                <button type="submit" class="btn btn-accent" [disabled]="submitting()">
                  {{ submitting() ? 'Enregistrement...' : (editingEventId() ? 'Enregistrer les modifications' : 'Confirmer et créer') }}
                </button>
              }
            </div>
          </form>
        </div>
      }

      @if (activeTab() === 'favorites') {
        @if (favorites().length === 0) {
          <app-empty-state
            icon="heart"
            title="Aucun favori enregistré"
            description="Explorez le catalogue pour sauvegarder les prestataires qui retiennent votre attention."
          >
            <a routerLink="/explore" class="btn btn-accent">Explorer les prestataires</a>
          </app-empty-state>
        } @else {
          <div class="favs-grid">
            @for (pro of favorites(); track pro.id) {
              <app-pro-card
                [pro]="pro"
                [compact]="true"
                [favoritable]="true"
                [favorite]="true"
                (favoriteToggle)="removeFavorite($event)"
              />
            }
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .workspace-wrap { padding: 1.75rem 1.25rem 4rem; }
    .ws-head {
      display: flex; justify-content: space-between; align-items: flex-end;
      gap: 1.25rem; flex-wrap: wrap;
      padding-bottom: 1.4rem; margin-bottom: 1.85rem; border-bottom: 1px solid var(--border);
    }
    .eyebrow {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--sand); margin-bottom: 0.25rem;
    }
    .ws-head h1 { margin: 0 0 0.25rem; font-size: clamp(1.55rem, 2.8vw, 2.05rem); letter-spacing: -0.025em; }
    .ws-sub { margin: 0; font-size: 0.93rem; color: var(--muted); }
    .tab-count {
      margin-left: 0.35rem; font-size: 0.74rem; padding: 0.06rem 0.42rem;
      border-radius: 999px; background: var(--surface-soft); color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .tab-btn.active .tab-count { background: var(--teal-soft); color: var(--teal-dark); }

    .spotlight-event { padding: 1.85rem; border-radius: var(--radius); box-shadow: var(--shadow-sm); }
    .spot-main { display: flex; flex-direction: column; gap: 1.15rem; }
    .spot-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1.25rem; flex-wrap: wrap; }
    .spot-tag { font-size: 0.78rem; font-weight: 600; color: var(--teal-dark); }
    .spot-meta h2 { margin: 0.25rem 0 0.3rem; font-size: clamp(1.35rem, 2.5vw, 1.75rem); }
    .countdown-big {
      text-align: right; padding: 0.55rem 0.95rem; border-radius: var(--radius-sm);
      background: var(--sand-soft); font-variant-numeric: tabular-nums;
    }
    .countdown-big strong {
      display: block; font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.6rem; font-weight: 800; line-height: 1.05; color: var(--heading);
    }
    .countdown-big span { font-size: 0.74rem; font-weight: 600; color: var(--muted); }

    .next-step-line {
      margin: 0; padding: 0.78rem 1rem; border-radius: var(--radius-sm);
      background: var(--surface-soft); font-size: 0.9rem; color: var(--heading); font-weight: 500;
    }

    .progress-wrap { display: flex; align-items: center; gap: 0.9rem; }
    .progress-track { flex: 1; height: 7px; border-radius: 999px; background: var(--surface-soft); overflow: hidden; }
    .progress-fill { height: 100%; border-radius: 999px; background: var(--teal); transition: width 0.25s ease; }
    .progress-num { font-size: 0.82rem; font-weight: 600; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }

    .muted { color: var(--muted); margin: 0; font-size: 0.89rem; }
    .muted strong { color: var(--heading); font-variant-numeric: tabular-nums; }

    .tags { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .srv-chip {
      font-size: 0.78rem; font-weight: 600; padding: 0.24rem 0.68rem; border-radius: 999px;
      background: var(--surface-soft); color: var(--muted); border: 1px solid var(--border);
    }
    .srv-chip.active { background: var(--amber-soft); color: var(--amber); border-color: transparent; }
    .srv-chip.confirmed { background: var(--teal-soft); color: var(--teal-dark); border-color: transparent; }

    .event-foot {
      padding-top: 1rem; border-top: 1px solid var(--border);
      display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap;
    }
    .event-actions { display: flex; gap: 0.55rem; flex-wrap: wrap; align-items: center; }
    .row-manage { display: flex; align-items: center; gap: 0.75rem; }
    .confirm-label { font-size: 0.78rem; font-weight: 600; color: var(--danger); }
    .link-action {
      border: none; background: transparent; padding: 0;
      font-family: inherit; font-size: 0.82rem; font-weight: 600; color: var(--muted); cursor: pointer;
    }
    .link-action:hover { color: var(--heading); text-decoration: underline; }
    .link-action.danger { color: var(--danger); }

    .other-events { margin-top: 2.25rem; }
    .other-events h3 { margin: 0 0 0.85rem; font-size: 1.05rem; color: var(--muted); }
    .compact-list { border-top: 1px solid var(--border); }
    .compact-row {
      display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;
      padding: 1rem 0; border-bottom: 1px solid var(--border);
    }
    .compact-title { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.2rem; }

    .favs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem; }
    .wizard-card { max-width: 740px; margin: 0 auto; padding: 1.75rem; border-radius: var(--radius); }
    .stepper { list-style: none; padding: 0; display: flex; gap: 0.5rem; flex-wrap: wrap; margin: 0 0 1.5rem; }
    .stepper li { padding: 0.36rem 0.85rem; border-radius: 999px; font-size: 0.82rem; background: var(--surface-soft); color: var(--muted); font-weight: 600; }
    .stepper li.active { background: var(--teal-soft); color: var(--teal-dark); }
    .stepper li.current { background: var(--navy); color: #fff; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
    .cat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0.7rem; }
    .cat-choice {
      display: flex; align-items: center; gap: 0.55rem; padding: 0.78rem 0.85rem;
      border: 1.5px solid var(--border); border-radius: var(--radius-sm); cursor: pointer; background: var(--surface);
      font-size: 0.89rem; font-weight: 500;
    }
    .cat-choice.selected { border-color: var(--teal); background: var(--teal-soft); color: var(--heading); font-weight: 600; }

    .recap-grid {
      margin: 1rem 0 1.2rem; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.9rem;
      padding: 1rem 1.15rem; border-radius: var(--radius-sm); background: var(--surface-soft);
    }
    .recap-grid dt { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); margin-bottom: 0.2rem; }
    .recap-grid dd { margin: 0; font-size: 0.92rem; font-weight: 600; color: var(--heading); font-variant-numeric: tabular-nums; }
    .recap-cats-label { display: block; font-size: 0.78rem; font-weight: 700; color: var(--muted); margin-bottom: 0.5rem; }
    .wizard-actions { display: flex; justify-content: space-between; margin-top: 1.65rem; }
    @media (max-width: 680px) {
      .grid-2, .recap-grid { grid-template-columns: 1fr; }
      .countdown-big { text-align: left; }
    }
  `]
})
export class OrganizerWorkspaceComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly referentialService = inject(ReferentialService);
  private readonly eventService = inject(EventService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly activeTab = signal<OrgTab>('events');
  protected readonly step = signal(1);
  protected readonly cities = signal<City[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly eventTypes = signal<EventType[]>([]);
  protected readonly events = signal<EventItem[]>([]);
  protected readonly favorites = signal<ProfessionalCard[]>([]);
  protected readonly selectedCategories = signal<Set<number>>(new Set());
  protected readonly editingEventId = signal<number | null>(null);
  protected readonly confirmDeleteId = signal<number | null>(null);
  protected readonly submitting = signal(false);
  protected readonly loadingEvents = signal(true);
  protected readonly today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  protected readonly greeting = timeGreeting();

  protected readonly featuredEvent = computed<EventItem | null>(() => {
    const all = this.events();
    if (all.length === 0) return null;
    const upcoming = all.find(
      (e) => (e.status === 'PLANNING' || e.status === 'CONFIRMED') && this.daysUntil(e.eventDate) >= 0
    );
    return upcoming ?? all.find((e) => e.status === 'PLANNING' || e.status === 'CONFIRMED') ?? all[0];
  });

  protected readonly otherEvents = computed<EventItem[]>(() => {
    const main = this.featuredEvent();
    if (!main) return [];
    return this.events().filter((e) => e.id !== main.id);
  });

  protected readonly humanSubtitle = computed(() => {
    const main = this.featuredEvent();
    if (!main) return 'Créez votre premier événement pour organiser vos prestations et suivre votre budget.';
    const proposalsWaiting = main.services.filter((s) => s.status === 'PROPOSAL_RECEIVED');
    if (proposalsWaiting.length > 0) {
      return `Un devis vous attend pour ${proposalsWaiting.map((s) => s.categoryName).join(' et ')}.`;
    }
    const remaining = main.services.filter((s) => s.status !== 'CONFIRMED');
    if (remaining.length === 0) {
      return `Toutes les prestations de ${main.title} sont confirmées.`;
    }
    return `Il vous reste ${remaining.length} prestation(s) à finaliser pour ${main.title}.`;
  });

  protected readonly selectedEventTypeName = computed(() => {
    const id = Number(this.eventForm.controls.eventTypeId.value);
    return this.eventTypes().find((t) => t.id === id)?.name ?? '-';
  });

  protected readonly selectedCityName = computed(() => {
    const id = Number(this.eventForm.controls.cityId.value);
    return this.cities().find((c) => c.id === id)?.name ?? '-';
  });

  protected readonly selectedCategoryNames = computed(() => {
    const ids = this.selectedCategories();
    return this.categories().filter((c) => ids.has(c.id)).map((c) => c.name);
  });

  protected readonly eventForm = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    eventTypeId: ['', [Validators.required]],
    cityId: ['', [Validators.required]],
    eventDate: ['', [Validators.required]],
    guestCount: [100, [Validators.required, Validators.min(1)]],
    totalBudget: [20000, [Validators.required, Validators.min(0)]],
    description: ['']
  });

  ngOnInit(): void {
    this.referentialService.getCities().subscribe({ next: (d) => this.cities.set(d), error: () => {} });
    this.referentialService.getCategories().subscribe({ next: (d) => this.categories.set(d), error: () => {} });
    this.referentialService.getEventTypes().subscribe({ next: (d) => this.eventTypes.set(d), error: () => {} });
    this.loadEvents();
    this.loadFavorites();
  }

  confirmedServicesCount(ev: EventItem): number {
    return ev.services.filter((s) => s.status === 'CONFIRMED').length;
  }

  progressPercent(ev: EventItem): number {
    if (ev.services.length === 0) return 0;
    return Math.round((this.confirmedServicesCount(ev) / ev.services.length) * 100);
  }

  nextStepMessage(ev: EventItem): string {
    const proposalSrv = ev.services.find((s) => s.status === 'PROPOSAL_RECEIVED');
    if (proposalSrv) {
      return `Prochaine action : comparer le devis reçu pour ${proposalSrv.categoryName}.`;
    }
    const toSearch = ev.services.filter((s) => s.status === 'TO_SEARCH').map((s) => s.categoryName);
    if (toSearch.length > 0) {
      return `Il vous reste à trouver : ${toSearch.join(', ')}.`;
    }
    const pending = ev.services.filter((s) => s.status !== 'CONFIRMED').map((s) => s.categoryName);
    if (pending.length > 0) {
      return `En attente de réponse pour : ${pending.join(', ')}.`;
    }
    return 'Toutes vos prestations sont confirmées. Vous êtes prêt pour le jour J.';
  }

  formatCountdownBadge(iso: string): string {
    const diff = this.daysUntil(iso);
    if (diff === 0) return 'Jour J';
    if (diff > 0) return `J-${diff}`;
    return 'Passé';
  }

  formatCountdownSub(iso: string): string {
    const diff = this.daysUntil(iso);
    if (diff === 0) return "C'est aujourd'hui";
    if (diff === 1) return 'Demain';
    if (diff > 1) return 'jours restants';
    return 'Événement passé';
  }

  private daysUntil(iso: string): number {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return 0;
    const target = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  formatEventStatus(status: EventStatus): string {
    const labels: Record<EventStatus, string> = {
      PLANNING: 'En préparation',
      CONFIRMED: 'Confirmé',
      COMPLETED: 'Terminé',
      CANCELLED: 'Annulé'
    };
    return labels[status] ?? status;
  }

  openCreateTab(): void {
    if (this.activeTab() === 'create' && this.editingEventId()) {
      return;
    }
    this.startCreate();
  }

  startCreate(): void {
    this.editingEventId.set(null);
    this.step.set(1);
    this.selectedCategories.set(new Set());
    this.eventForm.reset({ title: '', eventTypeId: '', cityId: '', eventDate: '', guestCount: 100, totalBudget: 20000, description: '' });
    this.activeTab.set('create');
  }

  editEvent(ev: EventItem): void {
    this.editingEventId.set(ev.id);
    this.step.set(1);
    this.eventForm.patchValue({
      title: ev.title,
      eventTypeId: String(ev.eventTypeId),
      cityId: String(ev.cityId),
      eventDate: ev.eventDate,
      guestCount: ev.guestCount,
      totalBudget: ev.totalBudget,
      description: ev.description ?? ''
    });
    this.selectedCategories.set(new Set(ev.services.map((s) => s.categoryId)));
    this.activeTab.set('create');
  }

  toggleCategory(categoryId: number): void {
    const next = new Set(this.selectedCategories());
    if (next.has(categoryId)) next.delete(categoryId);
    else next.add(categoryId);
    this.selectedCategories.set(next);
  }

  nextStep(): void {
    if (this.step() === 1) {
      const c = this.eventForm.controls;
      if (c.title.invalid || c.eventTypeId.invalid || c.cityId.invalid || c.eventDate.invalid) {
        c.title.markAsTouched();
        c.eventTypeId.markAsTouched();
        c.cityId.markAsTouched();
        c.eventDate.markAsTouched();
        this.toast.error('Veuillez renseigner le nom, le type, la ville et la date.');
        return;
      }
      if (c.eventDate.value < this.today) {
        this.toast.error("La date de l'événement ne peut pas être dans le passé.");
        return;
      }
    }
    if (this.step() === 2) {
      const c = this.eventForm.controls;
      if (c.guestCount.invalid || c.totalBudget.invalid) {
        c.guestCount.markAsTouched();
        c.totalBudget.markAsTouched();
        this.toast.error("Indiquez un nombre d'invités (>= 1) et un budget valide.");
        return;
      }
    }
    if (this.step() === 3 && this.selectedCategories().size === 0) {
      this.toast.error('Sélectionnez au moins une catégorie de service.');
      return;
    }
    this.step.set(this.step() + 1);
  }

  submitEvent(): void {
    if (this.eventForm.invalid || this.selectedCategories().size === 0) {
      this.toast.error('Veuillez vérifier les informations saisies.');
      return;
    }
    const raw = this.eventForm.getRawValue();
    const payload = {
      title: raw.title,
      eventTypeId: Number(raw.eventTypeId),
      cityId: Number(raw.cityId),
      eventDate: raw.eventDate,
      guestCount: Number(raw.guestCount),
      totalBudget: Number(raw.totalBudget),
      description: raw.description,
      services: Array.from(this.selectedCategories()).map((categoryId) => ({ categoryId }))
    };

    this.submitting.set(true);
    const editId = this.editingEventId();
    const obs = editId ? this.eventService.updateEvent(editId, payload) : this.eventService.createEvent(payload);

    obs.subscribe({
      next: () => {
        this.submitting.set(false);
        this.editingEventId.set(null);
        this.loadEvents();
        this.activeTab.set('events');
        this.toast.success(editId ? 'Événement mis à jour.' : 'Événement créé avec succès.');
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.error(extractApiError(err, "Impossible d'enregistrer cet événement."));
      }
    });
  }

  deleteEvent(id: number): void {
    this.eventService.deleteEvent(id).subscribe({
      next: () => {
        this.confirmDeleteId.set(null);
        this.loadEvents();
        this.toast.info('Événement supprimé.');
      },
      error: (err) => this.toast.error(extractApiError(err, 'Suppression impossible.'))
    });
  }

  removeFavorite(proId: number): void {
    this.favoriteService.remove(proId).subscribe({
      next: () => {
        this.loadFavorites();
        this.toast.info('Retiré des favoris.');
      },
      error: () => this.toast.error('Impossible de retirer ce favori pour le moment.')
    });
  }

  private loadEvents(): void {
    this.loadingEvents.set(true);
    this.eventService.listMyEvents().subscribe({
      next: (d) => {
        this.events.set(d);
        this.loadingEvents.set(false);
      },
      error: () => {
        this.loadingEvents.set(false);
        this.toast.error('Impossible de charger vos événements.');
      }
    });
  }

  private loadFavorites(): void {
    this.favoriteService.list().subscribe({ next: (d) => this.favorites.set(d), error: () => {} });
  }
}
