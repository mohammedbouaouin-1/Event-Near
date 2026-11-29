import { Component, input } from '@angular/core';

@Component({
  selector: 'app-kpi-card',
  template: `
    <div class="card kpi-box" [attr.data-tone]="tone()">
      <span class="kpi-label">{{ label() }}</span>
      <strong class="kpi-value">{{ value() }}</strong>
      @if (hint()) {
        <span class="kpi-hint">{{ hint() }}</span>
      }
    </div>
  `,
  styles: [`
    .kpi-box {
      padding: 1.05rem 1.2rem;
      border-left: 3px solid var(--teal);
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .kpi-box[data-tone="amber"] { border-left-color: var(--amber); }
    .kpi-box[data-tone="navy"] { border-left-color: var(--navy); }
    .kpi-box[data-tone="danger"] { border-left-color: var(--danger); }
    .kpi-label {
      font-size: 0.77rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
    }
    .kpi-value {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.45rem;
      font-weight: 800;
      color: var(--heading);
      line-height: 1.2;
    }
    .kpi-box[data-tone="danger"] .kpi-value { color: var(--danger); }
    .kpi-hint {
      font-size: 0.78rem;
      color: var(--muted);
    }
  `]
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input<string>('');
  readonly tone = input<'teal' | 'amber' | 'navy' | 'danger'>('teal');
}
