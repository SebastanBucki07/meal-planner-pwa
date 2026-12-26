import { Routes } from '@angular/router';
import { AuthComponent } from './features/auth/auth.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Ekran Logowania / Rejestracji (Publiczny)
  {
    path: 'auth',
    component: AuthComponent
  },

  // Chroniona część aplikacji
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'planner',
        loadComponent: () =>
          import('./features/planner/planner.component').then(m => m.PlannerComponent)
      },
      {
        path: 'recipes',
        loadChildren: () => import('./features/recipes/recipes.routes').then(m => m.RECIPE_ROUTES)
      },

      {
        path: 'shopping',
        loadComponent: () =>
          import('./features/shopping/shopping.component').then(m => m.ShoppingComponent)
      },
      {
        path: 'ingredients',
        loadComponent: () =>
          import('./features/ingredients/ingredients.component').then(m => m.IngredientsComponent)
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/products/products.component').then(m => m.ProductsComponent)
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/profile.component').then(m => m.ProfileComponent)
      },
      {
        path: 'pantry',
        loadComponent: () =>
          import('./features/pantry/pantry.component').then(m => m.PantryComponent)
      }
    ]
  },

  // Przekierowanie nieznanych ścieżek do dashboardu
  { path: '**', redirectTo: 'dashboard' }
];
