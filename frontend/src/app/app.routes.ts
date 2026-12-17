import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { Session } from './features/auth/session';
import { Landing } from './features/landing/landing';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Landing },
  {
    path: 'login',
    canActivate: [() => !inject(Session).user() || inject(Router).parseUrl('/account')],
    loadComponent: () => import('./features/auth/auth.page').then(m => m.AuthPage),
  },
  {
    path: 'account',
    canActivate: [() => !!inject(Session).user() || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./features/auth/account.page').then(m => m.AccountPage),
  },
];
