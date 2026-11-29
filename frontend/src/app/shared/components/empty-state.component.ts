import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <div class="card empty-card">
      <div class="empty-icon" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2"/>
          <path d="M8 2v4M16 2v4M3 10h18"/>
        </svg>
      </div>
      <h3>{{ title() }}</h3>
      @if (description()) {
        <p>{{ description() }}</p>
      }
      <div class="empty-actions">
        <ng-content />
      </div>
    </div>
  `,
  styles: [`
    .empty-card {
      text-align: center;
      padding: 2.75rem 1.5rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.6rem;
    }
    .empty-icon {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: var(--teal-soft);
      color: var(--teal);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 0.25rem;
    }
    h3 { margin: 0; color: var(--heading); font-size: 1.12rem; }
    p { margin: 0; color: var(--muted); font-size: 0.9rem; max-width: 440px; }
    .empty-actions { margin-top: 0.65rem; display: flex; gap: 0.6rem; flex-wrap: wrap; justify-content: center; }
  `]
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>('');
}
