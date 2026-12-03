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
    :host { display: block; height: 100%; }
    .kpi-box {
      height: 100%;
      padding: 1.15rem 1.25rem;
      border-radius: var(--radius);
      border-left: 3px solid var(--teal);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .kpi-box[data-tone="amber"] { border-left-color: var(--sand); }
    .kpi-box[data-tone="navy"] { border-left-color: var(--navy); }
    .kpi-box[data-tone="danger"] { border-left-color: var(--danger); }
    :host-context([data-theme="dark"]) .kpi-box[data-tone="navy"] {
      border-left-color: #93c5fd;
    }
    .kpi-label {
      font-size: var(--fs-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }
    .kpi-value {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: var(--fs-xl);
      font-weight: 800;
      color: var(--heading);
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }
    .kpi-box[data-tone="danger"] .kpi-value { color: var(--danger); }
    .kpi-hint {
      font-size: var(--fs-xs);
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
