import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="container not-found">
      <div class="nf-arch arch-frame" aria-hidden="true">
        <img src="/images/hero-fes.jpg" alt="" />
      </div>
      <span class="nf-code">404</span>
      <h1>Cette page s'est perdue dans la médina.</h1>
      <p>Le lien suivi n'existe plus ou a été déplacé. Reprenez simplement votre visite depuis l'accueil ou le catalogue.</p>
      <div class="actions">
        <a routerLink="/" class="btn btn-accent">Retour à l'accueil</a>
        <a routerLink="/explore" class="btn btn-outline">Explorer les prestataires</a>
      </div>
    </div>
  `,
  styles: [`
    .not-found {
      padding: 4.5rem 1.25rem 5.5rem;
      display: flex; flex-direction: column; align-items: center; text-align: center;
    }
    .nf-arch {
      width: 190px; height: 220px; margin-bottom: 1.5rem; box-shadow: var(--shadow);
    }
    .nf-arch img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .nf-code {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.8rem; font-weight: 800; letter-spacing: 0.14em;
      color: var(--sand); margin-bottom: 0.45rem;
    }
    h1 { margin: 0 0 0.55rem; font-size: clamp(1.5rem, 3vw, 2rem); max-width: 24ch; }
    p { margin: 0 0 1.65rem; max-width: 44ch; color: var(--muted); font-size: 0.94rem; line-height: 1.6; }
    .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; justify-content: center; }
  `]
})
export class NotFoundComponent {}
