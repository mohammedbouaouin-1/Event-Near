import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ReferentialService } from '../../core/services/referential.service';
import { ProfessionalService } from '../../core/services/professional.service';
import { Category } from '../../core/models/referential.models';
import { ProfessionalCard } from '../../core/models/professional.models';
import { ProCardComponent } from '../../shared/components/pro-card.component';
import { categoryImage } from '../../core/utils/formatters';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProCardComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  private readonly referentialService = inject(ReferentialService);
  private readonly proService = inject(ProfessionalService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly categories = signal<Category[]>([]);
  protected readonly featuredPros = signal<ProfessionalCard[]>([]);
  protected readonly loadingCats = signal(true);
  protected readonly loadingPros = signal(true);
  protected readonly categoryError = signal(false);
  protected readonly proError = signal(false);
  protected readonly categoryImage = categoryImage;

  ngOnInit(): void {
    this.loadCategories();
    this.loadProfessionals();
  }

  loadCategories(): void {
    this.loadingCats.set(true);
    this.categoryError.set(false);
    this.referentialService.getCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (categories) => {
        this.categories.set(categories);
        this.loadingCats.set(false);
      },
      error: () => {
        this.loadingCats.set(false);
        this.categoryError.set(true);
      }
    });
  }

  loadProfessionals(): void {
    this.loadingPros.set(true);
    this.proError.set(false);
    this.proService.search({ sortBy: 'score' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (professionals) => {
        this.featuredPros.set(professionals.slice(0, 4));
        this.loadingPros.set(false);
      },
      error: () => {
        this.loadingPros.set(false);
        this.proError.set(true);
      }
    });
  }
}
