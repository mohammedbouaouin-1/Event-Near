import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { DatePipe } from '@angular/common';
import { AuthService } from './core/services/auth.service';
import { NotificationService } from './core/services/notification.service';
import { ReferentialService } from './core/services/referential.service';
import { ThemeService } from './core/services/theme.service';
import { NotificationItem } from './core/models/planner.models';
import { Category, City } from './core/models/referential.models';
import { ToastContainerComponent } from './shared/components/toast-container.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe, ToastContainerComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(document:keydown.escape)': 'closeMenus()',
    '(document:click)': 'onDocumentClick($event)',
    '(document:visibilitychange)': 'onVisibilityChange()',
    '(window:scroll)': 'onScroll()'
  }
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly notificationService = inject(NotificationService);
  private readonly referentialService = inject(ReferentialService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly notifications = signal<NotificationItem[]>([]);
  protected readonly footerCategories = signal<Category[]>([]);
  protected readonly footerCities = signal<City[]>([]);
  protected readonly unreadCount = signal(0);
  protected readonly notifOpen = signal(false);
  protected readonly userMenuOpen = signal(false);
  protected readonly mobileMenuOpen = signal(false);
  protected readonly scrolled = signal(false);
  protected readonly isHome = signal(
    typeof window !== 'undefined' && (window.location.pathname === '/' || window.location.pathname === '')
  );
  protected readonly currentYear = new Date().getFullYear();

  private pollTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly userInitials = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return '';
    return `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
  });

  protected readonly userRoleLabel = computed(() => {
    const role = this.auth.userRole();
    if (role === 'PROFESSIONAL') return 'Professionnel';
    if (role === 'ADMIN') return 'Administrateur';
    return 'Organisateur';
  });

  constructor() {
    let firstNavigation = true;
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((e) => {
        const nav = e as NavigationEnd;
        this.isHome.set(nav.urlAfterRedirects === '/' || nav.urlAfterRedirects === '');
        this.closeMenus();
        if (this.auth.isAuthenticated()) {
          this.refreshUnreadCount();
        }
        if (firstNavigation) {
          firstNavigation = false;
          return;
        }
        document.getElementById('main-content')?.focus({ preventScroll: true });
      });

    this.referentialService.getCategories().subscribe({
      next: (cats) => this.footerCategories.set(cats.slice(0, 6)),
      error: () => {}
    });
    this.referentialService.getCities().subscribe({
      next: (cities) => this.footerCities.set(cities.slice(0, 6)),
      error: () => {}
    });

    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refreshUnreadCount();
        this.startPolling();
      } else {
        this.stopPolling();
        this.unreadCount.set(0);
        this.notifications.set([]);
        this.notifOpen.set(false);
      }
    });

    this.destroyRef.onDestroy(() => this.stopPolling());
  }

  toggleNotifications(): void {
    const next = !this.notifOpen();
    this.userMenuOpen.set(false);
    this.notifOpen.set(next);
    if (next) {
      this.notificationService.list().subscribe({
        next: (list) => {
          this.notifications.set(list);
          this.unreadCount.set(list.filter((n) => !n.isRead).length);
        },
        error: () => {}
      });
    }
  }

  toggleUserMenu(): void {
    this.notifOpen.set(false);
    this.userMenuOpen.update((v) => !v);
  }

  logout(): void {
    this.closeMenus();
    this.auth.logout();
  }

  skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }

  onScroll(): void {
    this.scrolled.set(window.scrollY > 8);
  }

  onVisibilityChange(): void {
    if (typeof document !== 'undefined' && !document.hidden && this.auth.isAuthenticated()) {
      this.refreshUnreadCount();
    }
  }

  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (this.notifOpen() && !target?.closest('.notif-wrap')) {
      this.notifOpen.set(false);
    }
    if (this.userMenuOpen() && !target?.closest('.user-menu-wrap')) {
      this.userMenuOpen.set(false);
    }
  }

  closeMenus(): void {
    this.mobileMenuOpen.set(false);
    this.notifOpen.set(false);
    this.userMenuOpen.set(false);
  }

  openNotification(item: NotificationItem): void {
    if (!item.isRead) {
      this.notificationService.markAsRead(item.id).subscribe({
        next: () => {
          this.notifications.update((list) =>
            list.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
          );
          this.unreadCount.update((c) => Math.max(0, c - 1));
        },
        error: () => {}
      });
    }
    this.notifOpen.set(false);

    const role = this.auth.userRole();
    const refType = item.referenceType ?? '';
    const refId = item.referenceId;

    if (role === 'ORGANIZER' && refType === 'EVENT' && refId) {
      this.router.navigate(['/organizer/events', refId, 'planner']);
      return;
    }
    if (role === 'PROFESSIONAL') {
      if (refType === 'QUOTE_REQUEST' || refType === 'PROPOSAL') {
        this.router.navigate(['/pro'], { queryParams: { tab: 'requests' } });
        return;
      }
      if (refType === 'BOOKING') {
        this.router.navigate(['/pro'], { queryParams: { tab: 'bookings' } });
        return;
      }
      if (refType === 'REVIEW') {
        this.router.navigate(['/pro'], { queryParams: { tab: 'reviews' } });
        return;
      }
      this.router.navigate(['/pro']);
      return;
    }
    if (role === 'ADMIN') {
      this.router.navigate(['/admin']);
      return;
    }
    this.router.navigate([this.auth.getDashboardRoute()]);
  }

  markAllRead(): void {
    if (this.unreadCount() === 0) return;
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true })));
        this.unreadCount.set(0);
      },
      error: () => {}
    });
  }

  private startPolling(): void {
    if (this.pollTimer || typeof window === 'undefined') return;
    this.pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (this.auth.isAuthenticated()) {
        this.refreshUnreadCount();
      }
    }, 30000);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private refreshUnreadCount(): void {
    this.notificationService.unreadCount().subscribe({
      next: (res) => this.unreadCount.set(res.unreadCount),
      error: () => {}
    });
  }
}
