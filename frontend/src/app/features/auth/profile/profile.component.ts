import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container profile-wrap">
      <div class="account-head">
        <div class="identity-row">
          <span class="account-avatar" aria-hidden="true">{{ initials() }}</span>
          <div>
            <div class="name-line">
              <h1>{{ auth.currentUser()?.firstName }} {{ auth.currentUser()?.lastName }}</h1>
              <span class="badge badge-teal">{{ roleLabel() }}</span>
            </div>
            <p class="account-email">{{ auth.currentUser()?.email }}</p>
          </div>
        </div>

        <a [routerLink]="auth.getDashboardRoute()" class="btn btn-outline btn-sm">
          Retour à mon espace
        </a>
      </div>

      <div class="grid-2">
        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="card panel">
          <div class="panel-head">
            <h2>Informations personnelles</h2>
            <p class="muted">Ces coordonnées apparaissent dans vos échanges de devis et réservations.</p>
          </div>

          <div class="row-2">
            <div class="form-group">
              <label for="u-fn">Prénom *</label>
              <input id="u-fn" type="text" formControlName="firstName" class="form-control" autocomplete="given-name" />
            </div>
            <div class="form-group">
              <label for="u-ln">Nom *</label>
              <input id="u-ln" type="text" formControlName="lastName" class="form-control" autocomplete="family-name" />
            </div>
          </div>

          <div class="form-group">
            <label for="u-email">Adresse email</label>
            <input id="u-email" type="email" class="form-control" [value]="auth.currentUser()?.email ?? ''" disabled />
          </div>

          <div class="form-group">
            <label for="u-ph">Téléphone</label>
            <input id="u-ph" type="tel" formControlName="phone" class="form-control" placeholder="06 XX XX XX XX" autocomplete="tel" />
          </div>

          <button type="submit" class="btn btn-accent" [disabled]="savingProfile()">
            {{ savingProfile() ? 'Enregistrement...' : 'Enregistrer les modifications' }}
          </button>
        </form>

        <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="card panel">
          <input
            type="email"
            autocomplete="username"
            [value]="auth.currentUser()?.email ?? ''"
            class="sr-only"
            tabindex="-1"
            aria-hidden="true"
            readonly
          />
          <div class="panel-head">
            <h2>Sécurité du compte</h2>
            <p class="muted">Utilisez un mot de passe d'au moins 8 caractères pour sécuriser votre accès.</p>
          </div>

          <div class="form-group">
            <label for="u-cp">Mot de passe actuel *</label>
            <div class="pw-wrap">
              <input id="u-cp" [type]="showCurrent() ? 'text' : 'password'" formControlName="currentPassword" class="form-control" autocomplete="current-password" />
              <button type="button" class="pw-toggle" (click)="showCurrent.set(!showCurrent())" [attr.aria-label]="showCurrent() ? 'Masquer' : 'Afficher'">
                @if (showCurrent()) {
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>
                } @else {
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                }
              </button>
            </div>
          </div>

          <div class="form-group">
            <label for="u-np">Nouveau mot de passe (8 car. min.) *</label>
            <div class="pw-wrap">
              <input id="u-np" [type]="showNext() ? 'text' : 'password'" formControlName="newPassword" class="form-control" autocomplete="new-password" />
              <button type="button" class="pw-toggle" (click)="showNext.set(!showNext())" [attr.aria-label]="showNext() ? 'Masquer' : 'Afficher'">
                @if (showNext()) {
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>
                } @else {
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                }
              </button>
            </div>
            @if (passwordForm.controls.newPassword.touched && passwordForm.controls.newPassword.invalid) {
              <span class="error-text">Le nouveau mot de passe doit contenir au moins 8 caractères.</span>
            }
          </div>

          <button type="submit" class="btn btn-primary" [disabled]="savingPassword()">
            {{ savingPassword() ? 'Mise à jour...' : 'Mettre à jour le mot de passe' }}
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .profile-wrap { padding: 2rem 1.25rem 4rem; max-width: 980px; }
    .account-head {
      display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;
      padding-bottom: 1.5rem; margin-bottom: 1.75rem; border-bottom: 1px solid var(--border);
    }
    .identity-row { display: flex; align-items: center; gap: 1rem; }
    .account-avatar {
      width: 56px; height: 56px; border-radius: 50%; flex-shrink: 0;
      background: linear-gradient(135deg, var(--navy) 0%, var(--teal) 100%);
      color: #fff; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 1.15rem; font-weight: 800;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .name-line { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .name-line h1 { margin: 0; font-size: 1.5rem; }
    .account-email { margin: 0.2rem 0 0; font-size: 0.89rem; color: var(--muted); }

    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.35rem; align-items: start; }
    .panel { padding: 1.6rem; border-radius: 16px; }
    .panel-head { margin-bottom: 1.25rem; }
    .panel-head h2 { margin: 0 0 0.25rem; font-size: 1.12rem; }
    .muted { margin: 0; font-size: 0.86rem; color: var(--muted); }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .pw-wrap { position: relative; }
    .pw-wrap .form-control { padding-right: 2.8rem; }
    .pw-toggle {
      position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%);
      width: 34px; height: 34px; border: none; border-radius: 8px; background: transparent;
      color: var(--muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .pw-toggle:hover { color: var(--heading); background: var(--surface-soft); }
    @media (max-width: 780px) {
      .grid-2, .row-2 { grid-template-columns: 1fr; }
    }
  `]
})
export class ProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly savingProfile = signal(false);
  protected readonly savingPassword = signal(false);
  protected readonly showCurrent = signal(false);
  protected readonly showNext = signal(false);

  protected readonly initials = computed(() => {
    const u = this.auth.currentUser();
    if (!u) return 'U';
    return `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase();
  });

  protected readonly roleLabel = computed(() => {
    const role = this.auth.userRole();
    if (role === 'PROFESSIONAL') return 'Professionnel';
    if (role === 'ADMIN') return 'Administrateur';
    return 'Organisateur';
  });

  protected readonly profileForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required]],
    lastName: ['', [Validators.required]],
    phone: ['']
  });

  protected readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user) {
      this.profileForm.patchValue({
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone ?? ''
      });
    }
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    this.savingProfile.set(true);
    this.auth.updateProfile(this.profileForm.getRawValue()).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.toast.success('Profil mis à jour avec succès.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.toast.error(err?.error?.message ?? "Nous n'avons pas pu enregistrer vos modifications. Réessayez dans un instant.");
      }
    });
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.savingPassword.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: (res) => {
        this.savingPassword.set(false);
        this.passwordForm.reset();
        this.toast.success(res.message);
      },
      error: (err) => {
        this.savingPassword.set(false);
        this.toast.error(err?.error?.message ?? 'Impossible de modifier le mot de passe.');
      }
    });
  }
}
