import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-toast-container',
  imports: [IconComponent],
  template: `
    <div class="toast-stack" role="region" aria-label="Notifications" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="'toast ' + toast.type" [attr.role]="toast.type === 'error' ? 'alert' : 'status'">
          <span class="toast-icon" aria-hidden="true">
            @if (toast.type === 'success') {
              <app-icon name="check-circle" [size]="18" />
            } @else if (toast.type === 'error') {
              <app-icon name="alert-circle" [size]="18" />
            } @else {
              <app-icon name="info" [size]="18" />
            }
          </span>
          <span class="toast-text">{{ toast.text }}</span>
          <button
            type="button"
            class="toast-close"
            aria-label="Fermer"
            (click)="toastService.dismiss(toast.id)"
          >
            <app-icon name="x" [size]="15" />
          </button>
          <span class="toast-bar" [style.animation-duration.ms]="toast.durationMs" aria-hidden="true"></span>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      right: 1.25rem;
      bottom: 1.25rem;
      z-index: 120;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      max-width: min(390px, calc(100vw - 2rem));
    }
    .toast {
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      gap: 0.7rem;
      padding: 0.9rem 1rem 1rem;
      border-radius: var(--radius);
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      box-shadow: var(--shadow-lg);
      font-size: var(--fs-sm);
      font-weight: 500;
      animation: toastSlideIn 0.22s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .toast-icon { display: inline-flex; flex-shrink: 0; }
    .toast.success .toast-icon { color: var(--teal); }
    .toast.error .toast-icon { color: var(--danger); }
    .toast.info .toast-icon { color: var(--sand); }
    .toast-text { flex: 1; line-height: 1.45; }
    .toast-close {
      background: none;
      border: none;
      color: var(--muted);
      cursor: pointer;
      padding: 0.3rem;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .toast-close:hover { background: var(--surface-soft); color: var(--heading); }
    .toast-bar {
      position: absolute;
      left: 0;
      bottom: 0;
      height: 3px;
      width: 100%;
      transform-origin: left;
      animation: toastProgress 4s linear forwards;
    }
    .toast.success .toast-bar { background: var(--teal); }
    .toast.error .toast-bar { background: var(--danger); }
    .toast.info .toast-bar { background: var(--sand); }
    @keyframes toastSlideIn {
      from { opacity: 0; transform: translateY(12px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes toastProgress {
      from { transform: scaleX(1); }
      to { transform: scaleX(0); }
    }
    @media (max-width: 640px) {
      .toast-stack {
        left: 1rem;
        right: 1rem;
        bottom: 1rem;
        max-width: none;
      }
    }
  `]
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);
}
