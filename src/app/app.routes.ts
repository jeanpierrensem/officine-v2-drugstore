import { Routes } from '@angular/router';
import { AdminTemplate } from './admin-template/admin-template';
import { authGuard, loginGuard, screenGuard } from './core/auth/auth.guard';
import { PATH } from './core/auth/auth.models';
import { Home } from './features/home/home';
import { Login } from './features/login/login';

export const routes: Routes = [
  { path: 'login', component: Login, canActivate: [loginGuard] },
  {
    path: '',
    component: AdminTemplate,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', component: Home },
      {
        path: 'security',
        canActivate: [screenGuard(PATH.access)],
        loadComponent: () => import('./features/security/security').then((m) => m.Security),
      },
      {
        path: 'reference',
        canActivate: [screenGuard('nav.referential')],
        loadComponent: () => import('./features/referential/referential').then((m) => m.Referential),
      },
      {
        path: 'organisation',
        canActivate: [screenGuard('nav.organisation')],
        loadComponent: () => import('./features/organisation/organisation').then((m) => m.Organisation),
      },
      {
        path: 'supply',
        canActivate: [screenGuard('nav.approvisionnement')],
        loadComponent: () => import('./features/procurement/procurement').then((m) => m.Procurement),
      },
      {
        path: 'sales',
        canActivate: [screenGuard('nav.sales')],
        loadComponent: () => import('./features/sales/sales').then((m) => m.Sales),
      },
      {
        path: 'stock',
        canActivate: [screenGuard('nav.stock')],
        loadComponent: () => import('./features/stock/stock').then((m) => m.Stock),
      },
      {
        path: 'dashboard',
        canActivate: [screenGuard('nav.pilotage')],
        loadComponent: () => import('./features/pilotage/pilotage').then((m) => m.Pilotage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
