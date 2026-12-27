import { Injectable, inject, signal } from '@angular/core';
import {
  CategoryDto,
  PantryCategory,
  PantryItem,
  PantryItemDto,
  PantryItemSaveInput
} from '../models/pantry.model';
import { PantryMapper } from '../mappers/pantry.mapper';
import { SupabaseService } from '../../services/supabase.service';

@Injectable({
  providedIn: 'root'
})
export class PantryService {
  private supabaseService = inject(SupabaseService);

  items = signal<PantryItem[]>([]);
  categories = signal<PantryCategory[]>([]);
  loading = signal<boolean>(false);

  private get supabase() {
    return this.supabaseService.client;
  }

  async fetchCategories(): Promise<void> {
    const { data, error } = await this.supabase
      .from('new_ingredient_categories')
      .select('id, name, shop_order')
      .order('shop_order', { ascending: true });

    if (error) {
      console.error('Błąd pobierania kategorii:', error);
      return;
    }

    this.categories.set(PantryMapper.toCategoryList((data as CategoryDto[]) ?? []));
  }

  async fetchItems(): Promise<void> {
    this.loading.set(true);
    try {
      if (this.categories().length === 0) {
        await this.fetchCategories();
      }

      const { data, error } = await this.supabase
        .from('new_pantry_items')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        console.error('Błąd pobierania zapasów:', error);
        return;
      }

      const mapped = PantryMapper.toDomainList((data as PantryItemDto[]) ?? [], this.categories());
      this.items.set(mapped);
    } finally {
      this.loading.set(false);
    }
  }

  async setQuantity(
    item: PantryItem,
    nextQty: number
  ): Promise<{ ok: boolean; triggeredShopping: boolean }> {
    const safeQty = Math.max(0, Number(nextQty.toFixed(2)));
    const willTrigger =
      item.autoAddToShoppingList && safeQty <= item.minQuantity && item.quantity > item.minQuantity;

    const { error } = await this.supabase
      .from('new_pantry_items')
      .update({
        quantity: safeQty,
        updated_at: new Date().toISOString()
      })
      .eq('id', item.id);

    if (error) {
      console.error('Błąd aktualizacji ilości:', error);
      return { ok: false, triggeredShopping: false };
    }

    this.items.update(list =>
      list.map(entry => (entry.id === item.id ? { ...entry, quantity: safeQty } : entry))
    );

    return { ok: true, triggeredShopping: willTrigger };
  }

  async saveItem(input: PantryItemSaveInput): Promise<boolean> {
    const user = this.supabaseService.user;
    if (!user) return false;

    const payload = PantryMapper.toSavePayload(input, user.id);

    const query = input.id
      ? this.supabase.from('new_pantry_items').update(payload).eq('id', input.id)
      : this.supabase.from('new_pantry_items').insert(payload);

    const { error } = await query;
    if (error) {
      console.error('Błąd zapisu zapasu:', error);
      return false;
    }

    await this.fetchItems();
    return true;
  }

  async deleteItem(id: string): Promise<boolean> {
    const { error } = await this.supabase.from('new_pantry_items').delete().eq('id', id);
    if (error) {
      console.error('Błąd usuwania zapasu:', error);
      return false;
    }

    this.items.update(list => list.filter(item => item.id !== id));
    return true;
  }
}
