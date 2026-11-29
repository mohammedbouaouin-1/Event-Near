import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="toast-stack" role="region" aria-label="Notifications" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="'toast ' + toast.type" role="status">
          <span class="toast-dot" aria-hidden="true"></span>
          <span class="toast-text">{{ toast.text }}</span>
          <button
            type="button"
            class="toast-close"
            aria-label="Fermer"
            (click)="toastService.dismiss(toast.id)"
          >
            ×
          </button>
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
      gap: 0.6rem;
      max-width: min(380px, calc(100vw - 2rem));
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.85rem 1rem;
      border-radius: 12px;
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      box-shadow: var(--shadow-lg);
      font-size: 0.89rem;
      font-weight: 500;
      animation: toastSlideIn 0.22s ease-out;
    }
    .toast-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .toast.success { border-left: 4px solid var(--teal); }
    .toast.success .toast-dot { background: var(--teal); }
    .toast.error { border-left: 4px solid var(--danger); }
    .toast.error .toast-dot { background: var(--danger); }
    .toast.info { border-left: 4px solid var(--amber); }
    .toast.info .toast-dot { background: var(--amber); }
    .toast-text { flex: 1; }
    .toast-close {
      background: none;
      border: none;
      color: var(--muted);
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      padding: 0.15rem 0.3rem;
      border-radius: 6px;
    }
    .toast-close:hover { background: var(--surface-soft); color: var(--text); }
    @keyframes toastSlideIn {
      from { opacity: 0; transform: translateY(10px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
  `]
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);
}
