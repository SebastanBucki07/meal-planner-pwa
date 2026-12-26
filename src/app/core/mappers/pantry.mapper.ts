import {
  PANTRY_CATEGORIES,
  PantryCategoryGroup,
  PantryCategoryKey,
  PantryItem,
  PantryItemDto,
  PantryItemSavePayload
} from '../models/pantry.model';

export class PantryMapper {
  private static readonly categoryLabelMap = new Map<PantryCategoryKey, string>(
    PANTRY_CATEGORIES.map(cat => [cat.key, cat.label])
  );

  static normalizeCategory(rawCategory?: string | null): PantryCategoryKey {
    const value = (rawCategory || '').trim().toLowerCase();
    const validKeys = PANTRY_CATEGORIES.map(c => c.key);

    if (validKeys.includes(value as PantryCategoryKey)) {
      return value as PantryCategoryKey;
    }

    // Fallback pod polskie nazwy (np. gdyby przyszły z bazy lub starszych danych)
    if (value.includes('mrożon')) return 'frozen';
    if (value.includes('przypraw')) return 'spices';
    if (value.includes('higien')) return 'hygiene';
    if (value.includes('chemi')) return 'cleaning';
    if (value.includes('mięs')) return 'meat';
    if (value.includes('ryż') || value.includes('kasz') || value.includes('makaron')) {
      return 'grains';
    }
    if (value.includes('konserw')) return 'cans';
    if (value.includes('kaw') || value.includes('herbat')) return 'coffee';

    return 'cleaning';
  }

  static getCategoryLabel(category: PantryCategoryKey): string {
    return this.categoryLabelMap.get(category) ?? 'Inne';
  }

  static toDomain(dto: PantryItemDto): PantryItem {
    const category = this.normalizeCategory(dto.category);

    return {
      id: dto.id,
      userId: dto.user_id,
      name: dto.name,
      category,
      categoryLabel: this.getCategoryLabel(category),
      quantity: Number(dto.quantity ?? 0),
      unit: dto.unit || 'szt.',
      minQuantity: Number(dto.min_quantity ?? 1),
      reorderQuantity: Number(dto.reorder_quantity ?? 1),
      autoAddToShoppingList: Boolean(dto.auto_add_to_shopping_list ?? true),
      lastRestockedAt: dto.last_restocked_at ?? undefined,
      createdAt: dto.created_at,
      updatedAt: dto.updated_at
    };
  }

  static toDomainList(dtos: PantryItemDto[]): PantryItem[] {
    return (dtos || []).map(dto => this.toDomain(dto));
  }

  static toGroupedCategories(items: PantryItem[]): PantryCategoryGroup[] {
    const groupedMap = new Map<PantryCategoryKey, PantryItem[]>();

    for (const cat of PANTRY_CATEGORIES) {
      groupedMap.set(cat.key, []);
    }

    for (const item of items || []) {
      const key = this.normalizeCategory(item.category);
      if (!groupedMap.has(key)) {
        groupedMap.set(key, []);
      }
      groupedMap.get(key)!.push(item);
    }

    return PANTRY_CATEGORIES.map(cat => ({
      categoryKey: cat.key,
      categoryLabel: cat.label,
      items: groupedMap.get(cat.key) ?? []
    }));
  }

  static toSavePayload(
    input: {
      id?: string;
      name: string;
      category: PantryCategoryKey;
      quantity: number;
      unit: string;
      minQuantity: number;
      reorderQuantity: number;
      autoAddToShoppingList: boolean;
    },
    userId: string
  ): PantryItemSavePayload {
    return {
      ...(input.id ? { id: input.id } : {}),
      user_id: userId,
      name: input.name.trim(),
      category: this.normalizeCategory(input.category),
      quantity: Math.max(0, Number(input.quantity ?? 0)),
      unit: (input.unit || 'szt.').trim() || 'szt.',
      min_quantity: Math.max(0, Number(input.minQuantity ?? 0)),
      reorder_quantity: Math.max(0.1, Number(input.reorderQuantity ?? 1)),
      auto_add_to_shopping_list: Boolean(input.autoAddToShoppingList),
      updated_at: new Date().toISOString()
    };
  }
}
