import { Component, input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

@Component({
  selector: 'app-empty-state',
  imports: [IconComponent],
  template: `
    <div class="card empty-card">
      <div class="empty-icon" aria-hidden="true">
        <app-icon [name]="resolvedIcon()" [size]="24" />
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
      border-radius: var(--radius);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.6rem;
    }
    .empty-icon {
      width: 54px;
      height: 54px;
      border-radius: 14px;
      background: var(--teal-soft);
      color: var(--teal);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 0.25rem;
    }
    h3 { margin: 0; color: var(--heading); font-size: var(--fs-lg); }
    p { margin: 0; color: var(--muted); font-size: var(--fs-sm); max-width: 440px; line-height: 1.55; }
    .empty-actions { margin-top: 0.7rem; display: flex; gap: 0.65rem; flex-wrap: wrap; justify-content: center; }
  `]
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>('');
  readonly icon = input<IconName>('calendar');

  protected resolvedIcon(): IconName {
    return this.icon();
  }
}
