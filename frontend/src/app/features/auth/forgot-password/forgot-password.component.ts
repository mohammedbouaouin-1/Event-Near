import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container auth-shell">
      <div class="auth-split card">
        <div class="auth-aside">
          <span class="aside-badge">Récupération d'accès</span>
          <h2>Retrouvez votre espace</h2>
          <p>
            Saisissez l'adresse associée à votre compte pour recevoir un code et définir un nouveau mot de passe en toute sécurité.
          </p>
        </div>

        <div class="auth-form-pane">
          <h1>Mot de passe oublié</h1>
          <p class="subtitle">Demandez un code puis choisissez un nouveau mot de passe.</p>

          @if (feedback()) {
            <div class="alert-success">{{ feedback() }}</div>
          }
          @if (errorMsg()) {
            <div class="alert-error">{{ errorMsg() }}</div>
          }

          @if (!showResetStep()) {
            <form [formGroup]="requestForm" (ngSubmit)="requestCode()">
              <div class="form-group">
                <label for="fp-email">Adresse email</label>
                <input id="fp-email" type="email" formControlName="email" class="form-control" placeholder="exemple@email.com" autocomplete="email" />
              </div>
              <button type="submit" class="btn btn-primary full-width" [disabled]="loading()">
                {{ loading() ? 'Envoi en cours...' : 'Recevoir un code' }}
              </button>
            </form>
          } @else {
            <form [formGroup]="resetForm" (ngSubmit)="submitReset()">
              <div class="form-group">
                <label for="fp-token">Code de réinitialisation</label>
                <input id="fp-token" type="text" formControlName="token" class="form-control" placeholder="Collez le code reçu" />
              </div>
              <div class="form-group">
                <label for="fp-pass">Nouveau mot de passe (8 car. min.)</label>
                <div class="pw-wrap">
                  <input id="fp-pass" [type]="showPassword() ? 'text' : 'password'" formControlName="newPassword" class="form-control" autocomplete="new-password" />
                  <button type="button" class="pw-toggle" (click)="showPassword.set(!showPassword())" [attr.aria-label]="showPassword() ? 'Masquer' : 'Afficher'">
                    @if (showPassword()) {
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>
                    } @else {
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                  </button>
                </div>
              </div>
              <button type="submit" class="btn btn-accent full-width" [disabled]="loading()">
                {{ loading() ? 'Validation...' : 'Réinitialiser le mot de passe' }}
              </button>
            </form>
          }

          <p class="footer-link"><a routerLink="/login">Retour à la connexion</a></p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-shell { padding: 3rem 1.25rem; display: flex; justify-content: center; }
    .auth-split {
      padding: 0; overflow: hidden; width: 100%; max-width: 840px;
      border-radius: var(--radius);
      display: grid; grid-template-columns: 0.95fr 1.15fr; box-shadow: var(--shadow);
    }
    .auth-aside {
      background:
        linear-gradient(165deg, rgba(10, 22, 38, 0.72) 0%, rgba(10, 24, 42, 0.9) 100%),
        url('/images/salle.jpg') center / cover no-repeat;
      color: #fff; padding: 2.5rem 2.1rem; display: flex; flex-direction: column; justify-content: flex-end;
    }
    .aside-badge {
      align-self: flex-start; font-size: 0.74rem; font-weight: 700; color: #ccfbf1;
      background: rgba(255, 255, 255, 0.12); padding: 0.25rem 0.7rem; border-radius: 999px; margin-bottom: 1rem;
    }
    .auth-aside h2 { margin: 0 0 0.55rem; font-size: 1.5rem; color: #fff; }
    .auth-aside p { margin: 0; color: #cbd5e1; font-size: 0.91rem; line-height: 1.6; }
    .auth-form-pane { padding: 2.5rem 2.25rem; }
    h1 { margin: 0 0 0.3rem; font-size: 1.55rem; }
    .subtitle { margin: 0 0 1.35rem; color: var(--muted); font-size: 0.9rem; }
    .pw-wrap { position: relative; }
    .pw-wrap .form-control { padding-right: 2.8rem; }
    .pw-toggle {
      position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%);
      width: 34px; height: 34px; border: none; border-radius: var(--radius-sm); background: transparent;
      color: var(--muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .pw-toggle:hover { color: var(--heading); background: var(--surface-soft); }
    .full-width { width: 100%; }
    .footer-link { text-align: center; margin: 1.35rem 0 0; font-size: 0.9rem; }
    .footer-link a { color: var(--teal-dark); font-weight: 600; }
    @media (max-width: 740px) {
      .auth-split { grid-template-columns: 1fr; }
      .auth-aside { display: none; }
    }
  `]
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  protected readonly showResetStep = signal(false);
  protected readonly loading = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly feedback = signal<string | null>(null);
  protected readonly errorMsg = signal<string | null>(null);

  protected readonly requestForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  protected readonly resetForm = this.fb.nonNullable.group({
    token: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  requestCode(): void {
    if (this.requestForm.invalid) return;
    this.loading.set(true);
    this.errorMsg.set(null);
    this.auth.forgotPassword(this.requestForm.controls.email.value).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.feedback.set(res.message);
        this.showResetStep.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Erreur lors de la demande.');
      }
    });
  }

  submitReset(): void {
    if (this.resetForm.invalid) return;
    this.loading.set(true);
    this.errorMsg.set(null);
    const { token, newPassword } = this.resetForm.getRawValue();
    this.auth.resetPassword(token, newPassword).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.feedback.set(res.message);
        this.resetForm.reset();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Code invalide ou expiré.');
      }
    });
  }
}
