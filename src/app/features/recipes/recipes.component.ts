import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { RecipeService } from '../../core/services/recipe.service';
import { Recipe } from '../../core/models';
import { RecipeDetailModalComponent } from '../../shared/components/recipe-detail-modal/recipe-detail-modal.component';

@Component({
  selector: 'app-recipes',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, RecipeDetailModalComponent],
  templateUrl: './recipes.component.html',
  styleUrls: ['./recipes.component.scss']
})
export class RecipesComponent implements OnInit, OnDestroy {
  public recipeService = inject(RecipeService);
  private router = inject(Router);

  searchTerm = '';
  maxCalories: number | null = null;
  minProtein: number | null = null;
  minCarbs: number | null = null;
  minFat: number | null = null;

  currentPage = 1;
  pageSize = 12;

  selectedRecipeId = signal<string | null>(null);
  deletingId = signal<string | null>(null);

  private filterTimeout: ReturnType<typeof setTimeout> | null = null;

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  ngOnDestroy(): void {
    if (this.filterTimeout) {
      clearTimeout(this.filterTimeout);
    }
  }

  applyFilters(): void {
    this.currentPage = 1;
    if (this.filterTimeout) {
      clearTimeout(this.filterTimeout);
    }
    this.filterTimeout = setTimeout(() => {
      this.loadData();
    }, 300);
  }

  async loadData(): Promise<void> {
    await this.recipeService.fetchRecipes({
      searchTerm: this.searchTerm,
      maxCalories: this.maxCalories,
      minProtein: this.minProtein,
      minCarbs: this.minCarbs,
      minFat: this.minFat,
      page: this.currentPage,
      pageSize: this.pageSize
    });
  }

  async changePage(newPage: number): Promise<void> {
    if (
      newPage >= 1 &&
      newPage <= this.recipeService.totalPages() &&
      newPage !== this.currentPage
    ) {
      this.currentPage = newPage;
      await this.loadData();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  editRecipe(recipeId: string): void {
    this.router.navigate(['/recipes', recipeId, 'edit']);
  }

  async deleteRecipe(recipe: Recipe): Promise<void> {
    const confirmed = window.confirm(`Czy na pewno chcesz usunąć przepis "${recipe.title}"?`);
    if (!confirmed) return;

    this.deletingId.set(recipe.id);
    const ok = await this.recipeService.deleteRecipe(recipe.id);
    this.deletingId.set(null);

    if (ok) {
      await this.loadData();
    } else {
      alert('Nie udało się usunąć przepisu.');
    }
  }

  openRecipeModal(id: string): void {
    this.selectedRecipeId.set(id);
  }

  closeRecipeModal(): void {
    this.selectedRecipeId.set(null);
  }
}
