import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ReferentialService } from '../../core/services/referential.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { Category } from '../../core/models/referential.models';
import { ProfessionalCard, ReviewItem } from '../../core/models/professional.models';
import { ProCardComponent } from '../../shared/components/pro-card.component';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';

interface FeaturedQuote {
  comment: string;
  author: string;
  rating: number;
  professionalId: number;
  professionalName: string;
  cityName: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProCardComponent, RevealOnScrollDirective],
  template: `
    <section class="hero">
      <div class="container">
        <div
          class="hero-stage"
          (mouseenter)="carouselPaused.set(true)"
          (mouseleave)="carouselPaused.set(false)"
        >
          @for (scene of scenes; track scene.id; let idx = $index) {
            <img
              class="hero-photo"
              [class.active]="activeSceneIndex() === idx"
              [src]="scene.image"
              [alt]="scene.alt"
              [attr.loading]="idx === 0 ? 'eager' : 'lazy'"
            />
          }
          <div class="hero-scrim" aria-hidden="true"></div>

          <div class="hero-overlay">
            <div class="hero-top">
              <span class="hero-kicker">
                @if (allPros().length > 0) {
                  Fès et région · {{ allPros().length }} prestataires · {{ verifiedCount() }} vérifiés
                } @else {
                  Fès et région · Prestataires vérifiés
                }
              </span>
              <div class="carousel-arrows">
                <button type="button" class="arrow-btn" (click)="prevSlide()" aria-label="Image précédente">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                <button type="button" class="arrow-btn" (click)="nextSlide()" aria-label="Image suivante">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </button>
              </div>
            </div>

            <div class="hero-bottom">
              <div class="hero-copy">
                <h1>Votre événement mérite<br />les meilleures adresses.</h1>
                <p class="hero-sub">
                  Salles, traiteurs, photographes et DJ : comparez des devis clairs en dirhams
                  et suivez votre budget en toute simplicité.
                </p>
                <div class="hero-actions">
                  <a routerLink="/explore" class="btn btn-accent">
                    Explorer les prestataires
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                  </a>
                  @if (auth.isAuthenticated()) {
                    <a [routerLink]="auth.getDashboardRoute()" class="btn btn-ghost">Accéder à mon espace</a>
                  } @else {
                    <a routerLink="/register" class="btn btn-ghost">Organiser mon événement</a>
                  }
                </div>
              </div>

              <div class="carousel-dots" role="tablist" aria-label="Diapositives">
                @for (scene of scenes; track scene.id; let idx = $index) {
                  <button
                    type="button"
                    role="tab"
                    class="slide-pill"
                    [class.active]="activeSceneIndex() === idx"
                    [class.paused]="carouselPaused()"
                    [attr.aria-selected]="activeSceneIndex() === idx"
                    (click)="goToSlide(idx)"
                  >
                    <span class="slide-label">{{ scene.label }}</span>
                    <span class="slide-track"><span class="slide-bar"></span></span>
                  </button>
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" appReveal>
      <div class="container">
        <div class="section-head">
          <h2 class="section-title">De quoi avez-vous besoin ?</h2>
          <a routerLink="/explore" class="see-all">
            Tout voir
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </a>
        </div>

        @if (loadError()) {
          <div class="load-fallback card" role="alert">
            <div>
              <strong>Catalogue momentanément indisponible</strong>
              <p>Impossible de charger les catégories et prestataires pour le moment.</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" (click)="loadCatalog()">Réessayer</button>
          </div>
        } @else {
          <div class="cat-mosaic">
            @if (loadingCats()) {
              @for (i of skeletons; track i) {
                <div class="skeleton cat-skeleton" [class.wide]="i <= 2" aria-hidden="true"></div>
              }
            } @else {
              @for (cat of orderedCategories(); track cat.id; let idx = $index) {
                <a
                  [routerLink]="['/explore']"
                  [queryParams]="{ categoryId: cat.id }"
                  class="cat-card"
                  [class.wide]="isWideCategory(idx, orderedCategories().length)"
                >
                  <img [src]="categoryImage(cat.slug)" [alt]="cat.name" width="600" height="360" loading="lazy" decoding="async" />
                  @if (categoryCount(cat.name) > 0) {
                    <span class="cat-count">{{ categoryCount(cat.name) }} {{ categoryCount(cat.name) > 1 ? 'prestataires' : 'prestataire' }}</span>
                  }
                  <div class="cat-overlay">
                    <h3>{{ cat.name }}</h3>
                    <p>{{ cat.description }}</p>
                  </div>
                </a>
              }
            }
          </div>
        }
      </div>
    </section>

    @if (loadingPros() || featuredPros().length > 0) {
      <section class="section featured-section" appReveal>
        <div class="container">
          <div class="section-head">
            <h2 class="section-title">Prestataires recommandés à Fès</h2>
            <a routerLink="/explore" class="see-all">
              Explorer tous les profils
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </a>
          </div>

          <div class="pro-grid">
            @if (loadingPros()) {
              @for (i of [1, 2, 3, 4]; track i) {
                <div class="card" style="padding: 0; overflow: hidden" aria-hidden="true">
                  <div class="skeleton" style="height: 205px; border-radius: 0"></div>
                  <div style="padding: 1.1rem; display: flex; flex-direction: column; gap: 0.6rem">
                    <div class="skeleton" style="height: 12px; width: 50%"></div>
                    <div class="skeleton" style="height: 18px; width: 75%"></div>
                    <div class="skeleton" style="height: 30px; width: 100%"></div>
                  </div>
                </div>
              }
            } @else {
              @for (pro of featuredPros(); track pro.id) {
                <app-pro-card [pro]="pro" [compact]="true" />
              }
            }
          </div>
        </div>
      </section>
    }

    @if (featuredQuote(); as q) {
      <section class="section quote-section" appReveal>
        <div class="container quote-inner">
          <span class="quote-mark" aria-hidden="true">«</span>
          <blockquote>{{ q.comment }}</blockquote>
          <div class="quote-meta">
            <strong>{{ q.author }}</strong>
            <span class="sep" aria-hidden="true">·</span>
            <span>Avis vérifié {{ q.rating }}/5 sur</span>
            <a [routerLink]="['/professionals', q.professionalId]">{{ q.professionalName }}</a>
          </div>
        </div>
      </section>
    }

    <section class="section cta-wrap" appReveal>
      <div class="container">
        <div class="cta-banner">
          <div class="cta-content">
            <h2>Préparez votre prochaine fête en toute sérénité.</h2>
            <p>
              Organisateurs et prestataires réunis sur une même plateforme, avec des tarifs clairs en dirhams
              et des disponibilités à jour.
            </p>
            <div class="cta-actions">
              @if (auth.isAuthenticated()) {
                <a [routerLink]="auth.getDashboardRoute()" class="btn btn-accent">Ouvrir mon espace</a>
              } @else {
                <a routerLink="/register" class="btn btn-accent">Organiser mon événement</a>
                <a routerLink="/devenir-prestataire" class="btn btn-outline">Devenir prestataire</a>
              }
            </div>
          </div>

          <div class="cta-arch arch-frame" aria-hidden="true">
            <img src="/images/decoration.jpg" alt="" width="340" height="400" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .hero { padding: 1.5rem 0 1.25rem; }

    .hero-stage {
      position: relative; height: 500px; border-radius: var(--radius-lg);
      overflow: hidden; background: #0b192c; box-shadow: var(--shadow-lg); display: flex;
    }

    .hero-photo {
      position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block;
      opacity: 0; transform: scale(1.05);
      transition: opacity 0.95s ease, transform 5.5s ease-out; pointer-events: none;
    }
    .hero-photo.active { opacity: 1; transform: scale(1); }

    .hero-scrim {
      position: absolute; inset: 0; z-index: 1;
      background: linear-gradient(
        180deg,
        rgba(9, 20, 35, 0.28) 0%,
        rgba(9, 20, 35, 0.12) 38%,
        rgba(9, 20, 35, 0.56) 70%,
        rgba(9, 20, 35, 0.86) 100%
      );
    }

    .hero-overlay {
      position: relative; z-index: 2; width: 100%; padding: 1.85rem 2.5rem 2.35rem;
      display: flex; flex-direction: column; justify-content: space-between; gap: 2rem;
    }
    .hero-top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }

    .hero-kicker {
      display: inline-block; padding: 0.36rem 0.9rem; border-radius: 999px;
      background: rgba(11, 25, 44, 0.45); backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.18);
      font-size: 0.74rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.08em; color: #ccfbf1; font-variant-numeric: tabular-nums;
    }

    .carousel-arrows { display: inline-flex; gap: 0.45rem; }
    .arrow-btn {
      width: 38px; height: 38px; border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.24);
      background: rgba(11, 25, 44, 0.44); backdrop-filter: blur(8px); color: #fff;
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
    }
    .arrow-btn:hover { background: rgba(11, 25, 44, 0.78); border-color: rgba(255, 255, 255, 0.52); transform: scale(1.04); }

    .hero-bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 2rem; flex-wrap: wrap; }
    .hero-copy { max-width: 580px; }
    .hero h1 {
      font-size: clamp(2.05rem, 4.2vw, 3.25rem); margin: 0 0 0.75rem; line-height: 1.08;
      letter-spacing: -0.025em; color: #fff; text-shadow: 0 2px 14px rgba(0, 0, 0, 0.28);
    }
    .hero-sub { color: rgba(241, 245, 249, 0.92); font-size: 1rem; line-height: 1.55; margin: 0 0 1.45rem; }
    .hero-actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }

    .carousel-dots { display: flex; gap: 0.6rem; align-items: flex-end; }
    .slide-pill {
      background: transparent; border: none; padding: 0.25rem 0; min-width: 78px;
      text-align: left; cursor: pointer; font-family: inherit;
      display: flex; flex-direction: column; gap: 0.35rem;
      color: rgba(226, 232, 240, 0.72); transition: color 0.18s ease;
    }
    .slide-pill:hover, .slide-pill.active { color: #ffffff; }
    .slide-label { font-size: 0.76rem; font-weight: 600; letter-spacing: 0.02em; }
    .slide-track { height: 3px; width: 100%; border-radius: 999px; background: rgba(255, 255, 255, 0.26); overflow: hidden; }
    .slide-bar { display: block; height: 100%; width: 0%; background: #2dd4bf; border-radius: 999px; }
    .slide-pill.active .slide-bar { animation: slideProgress 5s linear forwards; }
    .slide-pill.active.paused .slide-bar { animation-play-state: paused; }
    @keyframes slideProgress { from { width: 0%; } to { width: 100%; } }

    .section { padding: 3.75rem 0; }
    .featured-section { background: var(--bg-alt); }
    .section-head {
      display: flex; justify-content: space-between; align-items: baseline;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1.65rem;
    }
    .section-title { font-size: clamp(1.45rem, 2.5vw, 1.9rem); margin: 0; }
    .see-all { display: inline-flex; align-items: center; gap: 0.35rem; color: var(--teal-dark); font-weight: 600; font-size: 0.92rem; }
    .see-all:hover { text-decoration: underline; }

    .cat-mosaic { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
    .load-fallback {
      display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;
      padding: 1.25rem 1.4rem;
    }
    .load-fallback strong { display: block; color: var(--heading); margin-bottom: 0.2rem; }
    .load-fallback p { margin: 0; font-size: 0.9rem; color: var(--muted); }
    .load-fallback {
      display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;
      padding: 1.25rem 1.4rem;
    }
    .load-fallback strong { display: block; color: var(--heading); margin-bottom: 0.2rem; }
    .load-fallback p { margin: 0; font-size: 0.9rem; color: var(--muted); }
    .cat-skeleton { height: 205px; border-radius: var(--radius); }
    .cat-skeleton.wide { grid-column: span 2; height: 265px; }
    .cat-card {
      position: relative; display: block; height: 205px; border-radius: var(--radius);
      overflow: hidden; border: 1px solid var(--border); box-shadow: var(--shadow-sm);
      background: #0b1f3a;
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .cat-card.wide { grid-column: span 2; height: 265px; }
    .cat-card:hover { transform: translateY(-3px); box-shadow: var(--shadow); border-color: var(--teal); }
    .cat-card img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.55s ease; }
    .cat-card:hover img { transform: scale(1.06); }
    .cat-count {
      position: absolute; top: 0.85rem; left: 0.85rem; z-index: 2;
      padding: 0.22rem 0.62rem; border-radius: 999px;
      background: rgba(11, 25, 44, 0.62); backdrop-filter: blur(6px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #f8fafc; font-size: 0.72rem; font-weight: 600; font-variant-numeric: tabular-nums;
    }
    .cat-overlay {
      position: absolute; inset: 0; padding: 1.2rem;
      display: flex; flex-direction: column; justify-content: flex-end;
      background: linear-gradient(180deg, rgba(9, 20, 35, 0.04) 0%, rgba(9, 20, 35, 0.28) 50%, rgba(9, 20, 35, 0.86) 100%);
    }
    .cat-overlay h3 { margin: 0 0 0.2rem; font-size: 1.08rem; color: #fff; }
    .cat-card.wide .cat-overlay h3 { font-size: 1.28rem; }
    .cat-overlay p {
      margin: 0; color: #e2e8f0; font-size: 0.82rem; line-height: 1.4;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }

    .pro-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(255px, 1fr)); gap: 1.2rem; }

    .quote-section { padding: 4.25rem 0; }
    .quote-inner { max-width: 780px; text-align: center; }
    .quote-mark {
      display: block; font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 3rem; line-height: 0.8; color: var(--sand); margin-bottom: 0.85rem;
    }
    .quote-inner blockquote {
      margin: 0 0 1.25rem;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: clamp(1.22rem, 2.3vw, 1.62rem);
      font-weight: 600; line-height: 1.48; letter-spacing: -0.015em;
      color: var(--heading);
    }
    .quote-meta {
      display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap;
      gap: 0.45rem; font-size: 0.88rem; color: var(--muted);
    }
    .quote-meta strong { color: var(--heading); }
    .quote-meta .sep { opacity: 0.45; }
    .quote-meta a { color: var(--teal-dark); font-weight: 600; }
    .quote-meta a:hover { text-decoration: underline; }

    .cta-wrap { padding-top: 0.5rem; padding-bottom: 4.5rem; }
    .cta-banner {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--radius-lg); padding: 2.5rem 2.75rem;
      display: grid; grid-template-columns: minmax(0, 1fr) 230px;
      gap: 2.5rem; align-items: center; box-shadow: var(--shadow-sm);
    }
    .cta-content h2 { margin: 0 0 0.55rem; font-size: clamp(1.45rem, 2.6vw, 1.9rem); }
    .cta-content p { margin: 0 0 1.5rem; max-width: 52ch; color: var(--muted); font-size: 0.96rem; line-height: 1.62; }
    .cta-actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .cta-arch { width: 230px; height: 245px; box-shadow: var(--shadow); }
    .cta-arch img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .btn-ghost { background: rgba(255,255,255,0.14); backdrop-filter: blur(4px); color: #fff; border-color: rgba(255,255,255,0.28); }
    .btn-ghost:hover { background: rgba(255,255,255,0.24); }

    @media (max-width: 960px) {
      .cat-mosaic { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .cat-card.wide, .cat-skeleton.wide { grid-column: span 2; height: 225px; }
      .cta-banner { grid-template-columns: 1fr; padding: 2rem; }
      .cta-arch { display: none; }
    }
    @media (max-width: 900px) {
      .hero-stage { height: 450px; }
      .hero-overlay { padding: 1.4rem 1.5rem 1.75rem; }
      .hero-bottom { flex-direction: column; align-items: flex-start; gap: 1.25rem; }
      .carousel-dots { width: 100%; }
      .slide-pill { flex: 1; min-width: 0; }
    }
    @media (max-width: 560px) {
      .hero-stage { height: 420px; }
      .slide-label { display: none; }
      .cat-mosaic { grid-template-columns: 1fr; }
      .cat-card.wide, .cat-skeleton.wide { grid-column: span 1; height: 200px; }
    }
  `]
})
export class HomeComponent implements OnInit {
  private readonly referentialService = inject(ReferentialService);
  private readonly proService = inject(ProfessionalService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly categories = signal<Category[]>([]);
  protected readonly allPros = signal<ProfessionalCard[]>([]);
  protected readonly featuredPros = computed(() => this.allPros().slice(0, 4));
  protected readonly verifiedCount = computed(
    () => this.allPros().filter((p) => p.verificationStatus === 'VERIFIED').length
  );
  protected readonly featuredQuote = signal<FeaturedQuote | null>(null);
  protected readonly loadingCats = signal(true);
  protected readonly loadingPros = signal(true);
  protected readonly loadError = signal(false);

  protected readonly orderedCategories = computed(() => {
    const cats = [...this.categories()];
    if (this.allPros().length === 0) return cats;
    return cats.sort((a, b) => {
      const diff = this.categoryCount(b.name) - this.categoryCount(a.name);
      return diff !== 0 ? diff : a.name.localeCompare(b.name, 'fr');
    });
  });

  protected readonly skeletons = [1, 2, 3, 4, 5, 6];
  protected readonly scenes = [
    { id: 'riad', label: 'Réception', image: '/images/hero-fes.jpg', alt: 'Cour de riad illuminée pour une réception à Fès' },
    { id: 'traiteur', label: 'Gastronomie', image: '/images/traiteur.jpg', alt: 'Service traiteur et table marocaine de mariage' },
    { id: 'salle', label: 'Salles', image: '/images/salle.jpg', alt: 'Grande salle de réception préparée pour un événement' },
    { id: 'decor', label: 'Décoration', image: '/images/decoration.jpg', alt: 'Décoration florale de table de réception' }
  ] as const;
  protected readonly activeSceneIndex = signal(0);
  protected readonly carouselPaused = signal(false);

  private slideTimer: ReturnType<typeof setInterval> | null = null;

  private readonly categoryPhotos = new Set([
    'salle',
    'traiteur',
    'dj-animation',
    'photo-video',
    'decoration',
    'patisserie',
    'audiovisuel',
    'transport'
  ]);

  ngOnInit(): void {
    this.loadCatalog();
    this.startCarousel();
    this.destroyRef.onDestroy(() => this.stopCarousel());
  }

  loadCatalog(): void {
    this.loadError.set(false);
    this.loadingCats.set(true);
    this.loadingPros.set(true);

    this.referentialService.getCategories().subscribe({
      next: (data) => {
        this.categories.set(data);
        this.loadingCats.set(false);
      },
      error: () => {
        this.loadingCats.set(false);
        this.loadError.set(true);
      }
    });

    this.proService.search({ sortBy: 'score' }).subscribe({
      next: (list) => {
        this.allPros.set(list);
        this.loadingPros.set(false);
        const topRated = list.find((p) => p.reviewCount > 0);
        if (topRated) {
          this.loadRealQuote(topRated.id);
        }
      },
      error: () => {
        this.loadingPros.set(false);
        this.loadError.set(true);
      }
    });
  }

  isWideCategory(index: number, total: number): boolean {
    if (index < 2) return true;
    return total === 8 && index >= 6;
  }

  private loadRealQuote(proId: number): void {
    this.proService.getPublicDetail(proId).subscribe({
      next: (detail) => {
        const best: ReviewItem | undefined = detail.reviews
          .filter((r) => r.comment && r.comment.trim().length > 20)
          .sort((a, b) => b.rating - a.rating)[0];
        if (!best?.comment) return;
        this.featuredQuote.set({
          comment: best.comment,
          author: best.organizerName,
          rating: best.rating,
          professionalId: detail.id,
          professionalName: detail.businessName,
          cityName: detail.primaryCityName
        });
      },
      error: () => {}
    });
  }

  nextSlide(): void {
    this.activeSceneIndex.update((i) => (i + 1) % this.scenes.length);
    this.restartCarousel();
  }

  prevSlide(): void {
    this.activeSceneIndex.update((i) => (i - 1 + this.scenes.length) % this.scenes.length);
    this.restartCarousel();
  }

  goToSlide(index: number): void {
    this.activeSceneIndex.set(index);
    this.restartCarousel();
  }

  categoryImage(slug: string): string {
    return this.categoryPhotos.has(slug) ? `/images/${slug}.jpg` : '/images/hero-fes.jpg';
  }

  categoryCount(categoryName: string): number {
    return this.allPros().filter((p) => p.categories.includes(categoryName)).length;
  }

  private startCarousel(): void {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    this.slideTimer = setInterval(() => {
      if (!this.carouselPaused()) {
        this.activeSceneIndex.update((i) => (i + 1) % this.scenes.length);
      }
    }, 5000);
  }

  private stopCarousel(): void {
    if (this.slideTimer) {
      clearInterval(this.slideTimer);
      this.slideTimer = null;
    }
  }

  private restartCarousel(): void {
    this.stopCarousel();
    this.startCarousel();
  }
}
