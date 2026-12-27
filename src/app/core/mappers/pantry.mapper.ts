import {
  CategoryDto,
  PantryCategory,
  PantryCategoryGroup,
  PantryItem,
  PantryItemDto,
  PantryItemSaveInput,
  PantryItemSavePayload
} from '../models/pantry.model';

export class PantryMapper {
  static toCategoryList(dtos: CategoryDto[]): PantryCategory[] {
    return (dtos || [])
      .map(dto => ({
        id: dto.id,
        name: dto.name,
        shopOrder: dto.shop_order ?? 0
      }))
      .sort((a, b) => a.shopOrder - b.shopOrder || a.name.localeCompare(b.name, 'pl'));
  }

  static toDomain(dto: PantryItemDto, categoryMap: Map<number, PantryCategory>): PantryItem {
    const cat = categoryMap.get(dto.category_id);

    return {
      id: dto.id,
      userId: dto.user_id,
      name: dto.name,
      categoryId: dto.category_id,
      categoryName: cat?.name ?? 'Inne',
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

  static toDomainList(dtos: PantryItemDto[], categories: PantryCategory[]): PantryItem[] {
    const categoryMap = new Map(categories.map(c => [c.id, c]));
    return (dtos || []).map(dto => this.toDomain(dto, categoryMap));
  }

  static toGroupedCategories(
    items: PantryItem[],
    categories: PantryCategory[]
  ): PantryCategoryGroup[] {
    const groups = new Map<number, PantryCategoryGroup>();

    for (const cat of categories || []) {
      const id = Number(cat.id);
      groups.set(id, {
        categoryId: id,
        categoryName: cat.name,
        shopOrder: cat.shopOrder ?? 999,
        items: []
      });
    }

    for (const item of items || []) {
      const catId = Number(item.categoryId);
      if (!groups.has(catId)) {
        groups.set(catId, {
          categoryId: catId,
          categoryName: item.categoryName || 'Inne',
          shopOrder: 999,
          items: []
        });
      }
      groups.get(catId)!.items.push(item);
    }

    return Array.from(groups.values()).sort(
      (a, b) => a.shopOrder - b.shopOrder || a.categoryName.localeCompare(b.categoryName, 'pl')
    );
  }

  static toSavePayload(input: PantryItemSaveInput, userId: string): PantryItemSavePayload {
    return {
      ...(input.id ? { id: input.id } : {}),
      user_id: userId,
      name: input.name.trim(),
      category_id: Number(input.categoryId),
      quantity: Math.max(0, Number(input.quantity ?? 0)),
      unit: (input.unit || 'szt.').trim() || 'szt.',
      min_quantity: Math.max(0, Number(input.minQuantity ?? 0)),
      reorder_quantity: Math.max(0.1, Number(input.reorderQuantity ?? 1)),
      auto_add_to_shopping_list: Boolean(input.autoAddToShoppingList),
      updated_at: new Date().toISOString()
    };
  }
}
