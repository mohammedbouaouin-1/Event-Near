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
import { User } from '../../core/models/auth.models';
import { ModerationStatus, ReviewItem, VerificationStatus } from '../../core/models/professional.models';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';

type AdminTab = 'overview' | 'professionals' | 'referentials' | 'moderation';
type ProStatusFilter = 'ALL' | VerificationStatus;

@Component({
  selector: 'app-admin-workspace',
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, KpiCardComponent],
  template: `
    <div class="container admin-wrap">
      <header class="ws-head">
        <div>
          <span class="eyebrow">Administration</span>
          <h1>Tableau de bord EventNear</h1>
          <p class="ws-sub">Validation des prestataires, référentiels géographiques et modération en direct.</p>
        </div>

        <div class="tabs-bar" role="tablist" aria-label="Sections administration">
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'overview'" [attr.aria-selected]="activeTab() === 'overview'" (click)="activeTab.set('overview')">
            Vue d'ensemble
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'professionals'" [attr.aria-selected]="activeTab() === 'professionals'" (click)="activeTab.set('professionals')">
            Professionnels
            @if (pendingCount() > 0) {
              <span class="tab-count pending">{{ pendingCount() }} en attente</span>
            } @else {
              <span class="tab-count">{{ professionals().length }}</span>
            }
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'referentials'" [attr.aria-selected]="activeTab() === 'referentials'" (click)="activeTab.set('referentials')">
            Référentiels
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'moderation'" [attr.aria-selected]="activeTab() === 'moderation'" (click)="activeTab.set('moderation')">
            Avis & Utilisateurs <span class="tab-count">{{ reviews().length }}</span>
          </button>
        </div>
      </header>

      @if (activeTab() === 'overview' && stats(); as s) {
        <div class="kpi-grid">
          <app-kpi-card label="Utilisateurs" [value]="s.totalUsers" tone="navy" />
          <app-kpi-card label="Organisateurs" [value]="s.totalOrganizers" tone="teal" />
          <app-kpi-card label="Professionnels" [value]="s.totalProfessionals" tone="navy" />
          <app-kpi-card label="En attente validation" [value]="s.pendingProfessionals" tone="amber" />
          <app-kpi-card label="Profils vérifiés" [value]="s.verifiedProfessionals" tone="teal" />
          <app-kpi-card label="Événements créés" [value]="s.totalEvents" tone="navy" />
          <app-kpi-card label="Réservations confirmées" [value]="s.confirmedBookings + ' / ' + s.totalBookings" tone="teal" />
          <app-kpi-card label="Avis enregistrés" [value]="s.totalReviews" tone="amber" />
        </div>
      }

      @if (activeTab() === 'professionals') {
        <div class="card panel">
          <div class="panel-head">
            <h2>Validation des profils professionnels ({{ filteredProfessionals().length }})</h2>
            <div class="filter-bar">
              <input
                type="search"
                class="form-control search-input"
                [ngModel]="proQuery()"
                (ngModelChange)="proQuery.set($event)"
                placeholder="Rechercher un prestataire ou une ville..."
                aria-label="Rechercher un prestataire"
              />
              <div class="pill-group" role="group" aria-label="Filtrer par statut">
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'ALL'" (click)="proStatusFilter.set('ALL')">Tous</button>
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'PENDING'" (click)="proStatusFilter.set('PENDING')">En attente</button>
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'VERIFIED'" (click)="proStatusFilter.set('VERIFIED')">Vérifiés</button>
                <button type="button" class="filter-pill" [class.active]="proStatusFilter() === 'REJECTED'" (click)="proStatusFilter.set('REJECTED')">Rejetés</button>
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
                        <a [routerLink]="['/professionals', p.id]" class="pro-link">{{ p.businessName }}</a>
                        <span class="cell-sub">{{ p.ownerName }} · {{ p.ownerEmail }}</span>
                      </td>
                      <td>{{ p.primaryCityName }}</td>
                      <td>
                        <span class="badge" [class.badge-teal]="p.verificationStatus === 'VERIFIED'" [class.badge-amber]="p.verificationStatus === 'PENDING'" [class.badge-danger]="p.verificationStatus === 'REJECTED'">
                          {{ formatVerificationStatus(p.verificationStatus) }}
                        </span>
                      </td>
                      <td class="num-cell">
                        @if (p.reviewCount > 0) {
                          {{ p.averageRating | number:'1.1-1' }}/5 <span class="muted">({{ p.reviewCount }})</span>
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
                            <button type="button" class="btn btn-outline btn-sm" (click)="verifyPro(p.id, 'REJECTED')">Rejeter</button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="muted">Aucun profil professionnel ne correspond à ce filtre.</p>
          }
        </div>
      }

      @if (activeTab() === 'referentials') {
        <div class="ref-grid">
          <div class="card panel">
            <h2>Villes ({{ cities().length }})</h2>
            <div class="inline-form">
              <input type="text" class="form-control" [(ngModel)]="newCityName" placeholder="Nouvelle ville" aria-label="Nouvelle ville" />
              <button type="button" class="btn btn-accent btn-sm" (click)="addCity()">Ajouter</button>
            </div>
            @for (c of cities(); track c.id) {
              <div class="list-row compact">
                <span>{{ c.name }} <small class="muted">({{ c.active ? 'Active' : 'Inactive' }})</small></span>
                <button type="button" class="btn btn-outline btn-sm" (click)="toggleCity(c.id)">{{ c.active ? 'Désactiver' : 'Activer' }}</button>
              </div>
            }
          </div>

          <div class="card panel">
            <h2>Catégories ({{ categories().length }})</h2>
            <div class="inline-form">
              <input type="text" class="form-control" [(ngModel)]="newCategoryName" placeholder="Nouvelle catégorie" aria-label="Nouvelle catégorie" />
              <button type="button" class="btn btn-accent btn-sm" (click)="addCategory()">Ajouter</button>
            </div>
            @for (cat of categories(); track cat.id) {
              <div class="list-row compact">
                <span>{{ cat.name }} <small class="muted">({{ cat.active ? 'Active' : 'Inactive' }})</small></span>
                <button type="button" class="btn btn-outline btn-sm" (click)="toggleCategory(cat.id)">{{ cat.active ? 'Désactiver' : 'Activer' }}</button>
              </div>
            }
          </div>

          <div class="card panel">
            <h2>Types d'événements ({{ eventTypes().length }})</h2>
            <div class="inline-form">
              <input type="text" class="form-control" [(ngModel)]="newEventTypeName" placeholder="Nouveau type" aria-label="Nouveau type" />
              <button type="button" class="btn btn-accent btn-sm" (click)="addEventType()">Ajouter</button>
            </div>
            @for (et of eventTypes(); track et.id) {
              <div class="list-row compact">
                <span>{{ et.name }} <small class="muted">({{ et.active ? 'Actif' : 'Inactif' }})</small></span>
                <button type="button" class="btn btn-outline btn-sm" (click)="toggleEventType(et.id)">{{ et.active ? 'Désactiver' : 'Activer' }}</button>
              </div>
            }
          </div>
        </div>
      }

      @if (activeTab() === 'moderation') {
        <div class="card panel" style="margin-bottom: 1.35rem">
          <h2>Modération des avis ({{ reviews().length }})</h2>
          @for (r of reviews(); track r.id) {
            <div class="list-row">
              <div>
                <div class="row-title">
                  <a [routerLink]="['/professionals', r.professionalId]" class="pro-link">{{ r.professionalName }}</a>
                  <span class="muted">{{ r.rating }}/5 par {{ r.organizerName }}</span>
                  <span class="badge" [class.badge-teal]="r.moderationStatus === 'PUBLISHED'" [class.badge-amber]="r.moderationStatus === 'FLAGGED'">
                    {{ formatModerationStatus(r.moderationStatus) }}
                  </span>
                </div>
                @if (r.comment) { <p class="muted">{{ r.comment }}</p> }
                <small class="muted">{{ r.createdAt | date:'dd/MM/yyyy HH:mm' }}</small>
              </div>
              <div class="btn-row">
                @if (r.moderationStatus !== 'PUBLISHED') {
                  <button type="button" class="btn btn-accent btn-sm" (click)="moderateReview(r.id, 'PUBLISHED')">Publier</button>
                }
                @if (r.moderationStatus !== 'HIDDEN') {
                  <button type="button" class="btn btn-outline btn-sm" (click)="moderateReview(r.id, 'HIDDEN')">Masquer</button>
                }
              </div>
            </div>
          } @empty {
            <p class="muted">Aucun avis publié pour le moment.</p>
          }
        </div>

        <div class="card panel">
          <div class="panel-head">
            <h2>Comptes utilisateurs ({{ filteredUsers().length }})</h2>
            <input
              type="search"
              class="form-control search-input"
              [ngModel]="userQuery()"
              (ngModelChange)="userQuery.set($event)"
              placeholder="Filtrer par nom ou email..."
              aria-label="Filtrer les utilisateurs"
            />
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
                        <strong>{{ u.firstName }} {{ u.lastName }}</strong>
                        <span class="cell-sub">{{ u.email }}</span>
                      </td>
                      <td><span class="badge">{{ formatRole(u.role) }}</span></td>
                      <td>
                        <span class="badge" [class.badge-teal]="u.active" [class.badge-danger]="!u.active">
                          {{ u.active ? 'Actif' : 'Désactivé' }}
                        </span>
                      </td>
                      <td class="col-right">
                        @if (u.role !== 'ADMIN') {
                          <button type="button" class="btn btn-outline btn-sm" (click)="toggleUser(u.id)">
                            {{ u.active ? 'Désactiver' : 'Réactiver' }}
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="muted">Aucun utilisateur trouvé.</p>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-wrap { padding: 1.75rem 1.25rem 4rem; }
    .ws-head {
      display: flex; justify-content: space-between; align-items: flex-end;
      gap: 1.25rem; flex-wrap: wrap;
      padding-bottom: 1.35rem; margin-bottom: 1.6rem; border-bottom: 1px solid var(--border);
    }
    .eyebrow {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--teal-dark); margin-bottom: 0.25rem;
    }
    .ws-head h1 { margin: 0 0 0.25rem; font-size: clamp(1.5rem, 2.8vw, 2rem); letter-spacing: -0.025em; }
    .ws-sub { margin: 0; font-size: 0.91rem; color: var(--muted); }
    .tab-count {
      margin-left: 0.3rem; font-size: 0.73rem; padding: 0.06rem 0.4rem;
      border-radius: 999px; background: var(--surface-soft); color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .tab-btn.active .tab-count { background: var(--teal-soft); color: var(--teal-dark); }
    .tab-count.pending { background: var(--amber-soft); color: var(--amber); }

    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.89rem; }
    .data-table th {
      text-align: left; padding: 0.65rem 0.75rem; font-size: 0.74rem; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted);
      border-bottom: 1px solid var(--border);
    }
    .data-table td { padding: 0.85rem 0.75rem; border-bottom: 1px solid var(--border); vertical-align: middle; }
    .data-table tr:last-child td { border-bottom: none; }
    .cell-sub { display: block; font-size: 0.79rem; color: var(--muted); margin-top: 0.12rem; }
    .num-cell { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .col-right { text-align: right; }
    .btn-row.end { justify-content: flex-end; }

    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 1rem; }
    .panel { padding: 1.5rem; border-radius: 16px; }
    .panel-head {
      display: flex; justify-content: space-between; align-items: center;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem;
    }
    .panel-head h2 { margin: 0; }
    h2 { margin: 0 0 1rem; font-size: 1.16rem; }

    .filter-bar { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .search-input { width: 250px; padding: 0.48rem 0.8rem; font-size: 0.86rem; }
    .pill-group { display: inline-flex; gap: 0.35rem; flex-wrap: wrap; }
    .filter-pill {
      padding: 0.36rem 0.75rem; border-radius: 999px; border: 1px solid var(--border);
      background: var(--surface); color: var(--muted); font-family: inherit;
      font-size: 0.8rem; font-weight: 600; cursor: pointer;
    }
    .filter-pill.active { background: var(--navy); border-color: var(--navy); color: #fff; }

    .row-title { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .pro-link { font-weight: 700; color: var(--heading); }
    .pro-link:hover { color: var(--teal-dark); text-decoration: underline; }
    .list-row {
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
      flex-wrap: wrap; padding: 0.9rem 0; border-bottom: 1px solid var(--border);
    }
    .list-row.compact { padding: 0.62rem 0; }
    .list-row:last-child { border-bottom: none; }
    .muted { color: var(--muted); margin: 0.2rem 0 0; font-size: 0.87rem; }
    .row-title .muted { margin: 0; }
    .btn-row { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .ref-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.2rem; align-items: start; }
    .inline-form { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
  `]
})
export class AdminWorkspaceComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly toast = inject(ToastService);

  protected readonly activeTab = signal<AdminTab>('overview');
  protected readonly stats = signal<GlobalStats | null>(null);
  protected readonly professionals = signal<AdminProfessional[]>([]);
  protected readonly users = signal<User[]>([]);
  protected readonly reviews = signal<ReviewItem[]>([]);
  protected readonly cities = signal<AdminCity[]>([]);
  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly eventTypes = signal<AdminEventType[]>([]);
  protected readonly proQuery = signal('');
  protected readonly proStatusFilter = signal<ProStatusFilter>('ALL');
  protected readonly userQuery = signal('');

  protected newCityName = '';
  protected newCategoryName = '';
  protected newEventTypeName = '';

  protected readonly pendingCount = computed(
    () => this.professionals().filter((p) => p.verificationStatus === 'PENDING').length
  );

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

  protected readonly filteredUsers = computed(() => {
    const q = this.userQuery().trim().toLowerCase();
    if (!q) return this.users();
    return this.users().filter((u) =>
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      this.formatRole(u.role).toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    this.loadAll();
  }

  private loadAll(): void {
    this.adminService.getStats().subscribe({ next: (d) => this.stats.set(d), error: () => {} });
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
        this.toast.success('Statut professionnel mis à jour.');
        this.loadAll();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Action impossible.')
    });
  }

  moderateReview(id: number, status: ModerationStatus): void {
    this.adminService.moderateReview(id, status).subscribe({
      next: () => {
        this.toast.success('Statut de modération appliqué.');
        this.loadAll();
      }
    });
  }

  toggleUser(id: number): void {
    this.adminService.toggleUserActive(id).subscribe({
      next: () => {
        this.toast.info('Statut du compte mis à jour.');
        this.loadAll();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Action impossible.')
    });
  }

  addCity(): void {
    if (!this.newCityName.trim()) return;
    this.adminService.createCity(this.newCityName).subscribe({
      next: () => {
        this.newCityName = '';
        this.toast.success('Ville ajoutée.');
        this.loadAll();
      }
    });
  }

  toggleCity(id: number): void {
    this.adminService.toggleCity(id).subscribe({ next: () => this.loadAll() });
  }

  addCategory(): void {
    if (!this.newCategoryName.trim()) return;
    this.adminService.createCategory(this.newCategoryName).subscribe({
      next: () => {
        this.newCategoryName = '';
        this.toast.success('Catégorie ajoutée.');
        this.loadAll();
      }
    });
  }

  toggleCategory(id: number): void {
    this.adminService.toggleCategory(id).subscribe({ next: () => this.loadAll() });
  }

  addEventType(): void {
    if (!this.newEventTypeName.trim()) return;
    this.adminService.createEventType(this.newEventTypeName).subscribe({
      next: () => {
        this.newEventTypeName = '';
        this.toast.success("Type d'événement ajouté.");
        this.loadAll();
      }
    });
  }

  toggleEventType(id: number): void {
    this.adminService.toggleEventType(id).subscribe({ next: () => this.loadAll() });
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
