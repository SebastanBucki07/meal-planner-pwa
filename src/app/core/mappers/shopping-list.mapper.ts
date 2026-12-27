import {
  ShoppingList,
  ShoppingListDto,
  ShoppingListItem,
  ShoppingCategoryGroup
} from '../models/shopping-list.model';

export class ShoppingListMapper {
  static toDomain(
    dto: ShoppingListDto,
    orderCategories: { name: string; shop_order?: number | null }[] = []
  ): ShoppingList {
    const items: ShoppingListItem[] = dto.items || [];

    const orderMap = new Map<string, number>();
    orderCategories.forEach(cat => {
      if (cat.name) {
        orderMap.set(cat.name.toLowerCase().trim(), cat.shop_order ?? 999);
      }
    });

    const categoryMap = new Map<string, ShoppingListItem[]>();
    items.forEach(item => {
      const catName = item.category || 'Inne';
      if (!categoryMap.has(catName)) {
        categoryMap.set(catName, []);
      }
      categoryMap.get(catName)!.push(item);
    });

    const categories: ShoppingCategoryGroup[] = Array.from(categoryMap.entries())
      .map(([categoryName, groupItems]) => ({
        categoryName,
        items: groupItems
      }))
      .sort((a, b) => {
        const orderA = orderMap.get(a.categoryName.toLowerCase().trim()) ?? 999;
        const orderB = orderMap.get(b.categoryName.toLowerCase().trim()) ?? 999;
        return orderA - orderB || a.categoryName.localeCompare(b.categoryName, 'pl');
      });

    return {
      id: dto.id,
      user_id: dto.user_id || undefined,
      start_date: dto.start_date,
      end_date: dto.end_date,
      items,
      categories,
      is_completed: dto.is_completed || false,
      created_at: dto.created_at
    };
  }

  static toDomainList(
    dtos: ShoppingListDto[],
    orderCategories: { name: string; shop_order?: number | null }[] = []
  ): ShoppingList[] {
    return dtos.map(dto => ShoppingListMapper.toDomain(dto, orderCategories));
  }
}
