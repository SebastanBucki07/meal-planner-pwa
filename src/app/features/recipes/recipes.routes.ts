import { Routes } from '@angular/router';
import { RecipesComponent } from './recipes.component';
import { RecipeAddComponent } from './recipe-add/recipe-add.component';

export const RECIPE_ROUTES: Routes = [
  {
    path: '',
    component: RecipesComponent // Lista przepisów (/recipes)
  },
  {
    path: 'add',
    component: RecipeAddComponent // Formularz dodawania (/recipes/add)
  },
  {
    path: ':id/edit',
    component: RecipeAddComponent // Formularz edycji (/recipes/:id/edit)
  }
];
