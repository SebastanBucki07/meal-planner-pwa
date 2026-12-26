import { Injectable, inject, signal } from '@angular/core';

import { PantryMapper } from '../mappers/pantry.mapper';
import { SupabaseService } from '../../services/supabase.service';
import { PantryCategoryKey, PantryItem, PantryItemDto } from '../models/pantry.model';

@Injectable({
  providedIn: 'root'
})
export class PantryService {
  private supabaseService = inject(SupabaseService);

  items = signal<PantryItem[]>([]);
  loading = signal<boolean>(false);

  private get supabase() {
    return this.supabaseService.client;
  }

  async fetchItems(): Promise<void> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase
        .from('new_pantry_items')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        console.error('Błąd pobierania zapasów:', error);
        return;
      }

      this.items.set(PantryMapper.toDomainList((data as PantryItemDto[]) ?? []));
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

  async saveItem(input: {
    id?: string;
    name: string;
    category: PantryCategoryKey;
    quantity: number;
    unit: string;
    minQuantity: number;
    reorderQuantity: number;
    autoAddToShoppingList: boolean;
  }): Promise<boolean> {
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
