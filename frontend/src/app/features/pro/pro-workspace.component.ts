import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { ReferentialService } from '../../core/services/referential.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { PlannerService } from '../../core/services/planner.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, City } from '../../core/models/referential.models';
import {
  Availability,
  PriceType,
  ProStats,
  ProfessionalDetail,
  ReviewItem,
  ServiceOffering,
  VerificationStatus
} from '../../core/models/professional.models';
import { BookingItem, ProposalItem, ProposalStatus, QuoteRequestItem } from '../../core/models/planner.models';
import { extractApiError } from '../../core/utils/api-error.util';
import { formatBookingStatus, getInitials } from '../../core/utils/formatters';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';

type ProTab = 'profile' | 'services' | 'availabilities' | 'requests' | 'bookings' | 'reviews';

@Component({
  selector: 'app-pro-workspace',
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DatePipe, DecimalPipe, ConfirmDialogComponent, KpiCardComponent],
  templateUrl: './pro-workspace.component.html',
  styleUrl: './pro-workspace.component.css'
})
export class ProWorkspaceComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly referentialService = inject(ReferentialService);
  private readonly proService = inject(ProfessionalService);
  private readonly plannerService = inject(PlannerService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly activeTab = signal<ProTab>('profile');
  protected readonly pendingConfirm = signal<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'accent';
    run: () => void;
  } | null>(null);
  protected readonly cities = signal<City[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly profile = signal<ProfessionalDetail | null>(null);
  protected readonly services = signal<ServiceOffering[]>([]);
  protected readonly availabilities = signal<Availability[]>([]);
  protected readonly reviews = signal<ReviewItem[]>([]);
  protected readonly quoteRequests = signal<QuoteRequestItem[]>([]);
  protected readonly proposals = signal<ProposalItem[]>([]);
  protected readonly bookings = signal<BookingItem[]>([]);
  protected readonly stats = signal<ProStats | null>(null);
  protected readonly selectedAreaCityIds = signal<Set<number>>(new Set());
  private readonly areaDetailsByCity = new Map<number, { travelFee?: number | null; note?: string | null }>();
  protected readonly editingServiceId = signal<number | null>(null);
  protected readonly selectedRequestId = signal<number | null>(null);
  protected readonly cancellingBookingId = signal<number | null>(null);
  protected cancelReason = '';

  protected readonly activeRequest = computed<QuoteRequestItem | null>(() => {
    const list = this.quoteRequests();
    if (list.length === 0) return null;
    const id = this.selectedRequestId();
    return list.find((q) => q.id === id) ?? list[0];
  });

  protected readonly completeness = computed<{ percent: number; nextHint: string; nextTab: ProTab } | null>(() => {
    const p = this.profile();
    if (!p) return null;
    const photoCount = this.services().reduce((sum, s) => sum + (s.images?.length ?? 0), 0);
    const checks: { ok: boolean; hint: string; tab: ProTab }[] = [
      { ok: !!p.businessName && !!p.primaryCityId, hint: 'Renseignez votre nom commercial et votre ville.', tab: 'profile' },
      { ok: !!(p.description && p.description.trim().length >= 20), hint: 'Ajoutez une courte présentation de votre activité.', tab: 'profile' },
      { ok: !!(p.address || p.instagramHandle || p.websiteUrl), hint: 'Ajoutez votre adresse ou compte Instagram.', tab: 'profile' },
      { ok: this.services().length > 0, hint: 'Publiez au moins une prestation tarifée.', tab: 'services' },
      { ok: photoCount >= 2, hint: 'Ajoutez au moins 2 photos pour enrichir votre vitrine.', tab: 'services' }
    ];
    const done = checks.filter((c) => c.ok).length;
    const firstMissing = checks.find((c) => !c.ok);
    return {
      percent: Math.round((done / checks.length) * 100),
      nextHint: firstMissing?.hint ?? '',
      nextTab: firstMissing?.tab ?? 'profile'
    };
  });

  protected readonly profileForm = this.fb.nonNullable.group({
    businessName: ['', [Validators.required]],
    primaryCityId: ['', [Validators.required]],
    description: [''],
    address: [''],
    instagramHandle: [''],
    websiteUrl: ['']
  });

  protected readonly serviceForm = this.fb.nonNullable.group({
    categoryId: ['', [Validators.required]],
    title: ['', [Validators.required]],
    priceType: ['FIXED' as PriceType, [Validators.required]],
    minPrice: [''],
    maxPrice: [''],
    description: ['']
  });

  protected readonly availForm = this.fb.nonNullable.group({
    unavailableDate: ['', [Validators.required]],
    note: ['']
  });

  protected readonly proposalForm = this.fb.nonNullable.group({
    proposedPrice: [0, [Validators.required, Validators.min(0)]],
    includedServices: ['', [Validators.required]],
    conditions: [''],
    validUntil: ['', [Validators.required]]
  });

  ngOnInit(): void {
    this.referentialService.getCities().subscribe({ next: (d) => this.cities.set(d), error: () => {} });
    this.referentialService.getCategories().subscribe({ next: (d) => this.categories.set(d), error: () => {} });
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((qp) => {
        const tab = qp.get('tab') as ProTab | null;
        const validTabs: ProTab[] = ['profile', 'services', 'availabilities', 'requests', 'bookings', 'reviews'];
        if (tab && validTabs.includes(tab)) {
          this.activeTab.set(tab);
        }
      });
    this.loadProfile();
  }

  executePendingConfirm(): void {
    const action = this.pendingConfirm();
    this.pendingConfirm.set(null);
    action?.run();
  }

  askDeleteService(s: ServiceOffering): void {
    this.pendingConfirm.set({
      title: 'Supprimer cette prestation ?',
      message: `La prestation « ${s.title} » et ses photos associées seront supprimées de votre vitrine.`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      run: () => this.deleteService(s.id)
    });
  }

  askDeclineRequest(qr: QuoteRequestItem): void {
    this.pendingConfirm.set({
      title: 'Décliner cette demande de devis ?',
      message: `L'organisateur ${qr.organizerName} sera informé que vous ne donnez pas suite pour « ${qr.eventTitle} ».`,
      confirmLabel: 'Décliner',
      tone: 'danger',
      run: () => this.declineRequest(qr.id)
    });
  }

  askWithdrawProposal(prop: ProposalItem): void {
    this.pendingConfirm.set({
      title: 'Retirer votre proposition ?',
      message: `Votre devis de ${prop.proposedPrice} DH pour « ${prop.eventTitle} » ne pourra plus être accepté par l'organisateur.`,
      confirmLabel: 'Retirer',
      tone: 'danger',
      run: () => this.withdrawProposal(prop.id)
    });
  }

  openRequestsTab(): void {
    this.activeTab.set('requests');
    this.refreshQuoteRequests();
    this.refreshProposals();
  }

  openBookingsTab(): void {
    this.activeTab.set('bookings');
    this.refreshBookings();
  }

  selectRequest(qr: QuoteRequestItem): void {
    this.selectedRequestId.set(qr.id);
    this.startReply(qr);
  }

  startReply(qr: QuoteRequestItem): void {
    const in14Days = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    this.proposalForm.reset({
      proposedPrice: qr.budgetHint ?? 0,
      includedServices: qr.serviceTitle ?? '',
      conditions: '',
      validUntil: in14Days
    });
  }

  private loadProfile(): void {
    this.proService.getMyProfile().subscribe({
      next: (data) => {
        this.profile.set(data);
        this.services.set(data.services);
        this.availabilities.set(data.upcomingUnavailableDates);
        this.reviews.set(data.reviews ?? []);
        this.profileForm.patchValue({
          businessName: data.businessName,
          primaryCityId: String(data.primaryCityId),
          description: data.description ?? '',
          address: data.address ?? '',
          instagramHandle: data.instagramHandle ?? '',
          websiteUrl: data.websiteUrl ?? ''
        });
        this.areaDetailsByCity.clear();
        for (const area of data.areas) {
          this.areaDetailsByCity.set(area.cityId, { travelFee: area.travelFee ?? null, note: area.note ?? null });
        }
        this.selectedAreaCityIds.set(new Set(data.areas.map((a) => a.cityId)));
        this.refreshQuoteRequests();
        this.refreshProposals();
        this.refreshBookings();
        this.refreshStats();
      },
      error: () => this.profile.set(null)
    });
  }

  toggleAreaCity(cityId: number): void {
    const set = new Set(this.selectedAreaCityIds());
    if (set.has(cityId)) set.delete(cityId);
    else set.add(cityId);
    this.selectedAreaCityIds.set(set);
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const raw = this.profileForm.getRawValue();
    const primaryId = Number(raw.primaryCityId);
    const areas = Array.from(this.selectedAreaCityIds())
      .filter((cityId) => cityId !== primaryId)
      .map((cityId) => {
        const meta = this.areaDetailsByCity.get(cityId);
        return {
          cityId,
          travelFee: meta?.travelFee ?? null,
          note: meta?.note ?? undefined
        };
      });
    this.proService.saveMyProfile({
      businessName: raw.businessName,
      primaryCityId: primaryId,
      description: raw.description,
      address: raw.address,
      instagramHandle: raw.instagramHandle,
      websiteUrl: raw.websiteUrl,
      areas
    }).subscribe({
      next: (saved) => {
        this.profile.set(saved);
        this.services.set(saved.services);
        this.availabilities.set(saved.upcomingUnavailableDates);
        this.reviews.set(saved.reviews ?? []);
        this.areaDetailsByCity.clear();
        for (const area of saved.areas) {
          this.areaDetailsByCity.set(area.cityId, { travelFee: area.travelFee ?? null, note: area.note ?? null });
        }
        this.selectedAreaCityIds.set(new Set(saved.areas.map((a) => a.cityId)));
        this.refreshStats();
        this.toast.success('Profil professionnel enregistré.');
      },
      error: (err) => this.toast.error(extractApiError(err, 'Erreur lors de la sauvegarde.'))
    });
  }

  saveService(): void {
    if (this.serviceForm.invalid) {
      this.serviceForm.markAllAsTouched();
      return;
    }
    const raw = this.serviceForm.getRawValue();
    const payload = {
      categoryId: Number(raw.categoryId),
      title: raw.title,
      priceType: raw.priceType,
      minPrice: raw.priceType === 'ON_QUOTE' || !raw.minPrice ? null : Number(raw.minPrice),
      maxPrice: raw.priceType === 'ON_QUOTE' || !raw.maxPrice ? null : Number(raw.maxPrice),
      description: raw.description,
      active: true
    };

    const editId = this.editingServiceId();
    const obs = editId ? this.proService.updateService(editId, payload) : this.proService.createService(payload);
    obs.subscribe({
      next: () => {
        this.cancelEditService();
        this.refreshServices();
        this.refreshStats();
        this.toast.success(editId ? 'Prestation mise à jour.' : 'Prestation ajoutée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Erreur sur la prestation.')
    });
  }

  editService(s: ServiceOffering): void {
    this.editingServiceId.set(s.id);
    this.serviceForm.patchValue({
      categoryId: String(s.categoryId),
      title: s.title,
      priceType: s.priceType,
      minPrice: s.minPrice != null ? String(s.minPrice) : '',
      maxPrice: s.maxPrice != null ? String(s.maxPrice) : '',
      description: s.description ?? ''
    });
  }

  cancelEditService(): void {
    this.editingServiceId.set(null);
    this.serviceForm.reset({ categoryId: '', title: '', priceType: 'FIXED', minPrice: '', maxPrice: '', description: '' });
  }

  deleteService(id: number): void {
    this.proService.deleteService(id).subscribe({
      next: () => {
        this.refreshServices();
        this.refreshStats();
        this.toast.info('Prestation supprimée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Suppression impossible.')
    });
  }

  onImageSelected(event: Event, serviceId: number): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.proService.uploadServiceImage(serviceId, file).subscribe({
      next: () => {
        this.refreshServices();
        this.toast.success('Photo ajoutée au portfolio.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Upload échoué (JPEG/PNG/WEBP, 5 Mo max).')
    });
    input.value = '';
  }

  deleteImage(serviceId: number, imageId: number): void {
    this.proService.deleteServiceImage(serviceId, imageId).subscribe({
      next: () => {
        this.refreshServices();
        this.toast.info('Photo supprimée.');
      },
      error: (err) => this.toast.error(extractApiError(err, 'Suppression de la photo impossible.'))
    });
  }

  blockDate(): void {
    if (this.availForm.invalid) return;
    const raw = this.availForm.getRawValue();
    this.proService.blockDate(raw.unavailableDate, raw.note || undefined).subscribe({
      next: () => {
        this.availForm.reset({ unavailableDate: '', note: '' });
        this.refreshAvailabilities();
        this.toast.success('Date marquée indisponible.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Erreur lors du blocage.')
    });
  }

  unblockDate(id: number): void {
    this.proService.unblockDate(id).subscribe({
      next: () => {
        this.refreshAvailabilities();
        this.toast.info('Date libérée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Impossible de libérer cette date.')
    });
  }

  submitProposal(quoteRequestId: number): void {
    if (this.proposalForm.invalid) {
      this.proposalForm.markAllAsTouched();
      return;
    }
    const raw = this.proposalForm.getRawValue();
    this.plannerService.submitProposal(quoteRequestId, {
      proposedPrice: Number(raw.proposedPrice),
      includedServices: raw.includedServices,
      conditions: raw.conditions || undefined,
      validUntil: raw.validUntil
    }).subscribe({
      next: () => {
        this.proposalForm.reset({ proposedPrice: 0, includedServices: '', conditions: '', validUntil: '' });
        this.refreshQuoteRequests();
        this.refreshProposals();
        this.refreshStats();
        this.toast.success("Proposition transmise à l'organisateur.");
      },
      error: (err) => this.toast.error(extractApiError(err, "Erreur lors de l'envoi du devis."))
    });
  }

  declineRequest(quoteRequestId: number): void {
    this.plannerService.declineQuoteRequest(quoteRequestId).subscribe({
      next: () => {
        this.refreshQuoteRequests();
        this.toast.info('Demande déclinée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Action impossible.')
    });
  }

  confirmBooking(bookingId: number): void {
    this.plannerService.confirmBooking(bookingId).subscribe({
      next: () => {
        this.refreshBookings();
        this.refreshAvailabilities();
        this.refreshStats();
        this.toast.success('Réservation confirmée et date bloquée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Confirmation impossible.')
    });
  }

  cancelBooking(bookingId: number): void {
    if (!this.cancelReason.trim()) {
      this.toast.error("Indiquez un motif d'annulation.");
      return;
    }
    this.plannerService.cancelBookingAsPro(bookingId, this.cancelReason).subscribe({
      next: () => {
        this.cancellingBookingId.set(null);
        this.cancelReason = '';
        this.refreshBookings();
        this.refreshAvailabilities();
        this.refreshStats();
        this.toast.info('Réservation annulée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? 'Annulation impossible.')
    });
  }

  completeBooking(bookingId: number): void {
    this.plannerService.completeBookingAsPro(bookingId).subscribe({
      next: () => {
        this.refreshBookings();
        this.refreshStats();
        this.toast.success('Réservation clôturée.');
      },
      error: (err) => this.toast.error(err?.error?.message ?? "Clôture impossible avant la date de l'événement.")
    });
  }

  formatVerification(status: VerificationStatus): string {
    const labels: Record<VerificationStatus, string> = {
      VERIFIED: 'Profil vérifié',
      PENDING: 'En attente de validation',
      REJECTED: 'Profil à corriger'
    };
    return labels[status];
  }

  formatPriceType(type: PriceType): string {
    const labels: Record<PriceType, string> = {
      FIXED: 'Prix fixe',
      STARTING_FROM: 'À partir de',
      INDICATIVE: 'Indicatif',
      PER_GUEST: 'Par invité',
      ON_QUOTE: 'Sur devis'
    };
    return labels[type];
  }

  formatQuoteRequestStatus(status: string): string {
    const labels: Record<string, string> = {
      SENT: 'Reçue',
      QUOTED: 'Devis envoyé',
      DECLINED: 'Déclinée',
      CANCELLED: 'Annulée',
      EXPIRED: 'Expirée'
    };
    return labels[status] ?? status;
  }

  readonly formatBookingStatus = formatBookingStatus;

  resolveImg(url: string): string {
    return this.proService.resolveImageUrl(url) ?? '';
  }

  extraAreaCities(): City[] {
    const primaryId = Number(this.profileForm.controls.primaryCityId.value);
    return this.cities().filter((c) => c.id !== primaryId);
  }

  previewCoverUrl(): string {
    const ordered = [...this.services()].sort((a, b) => a.id - b.id);
    const firstImg = ordered
      .flatMap((s) => s.images ?? [])
      .find((i) => !!i.imageUrl);
    return firstImg ? this.resolveImg(firstImg.imageUrl) : '';
  }

  previewInitials(): string {
    return getInitials(this.profileForm.controls.businessName.value, 'EN');
  }

  previewCityName(): string {
    const id = Number(this.profileForm.controls.primaryCityId.value);
    return this.cities().find((c) => c.id === id)?.name ?? 'Ville principale';
  }

  private refreshServices(): void {
    this.proService.listMyServices().subscribe({ next: (list) => this.services.set(list) });
  }

  private refreshAvailabilities(): void {
    this.proService.listMyAvailabilities().subscribe({ next: (list) => this.availabilities.set(list) });
  }

  private refreshQuoteRequests(): void {
    this.plannerService.listProQuoteRequests().subscribe({
      next: (list) => {
        this.quoteRequests.set(list);
        const current = this.activeRequest();
        if (current && current.status === 'SENT') {
          this.startReply(current);
        }
      },
      error: () => {}
    });
  }

  proposalForRequest(quoteRequestId: number): ProposalItem | null {
    return this.proposals().find((p) => p.quoteRequestId === quoteRequestId) ?? null;
  }

  withdrawProposal(proposalId: number): void {
    this.plannerService.withdrawProposal(proposalId).subscribe({
      next: () => {
        this.toast.info('Proposition retirée.');
        this.refreshProposals();
        this.refreshQuoteRequests();
        this.refreshStats();
      },
      error: (err) => this.toast.error(extractApiError(err, 'Impossible de retirer cette proposition.'))
    });
  }

  formatProposalStatus(status: ProposalStatus): string {
    const labels: Record<ProposalStatus, string> = {
      PENDING: 'En attente',
      ACCEPTED: 'Acceptée',
      REJECTED: 'Refusée',
      WITHDRAWN: 'Retirée',
      EXPIRED: 'Expirée'
    };
    return labels[status] ?? status;
  }

  private refreshProposals(): void {
    this.plannerService.listProProposals().subscribe({ next: (list) => this.proposals.set(list), error: () => {} });
  }

  private refreshBookings(): void {
    this.plannerService.listProBookings().subscribe({ next: (list) => this.bookings.set(list), error: () => {} });
  }

  private refreshStats(): void {
    this.proService.getMyStats().subscribe({ next: (s) => this.stats.set(s), error: () => {} });
  }
}
