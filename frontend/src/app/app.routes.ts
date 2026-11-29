import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent)
  },
  {
    path: 'explore',
    title: 'Explorer les prestataires',
    loadComponent: () =>
      import('./features/professionals/search/professional-search.component').then(
        (m) => m.ProfessionalSearchComponent
      )
  },
  {
    path: 'professionals/:id',
    title: 'Fiche prestataire',
    loadComponent: () =>
      import('./features/professionals/detail/professional-detail.component').then(
        (m) => m.ProfessionalDetailComponent
      )
  },
  {
    path: 'devenir-prestataire',
    title: 'Devenir prestataire',
    loadComponent: () =>
      import('./features/pro/become-pro.component').then((m) => m.BecomeProComponent)
  },
  {
    path: 'login',
    title: 'Connexion',
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'register',
    title: 'Créer un compte',
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent)
  },
  {
    path: 'forgot-password',
    title: 'Mot de passe oublié',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent
      )
  },
  {
    path: 'profile',
    title: 'Mon compte',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/profile/profile.component').then((m) => m.ProfileComponent)
  },
  {
    path: 'organizer',
    title: 'Espace organisateur',
    canActivate: [authGuard, roleGuard(['ORGANIZER'])],
    loadComponent: () =>
      import('./features/organizer/organizer-workspace.component').then(
        (m) => m.OrganizerWorkspaceComponent
      )
  },
  {
    path: 'organizer/events/:id/planner',
    title: 'Planificateur d\'événement',
    canActivate: [authGuard, roleGuard(['ORGANIZER'])],
    loadComponent: () =>
      import('./features/organizer/event-planner.component').then((m) => m.EventPlannerComponent)
  },
  {
    path: 'pro',
    title: 'Espace professionnel',
    canActivate: [authGuard, roleGuard(['PROFESSIONAL'])],
    loadComponent: () =>
      import('./features/pro/pro-workspace.component').then((m) => m.ProWorkspaceComponent)
  },
  {
    path: 'admin',
    title: 'Administration',
    canActivate: [authGuard, roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-workspace.component').then((m) => m.AdminWorkspaceComponent)
  },
  {
    path: '**',
    title: 'Page introuvable',
    loadComponent: () =>
      import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent)
  }
];
