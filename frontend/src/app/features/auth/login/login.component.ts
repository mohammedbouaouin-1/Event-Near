import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ProfessionalService } from '../../../core/services/professional.service';

interface LoginQuote {
  comment: string;
  author: string;
  professionalName: string;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly proService = inject(ProfessionalService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly realQuote = signal<LoginQuote | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  ngOnInit(): void {
    this.proService.search({ sortBy: 'rating' }).subscribe({
      next: (list) => {
        const rated = list.find((p) => p.reviewCount > 0);
        if (!rated) return;
        this.proService.getPublicDetail(rated.id).subscribe({
          next: (detail) => {
            const rev = detail.reviews.find((r) => r.comment && r.comment.trim().length > 20);
            if (rev?.comment) {
              this.realQuote.set({
                comment: rev.comment,
                author: rev.organizerName,
                professionalName: detail.businessName
              });
            }
          },
          error: () => {}
        });
      },
      error: () => {}
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
          this.router.navigateByUrl(returnUrl);
          return;
        }
        this.router.navigate([this.authService.getDashboardRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Identifiants invalides ou serveur indisponible.');
      }
    });
  }
}
