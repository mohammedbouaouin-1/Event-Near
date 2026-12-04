import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfessionalCard } from '../../core/models/professional.models';
import { ProfessionalService } from '../../core/services/professional.service';
import { getInitials } from '../../core/utils/formatters';

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #0b1f3a 0%, #0d9488 100%)',
  'linear-gradient(135deg, #1b365d 0%, #c26a3d 100%)',
  'linear-gradient(135deg, #134e4a 0%, #0f766e 100%)',
  'linear-gradient(135deg, #1e293b 0%, #d97706 100%)'
];

@Component({
  selector: 'app-pro-card',
  imports: [RouterLink, DecimalPipe],
  template: `
    <article class="card pro-card">
      <div class="cover" [class.has-photo]="!!image()" [style.background]="image() ? null : gradient()">
        @if (image(); as url) {
          <img class="img-primary" [src]="url" alt="" [style.view-transition-name]="'pro-cover-' + pro().id" loading="lazy" decoding="async" />
          @if (secondaryImage(); as secondUrl) {
            <img class="img-secondary" [src]="secondUrl" alt="" loading="lazy" decoding="async" aria-hidden="true" />
          }
        } @else {
          <span class="initials" aria-hidden="true">{{ initials() }}</span>
        }

        <div class="cover-top">
          <div class="cover-badges">
            @if (pro().verificationStatus === 'VERIFIED') {
              <span class="verified-pill">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                Vérifié
              </span>
            }
          </div>

          @if (favoritable()) {
            <button
              type="button"
              class="fav-btn"
              [class.active]="favorite()"
              (click)="favoriteToggle.emit(pro().id)"
              [attr.aria-pressed]="favorite()"
              [attr.aria-label]="(favorite() ? 'Retirer des favoris : ' : 'Ajouter aux favoris : ') + pro().businessName"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" [attr.fill]="favorite() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
            </button>
          }
        </div>
      </div>

      <div class="body">
        <div class="kicker-row">
          <p class="kicker">{{ pro().categories[0] || 'Prestation' }} · {{ pro().primaryCityName }}</p>
          @if (pro().isDemo) {
            <span class="demo-tag">Démo</span>
          }
        </div>

        <div class="head">
          <h3>
            <a class="stretched" [routerLink]="['/professionals', pro().id]">{{ pro().businessName }}</a>
          </h3>
          @if (pro().reviewCount > 0) {
            <span class="rating" [attr.aria-label]="'Note ' + (pro().averageRating | number:'1.1-1') + ' sur 5, ' + pro().reviewCount + ' avis'">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z"/></svg>
              {{ pro().averageRating | number:'1.1-1' }}
              <small>({{ pro().reviewCount }})</small>
            </span>
          } @else {
            <span class="badge badge-new">Nouveau</span>
          }
        </div>

        @if (!compact()) {
          @if (pro().interventionCities.length > 1) {
            <p class="meta">Se déplace à {{ pro().interventionCities.join(' · ') }}</p>
          }

          @if (pro().categories.length > 1) {
            <div class="tags">
              @for (cat of pro().categories; track cat) {
                <span class="badge">{{ cat }}</span>
              }
            </div>
          }

          @if (pro().description) {
            <p class="desc">{{ pro().description }}</p>
          }
        }

        <div class="footer">
          <div class="price">
            @if (pro().startingPrice != null) {
              <span>À partir de</span>
              <strong>{{ pro().startingPrice | number:'1.0-0' }} DH</strong>
            } @else {
              <span>Tarification</span>
              <strong>Sur devis</strong>
            }
          </div>
          <span class="go" aria-hidden="true">
            Voir la fiche
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </span>
        </div>
      </div>
    </article>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .pro-card {
      position: relative; height: 100%; padding: 0; overflow: hidden;
      display: flex; flex-direction: column;
      transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
    }
    .pro-card:hover { transform: translateY(-4px); box-shadow: var(--shadow); border-color: var(--teal); }
    .pro-card:focus-within { border-color: var(--teal); }

    .cover { position: relative; height: 215px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: var(--surface-soft); }
    .cover.has-photo::after {
      content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none;
      background: linear-gradient(180deg, rgba(10, 22, 38, 0.24) 0%, transparent 40%, rgba(10, 22, 38, 0.14) 100%);
    }
    .cover img { position: relative; z-index: 1; width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.55s ease, opacity 0.42s ease; }
    .cover .img-secondary { position: absolute; inset: 0; z-index: 1; opacity: 0; pointer-events: none; }
    .pro-card:hover .cover .img-primary { transform: scale(1.04); }
    .pro-card:hover .cover .img-secondary { opacity: 1; transform: scale(1.04); }
    .initials { position: relative; z-index: 1; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 2.2rem; font-weight: 800; color: rgba(255,255,255,0.92); }

    .cover-top {
      position: absolute; z-index: 3; top: 12px; left: 12px; right: 12px;
      display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none;
    }
    .cover-badges { display: flex; gap: 0.35rem; flex-wrap: wrap; }
    .verified-pill {
      display: inline-flex; align-items: center; gap: 0.3rem;
      padding: 0.26rem 0.65rem; border-radius: 999px;
      background: rgba(255, 255, 255, 0.92); backdrop-filter: blur(6px);
      color: #0f766e; font-size: 0.74rem; font-weight: 700;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.16);
    }
    .fav-btn {
      pointer-events: auto; width: 36px; height: 36px; border-radius: 50%; border: none;
      background: rgba(255, 255, 255, 0.94); color: #0b1f3a;
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,0.18);
      transition: transform 0.15s ease, color 0.15s ease;
    }
    .fav-btn:hover { transform: scale(1.08); }
    .fav-btn.active { color: #e11d48; animation: favPop 0.3s ease; }
    @keyframes favPop { 50% { transform: scale(1.25); } }

    .body { padding: 1.15rem 1.25rem 1.25rem; display: flex; flex-direction: column; flex: 1; gap: 0.5rem; }
    .kicker-row { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; min-width: 0; }
    .kicker {
      margin: 0; font-size: 0.78rem; font-weight: 600; color: var(--teal-dark);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0;
    }
    .demo-tag {
      flex-shrink: 0;
      font-size: 0.69rem; font-weight: 600; color: var(--muted);
      border: 1px solid var(--border); padding: 0.1rem 0.45rem; border-radius: 999px;
    }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.6rem; }
    .head h3 { margin: 0; font-size: 1.1rem; line-height: 1.25; }
    .stretched::after { content: ''; position: absolute; inset: 0; z-index: 1; }
    .stretched:focus-visible { outline: none; }
    .pro-card:has(.stretched:focus-visible) { outline: 2.5px solid var(--teal); outline-offset: 2px; }

    .rating { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.85rem; font-weight: 700; color: var(--heading); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .rating svg { color: var(--sand); }
    .rating small { font-weight: 400; color: var(--muted); }
    .badge-new { background: var(--amber-soft); color: var(--amber); }

    .meta { margin: 0; font-size: 0.82rem; color: var(--muted); }
    .tags { display: flex; flex-wrap: wrap; gap: 0.38rem; }
    .desc {
      margin: 0; font-size: 0.88rem; color: var(--muted);
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }

    .footer {
      margin-top: auto; padding-top: 0.85rem; border-top: 1px solid var(--border);
      display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;
    }
    .price { display: flex; flex-direction: column; font-size: 0.76rem; color: var(--muted); line-height: 1.3; }
    .price strong { font-size: 1.02rem; color: var(--heading); }
    .go { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.86rem; font-weight: 600; color: var(--teal-dark); }
    .go svg { transition: transform 0.18s ease; }
    .pro-card:hover .go svg { transform: translateX(4px); }
  `]
})
export class ProCardComponent {
  private readonly proService = inject(ProfessionalService);

  readonly pro = input.required<ProfessionalCard>();
  readonly compact = input(false);
  readonly favoritable = input(false);
  readonly favorite = input(false);
  readonly favoriteToggle = output<number>();

  protected readonly image = computed(() => this.proService.resolveImageUrl(this.pro().coverImageUrl));
  protected readonly secondaryImage = computed(() => this.proService.resolveImageUrl(this.pro().secondaryImageUrl));
  protected readonly initials = computed(() => getInitials(this.pro().businessName));
  protected readonly gradient = computed(() => COVER_GRADIENTS[this.pro().id % COVER_GRADIENTS.length]);
}
