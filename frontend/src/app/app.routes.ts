import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { Session } from './features/auth/session';
import { Landing } from './features/landing/landing';

const ownerOnly = () => {
  const user = inject(Session).user();
  return user?.role === 'OWNER' || inject(Router).parseUrl(user ? '/halls' : '/login');
};

export const routes: Routes = [
  {
    path: 'settings',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/preferences/settings').then((m) => m.SettingsPage),
  },
  {
    path: 'notifications',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () =>
      import('./features/preferences/notifications').then((m) => m.NotificationsPage),
  },
  {
    path: 'dashboard',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'bookings',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/bookings/bookings.page').then((m) => m.BookingsPage),
  },
  {
    path: 'favorites',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/halls/favorites.page').then((m) => m.FavoritesPage),
  },
  {
    path: 'halls',
    loadComponent: () => import('./features/halls/halls.page').then((m) => m.HallsPage),
  },
  {
    path: 'halls/:id',
    loadComponent: () => import('./features/halls/hall-details').then((m) => m.HallDetails),
  },
  {
    path: 'my-halls',
    data: { mine: true },
    canActivate: [ownerOnly],
    loadComponent: () => import('./features/halls/halls.page').then((m) => m.HallsPage),
  },
  {
    path: 'my-halls/:id/availability',
    canActivate: [ownerOnly],
    loadComponent: () =>
      import('./features/availability/availability.page').then((m) => m.AvailabilityPage),
  },
  {
    path: 'my-halls/:id/services',
    canActivate: [ownerOnly],
    loadComponent: () =>
      import('./features/hall-services/hall-services.page').then((m) => m.HallServicesPage),
  },
  { path: '', pathMatch: 'full', component: Landing },
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/auth/recovery.page').then((m) => m.RecoveryPage),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/recovery.page').then((m) => m.RecoveryPage),
  },
  {
    path: 'login',
    canActivate: [() => !inject(Session).user() || inject(Router).parseUrl('/account')],
    loadComponent: () => import('./features/auth/auth.page').then((m) => m.AuthPage),
  },
  {
    path: 'register',
    canActivate: [() => !inject(Session).user() || inject(Router).parseUrl('/account')],
    loadComponent: () => import('./features/auth/auth.page').then((m) => m.AuthPage),
  },
  {
    path: 'account',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/auth/account.page').then((m) => m.AccountPage),
  },
];
