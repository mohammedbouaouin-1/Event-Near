import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfessionalCard } from '../../core/models/professional.models';
import { ProfessionalService } from '../../core/services/professional.service';
import { getInitials } from '../../core/utils/formatters';

@Component({
  selector: 'app-pro-card',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './pro-card.component.html',
  styleUrl: './pro-card.component.css'
})
export class ProCardComponent {
  private readonly proService = inject(ProfessionalService);

  readonly pro = input.required<ProfessionalCard>();
  readonly compact = input(false);
  readonly favoritable = input(false);
  readonly favorite = input(false);
  readonly favoriteToggle = output<number>();

  protected readonly image = computed(() => this.proService.resolveImageUrl(this.pro().coverImageUrl));
  protected readonly initials = computed(() => getInitials(this.pro().businessName));
}
