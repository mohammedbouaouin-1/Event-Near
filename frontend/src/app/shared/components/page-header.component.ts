import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <section class="banner">
      <div class="container banner-inner">
        <div>
          @if (eyebrow()) {
            <span class="banner-eyebrow">{{ eyebrow() }}</span>
          }
          <h1>{{ title() }}</h1>
          @if (subtitle()) {
            <p class="banner-sub">{{ subtitle() }}</p>
          }
        </div>
        <div class="banner-actions">
          <ng-content />
        </div>
      </div>
    </section>
  `,
  styles: [`
    .banner {
      position: relative;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 1.85rem 0 1.95rem;
    }
    .banner::after {
      content: '';
      position: absolute;
      left: 0;
      bottom: -1px;
      width: 100%;
      height: 2px;
      background: linear-gradient(90deg, var(--teal) 0%, var(--terracotta) 42%, transparent 85%);
      opacity: 0.45;
      pointer-events: none;
    }
    .banner-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.25rem;
      flex-wrap: wrap;
    }
    .banner-eyebrow {
      display: inline-block;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--terracotta);
      margin-bottom: 0.3rem;
    }
    h1 {
      margin: 0;
      font-size: clamp(1.45rem, 2.6vw, 1.95rem);
      color: var(--heading);
    }
    .banner-sub {
      margin: 0.3rem 0 0;
      color: var(--muted);
      font-size: 0.94rem;
      max-width: 620px;
    }
    .banner-actions {
      display: flex;
      gap: 0.55rem;
      flex-wrap: wrap;
      align-items: center;
    }
  `]
})
export class PageHeaderComponent {
  readonly eyebrow = input<string>('');
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
