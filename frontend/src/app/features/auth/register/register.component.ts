import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container auth-shell">
      <div class="auth-split card">
        <div class="auth-aside" [class.pro-mode]="isProMode()">
          @if (isProMode()) {
            <span class="aside-badge">Espace Prestataire</span>
            <h2>Développez votre visibilité</h2>
            <p>Présentez votre vitrine, vos formules en dirhams et vos disponibilités auprès d'organisateurs à Fès et au Maroc.</p>
            <ul>
              <li>Fiche publique soignée avec galerie photos</li>
              <li>Devis structurés sans commission cachée</li>
              <li>Calendrier connecté à vos réservations confirmées</li>
            </ul>
            <a routerLink="/devenir-prestataire" class="aside-link">Découvrir les avantages prestataire</a>
          } @else {
            <span class="aside-badge">Inscription gratuite</span>
            <h2>Organisez en toute sérénité</h2>
            <p>Mariage, fiançailles, réception ou séminaire : centralisez vos besoins, vos devis et votre budget au même endroit.</p>
            <ul>
              <li>Comparez des propositions claires en dirhams</li>
              <li>Vérifiez les disponibilités réelles à votre date</li>
              <li>Suivez vos dépenses dans l'Event Planner</li>
            </ul>
          }
        </div>

        <div class="auth-form-pane">
          <h1>Créer un compte</h1>
          <p class="subtitle">Choisissez votre profil pour démarrer</p>

          @if (errorMessage()) {
            <div class="alert-error" role="alert">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="role-toggle" role="group" aria-label="Type de compte">
              <button
                type="button"
                class="role-btn"
                [class.active]="!isProMode()"
                [attr.aria-pressed]="!isProMode()"
                (click)="setRole('ORGANIZER')"
              >
                <strong>Organisateur</strong>
                <span>J'organise un événement</span>
              </button>
              <button
                type="button"
                class="role-btn"
                [class.active]="isProMode()"
                [attr.aria-pressed]="isProMode()"
                (click)="setRole('PROFESSIONAL')"
              >
                <strong>Professionnel</strong>
                <span>Je propose mes services</span>
              </button>
            </div>

            <div class="row-2">
              <div class="form-group">
                <label for="firstName">Prénom</label>
                <input id="firstName" type="text" formControlName="firstName" class="form-control" placeholder="Salma" autocomplete="given-name" />
              </div>
              <div class="form-group">
                <label for="lastName">Nom</label>
                <input id="lastName" type="text" formControlName="lastName" class="form-control" placeholder="Bennani" autocomplete="family-name" />
              </div>
            </div>

            <div class="form-group">
              <label for="email">Email</label>
              <input id="email" type="email" formControlName="email" class="form-control" placeholder="salma@email.com" autocomplete="email" inputmode="email" />
            </div>

            <div class="form-group">
              <label for="phone">Téléphone (optionnel)</label>
              <input id="phone" type="tel" formControlName="phone" class="form-control" placeholder="06 XX XX XX XX" autocomplete="tel" />
            </div>

            <div class="form-group">
              <label for="password">Mot de passe (8 caractères min.)</label>
              <div class="pw-wrap">
                <input id="password" [type]="showPassword() ? 'text' : 'password'" formControlName="password" class="form-control" placeholder="••••••••" autocomplete="new-password" />
                <button
                  type="button"
                  class="pw-toggle"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
                  [attr.aria-pressed]="showPassword()"
                >
                  @if (showPassword()) {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>
                  } @else {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <span class="error-text">Le mot de passe doit contenir au moins 8 caractères.</span>
              }
            </div>

            <button type="submit" class="btn btn-accent full-width" [disabled]="loading()">
              {{ loading() ? 'Création du compte...' : (isProMode() ? 'Créer mon compte prestataire' : 'Créer mon compte') }}
            </button>
          </form>

          <p class="footer-link">
            Déjà inscrit ? <a routerLink="/login">Se connecter</a>
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-shell { padding: 2.5rem 1.25rem; display: flex; justify-content: center; }
    .auth-split {
      padding: 0; overflow: hidden; width: 100%; max-width: 920px;
      display: grid; grid-template-columns: 0.92fr 1.25fr; box-shadow: var(--shadow);
    }
    .auth-aside {
      background:
        linear-gradient(165deg, rgba(10, 22, 38, 0.72) 0%, rgba(12, 46, 56, 0.88) 100%),
        url('/images/decoration.jpg') center / cover no-repeat;
      color: #fff; padding: 2.5rem 2rem; display: flex; flex-direction: column; justify-content: center;
    }
    .auth-aside.pro-mode {
      background:
        linear-gradient(165deg, rgba(10, 22, 38, 0.76) 0%, rgba(12, 46, 56, 0.9) 100%),
        url('/images/salle.jpg') center / cover no-repeat;
    }
    .aside-badge {
      align-self: flex-start; font-size: 0.76rem; font-weight: 700; color: #99f6e4;
      background: rgba(255,255,255,0.12); padding: 0.25rem 0.72rem; border-radius: 999px; margin-bottom: 1rem;
    }
    .auth-aside > * { position: relative; z-index: 1; }
    .auth-aside h2 { margin: 0 0 0.65rem; font-size: 1.55rem; color: #fff; }
    .auth-aside p { margin: 0 0 1.25rem; color: #cbd5e1; font-size: 0.92rem; line-height: 1.58; }
    .auth-aside ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.55rem; font-size: 0.88rem; color: #e2e8f0; }
    .auth-aside li { padding-left: 1rem; position: relative; }
    .auth-aside li::before { content: ''; position: absolute; left: 0; top: 0.48rem; width: 6px; height: 6px; border-radius: 50%; background: #2dd4bf; }
    .aside-link {
      margin-top: 1.5rem; align-self: flex-start; font-size: 0.85rem; font-weight: 600;
      color: #99f6e4; text-decoration: underline; text-underline-offset: 3px;
    }
    .aside-link:hover { color: #fff; }
    .auth-form-pane { padding: 2.25rem; }
    h1 { margin: 0 0 0.25rem; font-size: 1.55rem; }
    .subtitle { margin: 0 0 1.2rem; color: var(--muted); font-size: 0.92rem; }
    .role-toggle { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 1.2rem; }
    .role-btn {
      display: flex; flex-direction: column; align-items: flex-start; gap: 0.2rem;
      padding: 0.85rem; border-radius: 10px; border: 1.5px solid var(--border);
      background: var(--surface); cursor: pointer; text-align: left; transition: all 0.15s ease;
    }
    .role-btn strong { color: var(--heading); font-size: 0.94rem; }
    .role-btn span { color: var(--muted); font-size: 0.79rem; }
    .role-btn.active { border-color: var(--teal); background: var(--teal-soft); }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .pw-wrap { position: relative; }
    .pw-wrap .form-control { padding-right: 2.9rem; }
    .pw-toggle {
      position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%);
      width: 34px; height: 34px; border: none; border-radius: 8px; background: transparent;
      color: var(--muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .pw-toggle:hover { color: var(--heading); background: var(--surface-soft); }
    .full-width { width: 100%; margin-top: 0.35rem; }
    .footer-link { text-align: center; margin: 1.2rem 0 0; font-size: 0.9rem; color: var(--muted); }
    .footer-link a { color: var(--teal-dark); font-weight: 600; }
    @media (max-width: 780px) {
      .auth-split { grid-template-columns: 1fr; }
      .auth-aside { display: none; }
    }
  `]
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isProMode = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    role: ['ORGANIZER' as 'ORGANIZER' | 'PROFESSIONAL', [Validators.required]],
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const isPro = params.get('role') === 'PROFESSIONAL';
        this.setRole(isPro ? 'PROFESSIONAL' : 'ORGANIZER');
      });
  }

  setRole(role: 'ORGANIZER' | 'PROFESSIONAL'): void {
    this.form.controls.role.setValue(role);
    this.isProMode.set(role === 'PROFESSIONAL');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.register(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.router.navigate([this.authService.getDashboardRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Impossible de créer le compte pour le moment.');
      }
    });
  }
}
