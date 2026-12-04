import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { ToastService } from '../../core/services/toast.service';
import { ProfessionalCard } from '../../core/models/professional.models';
import { formatRoleLabel } from '../../core/utils/formatters';

@Component({
  selector: 'app-become-pro',
  imports: [RouterLink],
  templateUrl: './become-pro.component.html',
  styleUrl: './become-pro.component.css'
})
export class BecomeProComponent implements OnInit {
  private readonly proService = inject(ProfessionalService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly allPros = signal<ProfessionalCard[]>([]);

  protected readonly verifiedPeers = computed(() =>
    this.allPros()
      .filter((p) => p.verificationStatus === 'VERIFIED')
      .slice(0, 3)
  );

  protected readonly currentRoleLabel = computed(() => formatRoleLabel(this.auth.userRole()).toLowerCase());

  ngOnInit(): void {
    this.proService.search({ sortBy: 'score' }).subscribe({
      next: (list) => this.allPros.set(list),
      error: () => {}
    });
  }

  resolveImg(url?: string | null): string {
    return this.proService.resolveImageUrl(url) ?? '';
  }

  switchToProSignup(): void {
    this.auth.logout('/register', { role: 'PROFESSIONAL' });
    this.toast.info('Session fermée. Vous pouvez créer votre compte prestataire.');
  }
}
