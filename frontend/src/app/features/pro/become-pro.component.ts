import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { ToastService } from '../../core/services/toast.service';
import { ProfessionalCard } from '../../core/models/professional.models';
import { formatRoleLabel } from '../../core/utils/formatters';

@Component({
  selector: 'app-become-pro',
  imports: [RouterLink],
  template: `
    <div class="container page-wrap">
      <div class="split-stage">
        <section class="story-col">
          <div class="photo-frame arch-frame">
            <img src="/images/hero-fes.jpg" alt="Réception marocaine préparée par des prestataires à Fès" loading="eager" />
            <div class="photo-scrim" aria-hidden="true"></div>

            <div class="photo-caption">
              <span class="kicker">Rejoindre EventNear</span>
              <h1>Faites rayonner votre savoir-faire.</h1>
              <p>
                Salles, traiteurs, photographes, DJ ou décorateurs : présentez votre travail
                simplement et échangez directement avec des organisateurs près de chez vous.
              </p>
            </div>
          </div>

          @if (verifiedPeers().length > 0) {
            <div class="peers-line">
              <div class="peer-avatars" aria-hidden="true">
                @for (p of verifiedPeers(); track p.id) {
                  @if (resolveImg(p.coverImageUrl); as url) {
                    <img [src]="url" alt="" />
                  }
                }
              </div>
              <p>
                Déjà présents à Fès :
                @for (p of verifiedPeers(); track p.id; let last = $last) {
                  <a [routerLink]="['/professionals', p.id]">{{ p.businessName }}</a>@if (!last) {, }
                }
              </p>
            </div>
          }
        </section>

        <aside class="cta-col">
          <div class="card action-card">
            @if (auth.isAuthenticated()) {
              @if (auth.userRole() === 'PROFESSIONAL') {
                <span class="card-kicker">Votre espace est prêt</span>
                <h2>Bon retour, {{ auth.currentUser()?.firstName }}</h2>
                <p class="card-sub">
                  Retrouvez votre fiche publique, vos tarifs, vos disponibilités et vos demandes de devis depuis votre tableau de bord.
                </p>
                <a routerLink="/pro" class="btn btn-accent full-width">Ouvrir mon espace prestataire</a>
              } @else {
                <span class="card-kicker">Session en cours</span>
                <h2>Connecté en tant que {{ currentRoleLabel() }}</h2>
                <p class="card-sub">
                  Vous êtes actuellement connecté avec <strong>{{ auth.currentUser()?.email }}</strong>.
                  Fermez cette session pour ouvrir un compte prestataire.
                </p>
                <div class="stack-actions">
                  <a [routerLink]="auth.getDashboardRoute()" class="btn btn-outline full-width">Retour à mon espace</a>
                  <button type="button" class="btn btn-accent full-width" (click)="switchToProSignup()">
                    Se déconnecter et continuer
                  </button>
                </div>
              }
            } @else {
              <span class="card-kicker">Inscription gratuite</span>
              <h2>Ouvrez votre vitrine en quelques minutes</h2>
              <p class="card-sub">
                Créez votre compte prestataire pour publier vos photos, vos formules en dirhams et recevoir des demandes sérieuses.
              </p>

              <ul class="quiet-points">
                <li>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  <span>0 % de commission sur vos devis</span>
                </li>
                <li>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  <span>Demandes qualifiées : date, ville et nombre d'invités</span>
                </li>
                <li>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  <span>Agenda clair qui évite les doubles réservations</span>
                </li>
                <li>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                  <span>Badge Vérifié activé après contrôle de votre profil</span>
                </li>
              </ul>

              <div class="stack-actions">
                <a routerLink="/register" [queryParams]="{ role: 'PROFESSIONAL' }" class="btn btn-accent full-width">
                  Créer mon compte prestataire
                </a>
                <a routerLink="/login" class="btn btn-outline full-width">
                  Déjà inscrit ? Se connecter
                </a>
              </div>
            }
          </div>
        </aside>
      </div>

      <ol class="calm-steps" aria-label="Étapes de démarrage">
        <li>
          <span>01</span>
          <div>
            <strong>Ouvrez votre compte</strong>
            <p>Votre espace professionnel est accessible immédiatement.</p>
          </div>
        </li>
        <li>
          <span>02</span>
          <div>
            <strong>Présentez vos prestations</strong>
            <p>Ajoutez vos photos, vos tarifs en dirhams et vos zones.</p>
          </div>
        </li>
        <li>
          <span>03</span>
          <div>
            <strong>Échangez directement</strong>
            <p>Recevez des demandes qualifiées et faites valider votre profil.</p>
          </div>
        </li>
      </ol>
    </div>
  `,
  styles: [`
    .page-wrap { padding: 2rem 1.25rem 4rem; }

    .split-stage {
      display: grid; grid-template-columns: minmax(0, 1.18fr) 420px;
      gap: 2.5rem; align-items: stretch;
    }

    .story-col { display: flex; flex-direction: column; gap: 1.25rem; }

    .photo-frame {
      position: relative; flex: 1; min-height: 410px;
      background: #0f172a; box-shadow: var(--shadow);
    }
    .photo-frame img {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: cover; display: block;
    }
    .photo-scrim {
      position: absolute; inset: 0;
      background: linear-gradient(
        180deg,
        rgba(10, 20, 35, 0.08) 0%,
        rgba(10, 20, 35, 0.25) 45%,
        rgba(10, 20, 35, 0.86) 100%
      );
    }
    .photo-caption {
      position: relative; z-index: 1; height: 100%;
      padding: 2rem 2.1rem;
      display: flex; flex-direction: column; justify-content: flex-end;
    }
    .kicker {
      display: inline-block; align-self: flex-start; margin-bottom: 0.7rem;
      padding: 0.26rem 0.72rem; border-radius: 999px;
      background: rgba(255, 255, 255, 0.16); backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.24);
      color: #ccfbf1; font-size: 0.72rem; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.07em;
    }
    .photo-caption h1 {
      margin: 0 0 0.55rem; color: #fff;
      font-size: clamp(1.75rem, 3.2vw, 2.45rem);
      font-weight: 800; line-height: 1.12; letter-spacing: -0.028em;
    }
    .photo-caption p {
      margin: 0; max-width: 50ch;
      color: rgba(241, 245, 249, 0.92); font-size: 0.95rem; line-height: 1.6;
    }

    .peers-line {
      display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap;
      padding: 0.25rem 0.2rem 0;
    }
    .peer-avatars { display: inline-flex; }
    .peer-avatars img {
      width: 32px; height: 32px; border-radius: 50%; object-fit: cover;
      border: 2px solid var(--bg); margin-left: -8px; background: var(--surface-soft);
    }
    .peer-avatars img:first-child { margin-left: 0; }
    .peers-line p { margin: 0; font-size: 0.84rem; color: var(--muted); line-height: 1.45; }
    .peers-line a { color: var(--heading); font-weight: 600; }
    .peers-line a:hover { color: var(--teal-dark); text-decoration: underline; }

    .cta-col { display: flex; }
    .action-card {
      width: 100%; padding: 2.1rem; border-radius: var(--radius); box-shadow: var(--shadow);
      display: flex; flex-direction: column; justify-content: center;
    }
    .card-kicker {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--sand); margin-bottom: 0.35rem;
    }
    .action-card h2 { margin: 0 0 0.45rem; font-size: 1.48rem; letter-spacing: -0.02em; line-height: 1.22; }
    .card-sub { margin: 0 0 1.45rem; font-size: 0.91rem; color: var(--muted); line-height: 1.6; }

    .quiet-points {
      list-style: none; margin: 0 0 1.65rem; padding: 0;
      display: flex; flex-direction: column; gap: 0.7rem;
    }
    .quiet-points li {
      display: flex; align-items: flex-start; gap: 0.6rem;
      font-size: 0.9rem; color: var(--text); line-height: 1.48;
    }
    .quiet-points svg { color: var(--teal); margin-top: 0.16rem; flex-shrink: 0; }

    .stack-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .full-width { width: 100%; }

    .calm-steps {
      list-style: none; margin: 3rem 0 0; padding: 2rem 0 0;
      border-top: 1px solid var(--border);
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2rem;
    }
    .calm-steps li { display: flex; align-items: flex-start; gap: 0.85rem; }
    .calm-steps span {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.78rem; font-weight: 800; color: var(--sand);
      padding-top: 0.14rem; font-variant-numeric: tabular-nums;
    }
    .calm-steps strong { display: block; font-size: 0.96rem; color: var(--heading); margin-bottom: 0.22rem; }
    .calm-steps p { margin: 0; font-size: 0.86rem; color: var(--muted); line-height: 1.55; }

    @media (max-width: 960px) {
      .split-stage { grid-template-columns: 1fr; gap: 1.75rem; }
      .photo-frame { min-height: 300px; }
      .calm-steps { grid-template-columns: 1fr; gap: 1.25rem; }
    }
    @media (max-width: 540px) {
      .photo-caption, .action-card { padding: 1.5rem; }
    }
  `]
})
export class BecomeProComponent implements OnInit {
  private readonly proService = inject(ProfessionalService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly allPros = signal<ProfessionalCard[]>([]);

  protected readonly verifiedPeers = computed(() =>
    this.allPros()
      .filter((p) => p.verificationStatus === 'VERIFIED')
      .slice(0, 3)
  );

  protected readonly currentRoleLabel = computed(() => formatRoleLabel(this.auth.userRole()).toLowerCase());

  ngOnInit(): void {
    this.proService.search({ sortBy: 'score' }).subscribe({
      next: (list) => this.allPros.set(list),
      error: () => {}
    });
  }

  resolveImg(url?: string | null): string {
    return this.proService.resolveImageUrl(url) ?? '';
  }

  switchToProSignup(): void {
    this.auth.logout('/register', { role: 'PROFESSIONAL' });
    this.toast.info('Session fermée. Vous pouvez créer votre compte prestataire.');
  }
}
