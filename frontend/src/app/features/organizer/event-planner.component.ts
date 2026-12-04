import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PlannerService } from '../../core/services/planner.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiError } from '../../core/utils/api-error.util';
import { formatAmount, formatBookingStatus, todayIso } from '../../core/utils/formatters';
import { EventPlannerData, ProposalItem, ProposalStatus, QuoteRequestStatus } from '../../core/models/planner.models';
import { EventServiceStatus } from '../../core/models/event.models';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

@Component({
  selector: 'app-event-planner',
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule, ConfirmDialogComponent],
  templateUrl: './event-planner.component.html',
  styleUrl: './event-planner.component.css'
})
export class EventPlannerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly plannerService = inject(PlannerService);
  private readonly toast = inject(ToastService);

  protected readonly data = signal<EventPlannerData | null>(null);
  protected readonly loading = signal(true);
  protected readonly cancellingBookingId = signal<number | null>(null);
  protected readonly reviewingBookingId = signal<number | null>(null);
  protected readonly hoverRating = signal(0);
  protected cancelReason = '';
  protected reviewRating = 5;
  protected reviewComment = '';

  readonly formatBookingStatus = formatBookingStatus;
  private eventId = 0;

  protected readonly confirmedPercent = computed(() => {
    const b = this.data()?.budget;
    if (!b || b.totalBudget <= 0) return 0;
    return Math.min(100, Math.round((b.confirmedAmount / b.totalBudget) * 100));
  });

  protected readonly pendingPercent = computed(() => {
    const b = this.data()?.budget;
    if (!b || b.totalBudget <= 0) return 0;
    const raw = Math.round((b.pendingAmount / b.totalBudget) * 100);
    return Math.min(100 - this.confirmedPercent(), raw);
  });

  protected readonly budgetHumanSentence = computed(() => {
    const b = this.data()?.budget;
    if (!b) return '';
    if (b.overBudget) {
      return `Vos prestations confirmées dépassent votre budget de ${formatAmount(Math.abs(b.remainingBudget))} DH.`;
    }
    if (b.atRisk) {
      return `Si vos réservations en attente sont confirmées, votre budget global sera dépassé.`;
    }
    return `Vous êtes dans votre budget, avec ${formatAmount(b.remainingBudget)} DH encore disponibles.`;
  });

  protected readonly servicesHumanSentence = computed(() => {
    const services = this.data()?.event.services ?? [];
    const remaining = services.filter((s) => s.status !== 'CONFIRMED').map((s) => s.categoryName);
    if (remaining.length === 0) return 'Toutes vos prestations sont confirmées.';
    return `Il vous reste ${remaining.length} prestation(s) à finaliser : ${remaining.join(', ')}.`;
  });

  private readonly destroyRef = inject(DestroyRef);
  protected readonly today = todayIso();
  protected readonly busyId = signal<number | null>(null);
  protected readonly pendingConfirm = signal<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'accent';
    run: () => void;
  } | null>(null);

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.eventId = Number(params.get('id'));
        this.loading.set(true);
        this.loadPlanner();
      });
  }

  executePendingConfirm(): void {
    const action = this.pendingConfirm();
    this.pendingConfirm.set(null);
    action?.run();
  }

  askAcceptProposal(p: ProposalItem): void {
    const b = this.data()?.budget;
    const price = p.proposedPrice ?? 0;
    let msg = `Vous allez accepter le devis de ${p.professionalName} (${p.categoryName}) pour ${formatAmount(price)} DH.`;
    if (b) {
      const projected = b.confirmedAmount + b.pendingAmount + price;
      const remainingAfter = b.totalBudget - projected;
      const pct = b.totalBudget > 0 ? Math.round((projected / b.totalBudget) * 100) : 0;
      msg += `\n\nImpact budget : ${formatAmount(projected)} DH engagés sur ${formatAmount(b.totalBudget)} DH (${pct} %).`;
      if (remainingAfter < 0) {
        msg += ` Attention : dépassement estimé de ${formatAmount(Math.abs(remainingAfter))} DH.`;
      } else {
        msg += ` Il vous restera ${formatAmount(remainingAfter)} DH disponibles.`;
      }
    }
    this.pendingConfirm.set({
      title: 'Accepter ce devis ?',
      message: msg,
      confirmLabel: 'Confirmer le devis',
      tone: 'accent',
      run: () => this.acceptProposal(p.id)
    });
  }

  askRejectProposal(p: ProposalItem): void {
    this.pendingConfirm.set({
      title: 'Refuser ce devis ?',
      message: `La proposition de ${p.professionalName} (${formatAmount(p.proposedPrice)} DH) sera marquée comme refusée.`,
      confirmLabel: 'Refuser',
      tone: 'danger',
      run: () => this.rejectProposal(p.id)
    });
  }

  printRoadmap(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  isProposalExpired(validUntil: string): boolean {
    return !!validUntil && validUntil < this.today;
  }

  canCompleteBooking(eventDate: string): boolean {
    return !eventDate || eventDate <= this.today;
  }

  openReviewPanel(bookingId: number): void {
    this.cancellingBookingId.set(null);
    this.reviewingBookingId.set(bookingId);
  }

  openCancelPanel(bookingId: number): void {
    this.reviewingBookingId.set(null);
    this.cancellingBookingId.set(bookingId);
  }

  isLowestForCategory(proposalId: number, categoryName: string): boolean {
    const same = (this.data()?.proposals ?? []).filter(
      (p) => p.categoryName === categoryName && p.status === 'PENDING'
    );
    if (same.length < 2) return false;
    const min = Math.min(...same.map((p) => p.proposedPrice));
    return same.some((p) => p.id === proposalId && p.proposedPrice === min);
  }

  loadPlanner(): void {
    this.plannerService.getEventPlanner(this.eventId).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.toast.error(err?.error?.message ?? 'Impossible de charger cet événement.');
        this.loading.set(false);
      }
    });
  }

  acceptProposal(proposalId: number): void {
    this.busyId.set(proposalId);
    this.plannerService.acceptProposal(proposalId).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Proposition acceptée. En attente de confirmation du prestataire.');
        this.loadPlanner();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractApiError(err, "Cette action n'a pas pu aboutir. Réessayez dans un instant."));
      }
    });
  }

  rejectProposal(proposalId: number): void {
    this.busyId.set(proposalId);
    this.plannerService.rejectProposal(proposalId).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.info('Proposition refusée.');
        this.loadPlanner();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractApiError(err, "Cette action n'a pas pu aboutir. Réessayez dans un instant."));
      }
    });
  }

  confirmCancel(bookingId: number): void {
    if (!this.cancelReason.trim()) {
      this.toast.error("Indiquez un motif d'annulation.");
      return;
    }
    this.plannerService.cancelBookingAsOrganizer(bookingId, this.cancelReason).subscribe({
      next: () => {
        this.cancellingBookingId.set(null);
        this.cancelReason = '';
        this.toast.info('Réservation annulée.');
        this.loadPlanner();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Annulation impossible.')
    });
  }

  completeBooking(bookingId: number): void {
    this.plannerService.completeBookingAsOrganizer(bookingId).subscribe({
      next: () => {
        this.toast.success('Prestation marquée comme terminée.');
        this.loadPlanner();
      },
      error: (err) => this.toast.error(err?.error?.message ?? "Clôture impossible avant la date de l'événement.")
    });
  }

  submitReview(bookingId: number): void {
    this.plannerService.submitReview(bookingId, this.reviewRating, this.reviewComment).subscribe({
      next: () => {
        this.reviewingBookingId.set(null);
        this.reviewComment = '';
        this.reviewRating = 5;
        this.toast.success('Votre avis vérifié a été publié.');
        this.loadPlanner();
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Impossible de publier cet avis.')
    });
  }

  formatEventServiceStatus(status: EventServiceStatus): string {
    const labels: Record<EventServiceStatus, string> = {
      TO_SEARCH: 'À rechercher',
      QUOTE_REQUESTED: 'Demande envoyée',
      PROPOSAL_RECEIVED: 'Devis reçu',
      PENDING_CONFIRMATION: 'En attente',
      CONFIRMED: 'Confirmé'
    };
    return labels[status];
  }

  formatQuoteRequestStatus(status: QuoteRequestStatus): string {
    const labels: Record<QuoteRequestStatus, string> = {
      SENT: 'Envoyée',
      QUOTED: 'Devis reçu',
      DECLINED: 'Déclinée',
      CANCELLED: 'Annulée',
      EXPIRED: 'Expirée'
    };
    return labels[status];
  }

  formatProposalStatus(status: ProposalStatus): string {
    const labels: Record<ProposalStatus, string> = {
      PENDING: 'En attente',
      ACCEPTED: 'Acceptée',
      REJECTED: 'Refusée',
      WITHDRAWN: 'Retirée',
      EXPIRED: 'Expirée'
    };
    return labels[status];
  }

}
