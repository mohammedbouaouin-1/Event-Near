import { Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-budget-donut',
  imports: [DecimalPipe],
  template: `
    <div class="donut-wrap" role="img" [attr.aria-label]="'Budget utilisé : ' + (usedPercentage() | number:'1.0-0') + ' %'">
      <svg viewBox="0 0 140 140" class="donut-svg">
        <circle cx="70" cy="70" r="54" class="track" />
        @if (pendingArc() > 0) {
          <circle
            cx="70"
            cy="70"
            r="54"
            class="seg-pending"
            [attr.stroke-dasharray]="pendingArc() + ' ' + circumference"
            [attr.stroke-dashoffset]="-confirmedArc()"
          />
        }
        @if (confirmedArc() > 0) {
          <circle
            cx="70"
            cy="70"
            r="54"
            [class]="overBudget() ? 'seg-danger' : 'seg-confirmed'"
            [attr.stroke-dasharray]="confirmedArc() + ' ' + circumference"
            stroke-dashoffset="0"
          />
        }
      </svg>

      <div class="donut-center">
        <strong [class.danger]="overBudget()">{{ usedPercentage() | number:'1.0-0' }}%</strong>
        <span>utilisé</span>
      </div>
    </div>

    <div class="donut-legend">
      <span><i class="dot confirmed"></i>Confirmé : {{ confirmedAmount() | number:'1.0-0' }} DH</span>
      <span><i class="dot pending"></i>En attente : {{ pendingAmount() | number:'1.0-0' }} DH</span>
      <span><i class="dot remaining"></i>Restant : {{ remainingBudget() | number:'1.0-0' }} DH</span>
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; align-items: center; gap: 0.85rem; }
    .donut-wrap { position: relative; width: 152px; height: 152px; }
    .donut-svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    circle { fill: none; stroke-width: 14; stroke-linecap: round; transition: stroke-dasharray 0.45s ease, stroke-dashoffset 0.45s ease; }
    .track { stroke: var(--border); }
    .seg-confirmed { stroke: var(--teal); }
    .seg-pending { stroke: var(--amber); }
    .seg-danger { stroke: var(--danger); }
    .donut-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .donut-center strong {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.55rem;
      font-weight: 800;
      color: var(--heading);
      line-height: 1.1;
    }
    .donut-center strong.danger { color: var(--danger); }
    .donut-center span { font-size: 0.76rem; color: var(--muted); font-weight: 600; }
    .donut-legend {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.65rem 1rem;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .donut-legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
    .dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
    .dot.confirmed { background: var(--teal); }
    .dot.pending { background: var(--amber); }
    .dot.remaining { background: var(--border); }
  `]
})
export class BudgetDonutComponent {
  readonly totalBudget = input.required<number>();
  readonly confirmedAmount = input.required<number>();
  readonly pendingAmount = input.required<number>();
  readonly remainingBudget = input.required<number>();
  readonly usedPercentage = input.required<number>();
  readonly overBudget = input<boolean>(false);

  protected readonly circumference = 2 * Math.PI * 54;

  protected readonly confirmedArc = computed(() => {
    const total = this.totalBudget();
    if (total <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, this.confirmedAmount() / total));
    return ratio * this.circumference;
  });

  protected readonly pendingArc = computed(() => {
    const total = this.totalBudget();
    if (total <= 0) return 0;
    const confirmedRatio = Math.min(1, Math.max(0, this.confirmedAmount() / total));
    const remainingCapacity = Math.max(0, 1 - confirmedRatio);
    const pendingRatio = Math.min(remainingCapacity, Math.max(0, this.pendingAmount() / total));
    return pendingRatio * this.circumference;
  });
}
