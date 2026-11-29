import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ProfessionalService } from '../../../core/services/professional.service';

interface LoginQuote {
  comment: string;
  author: string;
  professionalName: string;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container auth-shell">
      <div class="auth-split card">
        <div class="auth-aside">
          <span class="aside-badge">EventNear · Fès</span>
          <h2>Heureux de vous revoir</h2>
          <p class="aside-intro">
            Retrouvez vos événements, vos devis en cours et vos réservations confirmées en un seul endroit.
          </p>

          @if (realQuote(); as q) {
            <figure class="aside-quote">
              <blockquote>« {{ q.comment }} »</blockquote>
              <figcaption>{{ q.author }} · avis vérifié sur {{ q.professionalName }}</figcaption>
            </figure>
          }
        </div>

        <div class="auth-form-pane">
          <h1>Connexion</h1>
          <p class="subtitle">Entrez vos identifiants pour accéder à votre espace.</p>

          @if (errorMessage()) {
            <div class="alert-error" role="alert">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="form-group">
              <label for="email">Email</label>
              <input id="email" type="email" formControlName="email" class="form-control" placeholder="exemple@email.com" autocomplete="email" inputmode="email" [attr.aria-invalid]="form.controls.email.touched && form.controls.email.invalid" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="error-text">Veuillez saisir une adresse email valide.</span>
              }
            </div>

            <div class="form-group">
              <label for="password">Mot de passe</label>
              <div class="pw-wrap">
                <input id="password" [type]="showPassword() ? 'text' : 'password'" formControlName="password" class="form-control" placeholder="••••••••" autocomplete="current-password" />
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
                <span class="error-text">Le mot de passe est obligatoire.</span>
              }
            </div>

            <button type="submit" class="btn btn-primary full-width" [disabled]="loading()">
              {{ loading() ? 'Connexion en cours...' : 'Se connecter' }}
            </button>
          </form>

          <div class="links-col">
            <a routerLink="/forgot-password">Mot de passe oublié ?</a>
            <span>Pas encore de compte ? <a routerLink="/register">Créer un compte</a></span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-shell { padding: 3rem 1.25rem; display: flex; justify-content: center; }
    .auth-split {
      padding: 0; overflow: hidden; width: 100%; max-width: 880px;
      border-radius: var(--radius);
      display: grid; grid-template-columns: 1fr 1.12fr; box-shadow: var(--shadow);
    }
    .auth-aside {
      background:
        linear-gradient(165deg, rgba(10, 22, 38, 0.72) 0%, rgba(10, 24, 42, 0.9) 100%),
        url('/images/hero-fes.jpg') center / cover no-repeat;
      color: #fff; padding: 2.5rem 2.1rem; display: flex; flex-direction: column; justify-content: flex-end;
    }
    .aside-badge {
      align-self: flex-start; font-size: 0.74rem; font-weight: 700; color: #ccfbf1;
      background: rgba(255, 255, 255, 0.12); padding: 0.25rem 0.7rem; border-radius: 999px; margin-bottom: 1rem;
    }
    .auth-aside h2 { margin: 0 0 0.55rem; font-size: 1.55rem; color: #fff; }
    .aside-intro { margin: 0 0 1.5rem; color: #cbd5e1; font-size: 0.91rem; line-height: 1.58; }
    .aside-quote {
      margin: 0; padding-top: 1.15rem; border-top: 1px solid rgba(255, 255, 255, 0.18);
    }
    .aside-quote blockquote {
      margin: 0 0 0.5rem; font-size: 0.89rem; line-height: 1.58; color: #f8fafc; font-style: italic;
    }
    .aside-quote figcaption { font-size: 0.78rem; color: #cbd5e1; }
    .auth-form-pane { padding: 2.5rem 2.25rem; }
    h1 { margin: 0 0 0.25rem; font-size: 1.6rem; }
    .subtitle { margin: 0 0 1.5rem; color: var(--muted); font-size: 0.92rem; }
    .full-width { width: 100%; margin-top: 0.35rem; }
    .pw-wrap { position: relative; }
    .pw-wrap .form-control { padding-right: 2.9rem; }
    .pw-toggle {
      position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%);
      width: 34px; height: 34px; border: none; border-radius: var(--radius-sm); background: transparent;
      color: var(--muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .pw-toggle:hover { color: var(--heading); background: var(--surface-soft); }
    .links-col {
      margin-top: 1.35rem; display: flex; flex-direction: column; align-items: center;
      gap: 0.45rem; font-size: 0.89rem; color: var(--muted);
    }
    .links-col a { color: var(--teal-dark); font-weight: 600; }
    @media (max-width: 740px) {
      .auth-split { grid-template-columns: 1fr; }
      .auth-aside { display: none; }
    }
  `]
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly proService = inject(ProfessionalService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly realQuote = signal<LoginQuote | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  ngOnInit(): void {
    this.proService.search({ sortBy: 'rating' }).subscribe({
      next: (list) => {
        const rated = list.find((p) => p.reviewCount > 0);
        if (!rated) return;
        this.proService.getPublicDetail(rated.id).subscribe({
          next: (detail) => {
            const rev = detail.reviews.find((r) => r.comment && r.comment.trim().length > 20);
            if (rev?.comment) {
              this.realQuote.set({
                comment: rev.comment,
                author: rev.organizerName,
                professionalName: detail.businessName
              });
            }
          },
          error: () => {}
        });
      },
      error: () => {}
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
          this.router.navigateByUrl(returnUrl);
          return;
        }
        this.router.navigate([this.authService.getDashboardRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Identifiants invalides ou serveur indisponible.');
      }
    });
  }
}
