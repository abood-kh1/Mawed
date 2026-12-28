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
    path: 'my-halls/:id/services',
    canActivate: [ownerOnly],
    loadComponent: () =>
      import('./features/hall-services/hall-services.page').then((m) => m.HallServicesPage),
  },
  { path: '', pathMatch: 'full', component: Landing },
  {
    path: 'login',
    canActivate: [() => !inject(Session).user() || inject(Router).parseUrl('/account')],
    loadComponent: () => import('./features/auth/auth.page').then((m) => m.AuthPage),
  },
  {
    path: 'account',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/auth/account.page').then((m) => m.AccountPage),
  },
];
