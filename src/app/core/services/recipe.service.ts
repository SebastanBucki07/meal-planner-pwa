import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environment';
import { RecipeMapper } from '../mappers/recipe.mapper';
import { IngredientMapper } from '../mappers/ingredient.mapper';
import { Ingredient, NewIngredientDTO, NewRecipeDTO, Recipe } from '../models';

export interface RecipeFilterParams {
  searchTerm: string;
  maxCalories: number | null;
  minProtein: number | null;
  minCarbs: number | null;
  minFat: number | null;
  page: number;
  pageSize: number;
}

export interface RecipeIngredientWritePayload {
  ingredient_id: string;
  amount: number;
  amount_in_grams: number;
  unit: string;
}

@Injectable({
  providedIn: 'root'
})
export class RecipeService {
  private supabase: SupabaseClient;
  private readonly imageBucket = 'recipe-images';

  recipes = signal<Recipe[]>([]);
  loading = signal<boolean>(false);
  totalRecipes = signal<number>(0);
  totalPages = signal<number>(1);

  constructor() {
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_ANON_KEY);
  }

  async fetchRecipes(params: RecipeFilterParams): Promise<void> {
    this.loading.set(true);

    let query = this.supabase
      .from('new_recipes')
      .select('*, new_recipe_ingredients(*, new_ingredients(*))', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (params.searchTerm) {
      query = query.ilike('title', `%${params.searchTerm}%`);
    }
    if (params.maxCalories !== null && params.maxCalories > 0) {
      query = query.lte('calories', params.maxCalories);
    }
    if (params.minProtein !== null && params.minProtein > 0) {
      query = query.gte('protein', params.minProtein);
    }
    if (params.minCarbs !== null && params.minCarbs > 0) {
      query = query.gte('carbs', params.minCarbs);
    }
    if (params.minFat !== null && params.minFat > 0) {
      query = query.gte('fat', params.minFat);
    }

    const from = (params.page - 1) * params.pageSize;
    const to = from + params.pageSize - 1;

    query = query.range(from, to);

    const { data, count, error } = await query;

    if (error) {
      console.error('Błąd pobierania przepisów:', error);
      this.recipes.set([]);
    } else if (data) {
      const mapped = (data as NewRecipeDTO[]).map(dto => RecipeMapper.toDomain(dto));
      this.recipes.set(mapped);

      const total = count || 0;
      this.totalRecipes.set(total);
      this.totalPages.set(Math.ceil(total / params.pageSize) || 1);
    }

    this.loading.set(false);
  }

  async getRecipeById(id: string): Promise<Recipe | null> {
    const { data, error } = await this.supabase
      .from('new_recipes')
      .select(
        `
        *,
        new_recipe_ingredients (
          id,
          ingredient_id,
          amount,
          amount_in_grams,
          unit,
          new_ingredients (
            id,
            name,
            calories_per_100g,
            protein_per_100g,
            carbs_per_100g,
            fat_per_100g
          )
        )
      `
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      console.error('Błąd pobierania przepisu po ID:', error);
      return null;
    }

    return RecipeMapper.toDomain(data);
  }

  async uploadRecipeImage(file: File): Promise<string | null> {
    const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const uniqueName = `${crypto.randomUUID()}.${fileExt}`;
    const filePath = `meals/${uniqueName}`;

    const { error } = await this.supabase.storage.from(this.imageBucket).upload(filePath, file, {
      cacheControl: '3600',
      upsert: false
    });

    if (error) {
      console.error('Błąd wysyłania zdjęcia do Storage:', error);
      return null;
    }

    const { data } = this.supabase.storage.from(this.imageBucket).getPublicUrl(filePath);

    return data.publicUrl || null;
  }

  async updateRecipe(
    id: string,
    recipePayload: Partial<NewRecipeDTO>,
    ingredients: RecipeIngredientWritePayload[]
  ): Promise<boolean> {
    const { error: recipeError } = await this.supabase
      .from('new_recipes')
      .update(recipePayload)
      .eq('id', id);

    if (recipeError) {
      console.error('Błąd aktualizacji przepisu:', recipeError);
      return false;
    }

    const { error: deleteError } = await this.supabase
      .from('new_recipe_ingredients')
      .delete()
      .eq('recipe_id', id);

    if (deleteError) {
      console.error('Błąd usuwania starych składników przepisu:', deleteError);
      return false;
    }

    if (ingredients.length > 0) {
      const rowsToInsert = ingredients.map(item => ({
        recipe_id: id,
        ...item
      }));

      const { error: insertError } = await this.supabase
        .from('new_recipe_ingredients')
        .insert(rowsToInsert);

      if (insertError) {
        console.error('Błąd zapisu zaktualizowanych składników:', insertError);
        return false;
      }
    }

    return true;
  }

  async deleteRecipe(id: string): Promise<boolean> {
    // Bezpieczne usunięcie powiązanych składników nawet bez kaskady w DB
    const { error: ingError } = await this.supabase
      .from('new_recipe_ingredients')
      .delete()
      .eq('recipe_id', id);

    if (ingError) {
      console.error('Błąd usuwania składników przepisu:', ingError);
      return false;
    }

    const { error: recipeError } = await this.supabase.from('new_recipes').delete().eq('id', id);

    if (recipeError) {
      console.error('Błąd usuwania przepisu:', recipeError);
      return false;
    }

    this.recipes.update(list => list.filter(item => item.id !== id));
    return true;
  }

  async getIngredients(): Promise<Ingredient[]> {
    const { data, error } = await this.supabase
      .from('new_ingredients')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Błąd podczas pobierania składników:', error);
      return [];
    }

    return (data as NewIngredientDTO[]).map(dto => IngredientMapper.toDomain(dto));
  }
}
