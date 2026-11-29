import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { ToastService } from '../../core/services/toast.service';
import { ProfessionalCard } from '../../core/models/professional.models';

@Component({
  selector: 'app-become-pro',
  imports: [ReactiveFormsModule, RouterLink],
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

          <div class="human-notes">
            <ul class="quiet-points">
              <li>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                <span>Votre vitrine et vos tarifs en dirhams, gratuitement et sans commission</span>
              </li>
              <li>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                <span>Des demandes sérieuses précisant la date, la ville et le nombre d'invités</span>
              </li>
              <li>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                <span>Un agenda clair pour rester maître de vos disponibilités</span>
              </li>
            </ul>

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
          </div>
        </section>

        <aside class="form-col">
          <div class="card signup-card">
            @if (auth.isAuthenticated()) {
              @if (auth.userRole() === 'PROFESSIONAL') {
                <span class="form-kicker">Votre espace est prêt</span>
                <h2>Bon retour, {{ auth.currentUser()?.firstName }}</h2>
                <p class="form-sub">
                  Retrouvez votre fiche publique, vos tarifs, vos disponibilités et vos demandes de devis depuis votre tableau de bord.
                </p>
                <a routerLink="/pro" class="btn btn-accent full-width">Ouvrir mon espace prestataire</a>
              } @else {
                <span class="form-kicker">Session en cours</span>
                <h2>Connecté en tant que {{ currentRoleLabel() }}</h2>
                <p class="form-sub">
                  Vous êtes actuellement connecté avec <strong>{{ auth.currentUser()?.email }}</strong>.
                  Fermez cette session si vous souhaitez ouvrir un compte prestataire.
                </p>
                <div class="stack-actions">
                  <a [routerLink]="auth.getDashboardRoute()" class="btn btn-outline full-width">Retour à mon espace</a>
                  <button type="button" class="btn btn-accent full-width" (click)="switchToProSignup()">
                    Créer un compte prestataire
                  </button>
                </div>
              }
            } @else {
              <span class="form-kicker">Inscription gratuite</span>
              <h2>Ouvrir votre espace</h2>
              <p class="form-sub">Quelques informations suffisent pour commencer et publier votre fiche.</p>

              @if (errorMessage()) {
                <div class="alert-error" role="alert">{{ errorMessage() }}</div>
              }

              <form [formGroup]="form" (ngSubmit)="submit()">
                <div class="row-2">
                  <div class="form-group">
                    <label for="bp-fn">Prénom *</label>
                    <input id="bp-fn" type="text" formControlName="firstName" class="form-control" placeholder="Karim" autocomplete="given-name" />
                  </div>
                  <div class="form-group">
                    <label for="bp-ln">Nom *</label>
                    <input id="bp-ln" type="text" formControlName="lastName" class="form-control" placeholder="Tazi" autocomplete="family-name" />
                  </div>
                </div>

                <div class="form-group">
                  <label for="bp-email">Email *</label>
                  <input id="bp-email" type="email" formControlName="email" class="form-control" placeholder="contact@votre-activite.ma" autocomplete="email" inputmode="email" />
                  @if (form.controls.email.touched && form.controls.email.invalid) {
                    <span class="error-text">Veuillez saisir une adresse email valide.</span>
                  }
                </div>

                <div class="form-group">
                  <label for="bp-phone">Téléphone (optionnel)</label>
                  <input id="bp-phone" type="tel" formControlName="phone" class="form-control" placeholder="06 XX XX XX XX" autocomplete="tel" />
                </div>

                <div class="form-group">
                  <label for="bp-pass">Mot de passe (8 caractères min.) *</label>
                  <div class="pw-wrap">
                    <input id="bp-pass" [type]="showPassword() ? 'text' : 'password'" formControlName="password" class="form-control" placeholder="••••••••" autocomplete="new-password" />
                    <button
                      type="button"
                      class="pw-toggle"
                      (click)="showPassword.set(!showPassword())"
                      [attr.aria-label]="showPassword() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
                      [attr.aria-pressed]="showPassword()"
                    >
                      @if (showPassword()) {
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>
                      } @else {
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      }
                    </button>
                  </div>
                  @if (form.controls.password.touched && form.controls.password.invalid) {
                    <span class="error-text">Le mot de passe doit contenir au moins 8 caractères.</span>
                  }
                </div>

                <button type="submit" class="btn btn-accent full-width" [disabled]="loading()">
                  {{ loading() ? 'Création en cours...' : 'Commencer gratuitement' }}
                </button>
              </form>

              @if (previewName()) {
                <div class="live-preview">
                  <span class="lp-dot" aria-hidden="true"></span>
                  <span>Votre futur espace : <strong>{{ previewName() }}</strong> · Profil prestataire</span>
                </div>
              }

              <p class="form-foot">
                Déjà inscrit ? <a routerLink="/login">Se connecter</a>
              </p>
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
      display: grid; grid-template-columns: minmax(0, 1.15fr) 425px;
      gap: 2.5rem; align-items: stretch;
    }

    .story-col { display: flex; flex-direction: column; gap: 1.4rem; }

    .photo-frame {
      position: relative; flex: 1; min-height: 380px;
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

    .human-notes { display: flex; flex-direction: column; gap: 1.15rem; padding: 0 0.2rem; }
    .quiet-points {
      list-style: none; margin: 0; padding: 0;
      display: flex; flex-direction: column; gap: 0.62rem;
    }
    .quiet-points li {
      display: flex; align-items: flex-start; gap: 0.6rem;
      font-size: 0.91rem; color: var(--text); line-height: 1.5;
    }
    .quiet-points svg { color: var(--teal); margin-top: 0.18rem; flex-shrink: 0; }

    .peers-line {
      display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap;
      padding-top: 1rem; border-top: 1px solid var(--border);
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

    .form-col { display: flex; }
    .signup-card {
      width: 100%; padding: 2rem; border-radius: 22px; box-shadow: var(--shadow);
      display: flex; flex-direction: column; justify-content: center;
    }
    .form-kicker {
      display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--teal-dark); margin-bottom: 0.3rem;
    }
    .signup-card h2 { margin: 0 0 0.35rem; font-size: 1.45rem; letter-spacing: -0.02em; }
    .form-sub { margin: 0 0 1.4rem; font-size: 0.89rem; color: var(--muted); line-height: 1.55; }
    .stack-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .pw-wrap { position: relative; }
    .pw-wrap .form-control { padding-right: 2.8rem; }
    .pw-toggle {
      position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%);
      width: 34px; height: 34px; border: none; border-radius: 8px; background: transparent;
      color: var(--muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .pw-toggle:hover { color: var(--heading); background: var(--surface-soft); }
    .full-width { width: 100%; margin-top: 0.25rem; }
    .live-preview {
      margin-top: 0.9rem; padding: 0.6rem 0.85rem; border-radius: var(--radius-sm);
      background: var(--surface-soft); font-size: 0.81rem; color: var(--muted);
      display: flex; align-items: center; gap: 0.5rem;
    }
    .live-preview strong { color: var(--heading); }
    .lp-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--teal); flex-shrink: 0; }
    .form-foot { text-align: center; margin: 1.2rem 0 0; font-size: 0.88rem; color: var(--muted); }
    .form-foot a { color: var(--teal-dark); font-weight: 600; }

    .calm-steps {
      list-style: none; margin: 3rem 0 0; padding: 2rem 0 0;
      border-top: 1px solid var(--border);
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2rem;
    }
    .calm-steps li { display: flex; align-items: flex-start; gap: 0.85rem; }
    .calm-steps span {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.78rem; font-weight: 800; color: var(--teal-dark);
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
      .row-2 { grid-template-columns: 1fr; }
      .photo-caption { padding: 1.45rem; }
      .signup-card { padding: 1.5rem; }
    }
  `]
})
export class BecomeProComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly proService = inject(ProfessionalService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly allPros = signal<ProfessionalCard[]>([]);
  protected readonly loading = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly verifiedPeers = computed(() =>
    this.allPros()
      .filter((p) => p.verificationStatus === 'VERIFIED')
      .slice(0, 3)
  );

  protected readonly currentRoleLabel = computed(() =>
    this.auth.userRole() === 'ADMIN' ? 'administrateur' : 'organisateur'
  );

  protected readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  previewName(): string {
    const fn = this.form.controls.firstName.value.trim();
    const ln = this.form.controls.lastName.value.trim();
    return `${fn} ${ln}`.trim();
  }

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
    this.auth.logout(null);
    this.toast.info('Session fermée. Vous pouvez créer votre compte prestataire.');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.auth.register({
      ...this.form.getRawValue(),
      role: 'PROFESSIONAL'
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Compte prestataire créé. Complétez maintenant votre fiche publique.');
        this.router.navigate(['/pro']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Impossible de créer le compte pour le moment.');
      }
    });
  }
}
