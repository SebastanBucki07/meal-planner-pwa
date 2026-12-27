import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { UnitMapper } from '../../../core/mappers/unit.mapper';
import { RecipeMapper } from '../../../core/mappers/recipe.mapper';
import { RecipeService } from '../../../core/services/recipe.service';
import { Ingredient, Recipe, Unit, UnitDto } from '../../../core/models';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../../environment';

export interface RecipeIngredientFormRow {
  ingredientId: string;
  name: string;
  amount: number;
  unit: string;
  unitMultiplier: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  searchText?: string;
  showDropdown?: boolean;
  filteredIngredients?: Ingredient[];
}

export interface RecipeStepFormRow {
  stepNumber: number;
  instruction: string;
}

@Component({
  selector: 'app-recipe-add',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './recipe-add.component.html',
  styleUrl: './recipe-add.component.scss'
})
export class RecipeAddComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private recipeService = inject(RecipeService);
  private supabase: SupabaseClient;

  recipeId: string | null = null;
  isEditMode = signal<boolean>(false);
  saving = signal<boolean>(false);
  uploadingImage = signal<boolean>(false);

  title = '';
  description = '';
  imageUrl = '';
  selectedImageFile: File | null = null;
  localImagePreview: string | null = null;
  videoUrl = '';
  servings = 1;

  availableUnits: Unit[] = [];
  availableIngredients: Ingredient[] = [];

  ingredientRows: RecipeIngredientFormRow[] = [];
  stepRows: RecipeStepFormRow[] = [];

  constructor() {
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_ANON_KEY);
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.fetchUnits(), this.fetchIngredients()]);

    this.recipeId = this.route.snapshot.paramMap.get('id');
    if (this.recipeId) {
      this.isEditMode.set(true);
      await this.loadRecipeForEdit(this.recipeId);
    } else {
      this.addIngredientRow();
      this.addStepRow();
    }
  }

  private async loadRecipeForEdit(id: string): Promise<void> {
    const recipe: Recipe | null = await this.recipeService.getRecipeById(id);
    if (!recipe) {
      alert('Nie znaleziono przepisu do edycji.');
      this.router.navigate(['/recipes']);
      return;
    }

    this.title = recipe.title;
    this.description = recipe.description || '';
    this.imageUrl = recipe.imageUrl || '';
    this.videoUrl = recipe.videoUrl || '';
    this.servings = recipe.servings || 1;

    // Odtworzenie kroków z tekstu instructions
    if (recipe.instructions && recipe.instructions.trim()) {
      const parsedSteps = recipe.instructions
        .split('\n')
        .map(line => line.replace(/^Krok\s*\d+\s*:\s*/i, '').trim())
        .filter(Boolean)
        .map((instruction, idx) => ({
          stepNumber: idx + 1,
          instruction
        }));

      this.stepRows = parsedSteps.length > 0 ? parsedSteps : [{ stepNumber: 1, instruction: '' }];
    } else {
      this.addStepRow();
    }

    // Odtworzenie wierszy składników
    if (recipe.ingredients && recipe.ingredients.length > 0) {
      this.ingredientRows = recipe.ingredients.map(ing => {
        const rawUnit = (ing as any).unit || (ing as any).unitName || 'g';
        const unitObj = this.availableUnits.find(u => u.name === rawUnit);
        const multiplier = unitObj ? unitObj.multiplierToGrams : 1;
        const row: RecipeIngredientFormRow = {
          ingredientId: ing.ingredientId,
          name: ing.name,
          amount: ing.amountInGrams,
          unit: rawUnit,
          unitMultiplier: multiplier,
          calories: ing.macros?.calories ?? 0,
          protein: ing.macros?.protein ?? 0,
          carbs: ing.macros?.carbs ?? 0,
          fat: ing.macros?.fat ?? 0,
          searchText: ing.name,
          showDropdown: false,
          filteredIngredients: []
        };
        this.calculateRowMacro(row);
        return row;
      });
    } else {
      this.addIngredientRow();
    }
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Wybierz poprawny plik graficzny (np. JPG, PNG, WEBP).');
      return;
    }

    if (this.localImagePreview) {
      URL.revokeObjectURL(this.localImagePreview);
    }

    this.selectedImageFile = file;
    this.localImagePreview = URL.createObjectURL(file);
  }

  clearImage(): void {
    this.selectedImageFile = null;
    if (this.localImagePreview) {
      URL.revokeObjectURL(this.localImagePreview);
      this.localImagePreview = null;
    }
    this.imageUrl = '';
  }

  get activePreviewUrl(): string {
    return this.localImagePreview || this.imageUrl;
  }

  async fetchUnits(): Promise<void> {
    const { data, error } = await this.supabase
      .from('new_units')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Błąd pobierania jednostek z new_units:', error);
    } else if (data) {
      this.availableUnits = UnitMapper.toDomainList(data as UnitDto[]);
    }
  }

  async fetchIngredients(): Promise<void> {
    const { data, error } = await this.supabase
      .from('new_ingredients')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Błąd pobierania składników z Supabase:', error);
    } else if (data) {
      this.availableIngredients = data as Ingredient[];
    }
  }

  onSearchInput(row: RecipeIngredientFormRow): void {
    const query = (row.searchText || '').toLowerCase().trim();
    if (!query) {
      row.filteredIngredients = [];
      row.showDropdown = false;
      return;
    }
    row.filteredIngredients = this.availableIngredients.filter(ing =>
      ing.name.toLowerCase().includes(query)
    );
    row.showDropdown = true;
  }

  addIngredientRow(): void {
    this.ingredientRows.push({
      ingredientId: '',
      name: '',
      amount: 0,
      unit: this.availableUnits[0]?.name || 'g',
      unitMultiplier: 1,
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      searchText: '',
      showDropdown: false,
      filteredIngredients: []
    });
  }

  removeIngredientRow(index: number): void {
    this.ingredientRows.splice(index, 1);
  }

  onInputFocus(row: RecipeIngredientFormRow): void {
    if (row.searchText) {
      row.showDropdown = true;
    }
  }

  onInputBlur(row: RecipeIngredientFormRow): void {
    setTimeout(() => {
      row.showDropdown = false;
    }, 200);
  }

  selectIngredient(row: RecipeIngredientFormRow, ingredient: Ingredient): void {
    row.ingredientId = ingredient.id;
    row.name = ingredient.name;
    row.searchText = ingredient.name;
    row.showDropdown = false;
    this.calculateRowMacro(row);
  }

  onIngredientChange(row: RecipeIngredientFormRow): void {
    this.calculateRowMacro(row);
  }

  onUnitChange(row: RecipeIngredientFormRow): void {
    this.calculateRowMacro(row);
  }

  calculateRowMacro(row: RecipeIngredientFormRow): void {
    const ingredient: any = this.availableIngredients.find(
      (ing: any) => ing.id === row.ingredientId
    );
    const unitObj = this.availableUnits.find((u: Unit) => u.name === row.unit);

    if (!ingredient || !row.amount) {
      row.calories = 0;
      row.protein = 0;
      row.carbs = 0;
      row.fat = 0;
      return;
    }

    const multiplier = unitObj ? unitObj.multiplierToGrams : 1;
    row.unitMultiplier = multiplier;
    const totalGrams = row.amount * multiplier;

    const calPer100 = ingredient.calories_per_100g ?? ingredient.caloriesPer100g ?? 0;
    const protPer100 = ingredient.protein_per_100g ?? ingredient.proteinPer100g ?? 0;
    const carbsPer100 = ingredient.carbs_per_100g ?? ingredient.carbsPer100g ?? 0;
    const fatPer100 = ingredient.fat_per_100g ?? ingredient.fatPer100g ?? 0;

    row.calories = Math.round((calPer100 * totalGrams) / 100);
    row.protein = Number(((protPer100 * totalGrams) / 100).toFixed(1));
    row.carbs = Number(((carbsPer100 * totalGrams) / 100).toFixed(1));
    row.fat = Number(((fatPer100 * totalGrams) / 100).toFixed(1));
  }

  addStepRow(): void {
    this.stepRows.push({
      stepNumber: this.stepRows.length + 1,
      instruction: ''
    });
  }

  removeStepRow(index: number): void {
    this.stepRows.splice(index, 1);
    this.stepRows.forEach((step, idx) => {
      step.stepNumber = idx + 1;
    });
  }

  get totalCalories(): number {
    return this.ingredientRows.reduce((sum, row) => sum + (row.calories || 0), 0);
  }

  get totalProtein(): number {
    return Number(this.ingredientRows.reduce((sum, row) => sum + (row.protein || 0), 0).toFixed(1));
  }

  get totalCarbs(): number {
    return Number(this.ingredientRows.reduce((sum, row) => sum + (row.carbs || 0), 0).toFixed(1));
  }

  get totalFat(): number {
    return Number(this.ingredientRows.reduce((sum, row) => sum + (row.fat || 0), 0).toFixed(1));
  }

  getPerServing(total: number): number {
    const s = this.servings && this.servings > 0 ? this.servings : 1;
    return Math.round((total / s) * 10) / 10;
  }

  async saveRecipe(): Promise<void> {
    if (!this.title.trim()) {
      alert('Podaj tytuł przepisu!');
      return;
    }

    this.saving.set(true);

    let finalImageUrl = this.imageUrl.trim() || '';
    if (this.selectedImageFile) {
      this.uploadingImage.set(true);
      const uploadedUrl = await this.recipeService.uploadRecipeImage(this.selectedImageFile);
      this.uploadingImage.set(false);

      if (!uploadedUrl) {
        this.saving.set(false);
        alert('Nie udało się przesłać zdjęcia posiłku.');
        return;
      }
      finalImageUrl = uploadedUrl;
      this.imageUrl = uploadedUrl;
    }

    const instructionsCombined = this.stepRows
      .filter(step => step.instruction.trim() !== '')
      .map((step, index) => `Krok ${index + 1}: ${step.instruction}`)
      .join('\n');

    const recipePayload = RecipeMapper.toInsertDto({
      title: this.title,
      description: this.description,
      instructions: instructionsCombined,
      imageUrl: finalImageUrl,
      videoUrl: this.videoUrl,
      calories: this.totalCalories,
      protein: this.totalProtein,
      carbs: this.totalCarbs,
      fat: this.totalFat,
      servings: this.servings
    });

    const validIngredients = this.ingredientRows
      .filter(row => row.ingredientId && row.amount > 0)
      .map(row => {
        const unitObj = this.availableUnits.find(u => u.name === row.unit);
        const multiplier = unitObj ? unitObj.multiplierToGrams : 1;

        return {
          ingredient_id: row.ingredientId,
          amount: row.amount,
          amount_in_grams: row.amount * multiplier,
          unit: row.unit || 'g'
        };
      });

    if (this.isEditMode() && this.recipeId) {
      const updated = await this.recipeService.updateRecipe(
        this.recipeId,
        recipePayload,
        validIngredients
      );
      this.saving.set(false);

      if (!updated) {
        alert('Nie udało się zaktualizować przepisu.');
        return;
      }

      this.router.navigate(['/recipes']);
      return;
    }

    // Tryb dodawania nowego przepisu
    const { data: insertedRecipe, error: recipeError } = await this.supabase
      .from('new_recipes')
      .insert([recipePayload])
      .select('id')
      .single();

    if (recipeError || !insertedRecipe) {
      this.saving.set(false);
      console.error('Błąd podczas zapisywania przepisu:', recipeError);
      alert('Nie udało się zapisać przepisu.');
      return;
    }

    if (validIngredients.length > 0) {
      const rowsToInsert = validIngredients.map(item => ({
        recipe_id: insertedRecipe.id,
        ...item
      }));

      const { error: ingredientsError } = await this.supabase
        .from('new_recipe_ingredients')
        .insert(rowsToInsert);

      if (ingredientsError) {
        this.saving.set(false);
        console.error('Błąd podczas zapisywania składników przepisu:', ingredientsError);
        alert('Przepis został zapisany, ale wystąpił błąd przy zapisie składników.');
        return;
      }
    }

    this.saving.set(false);
    this.router.navigate(['/recipes']);
  }
}
