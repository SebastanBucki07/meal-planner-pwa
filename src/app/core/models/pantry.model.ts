export interface CategoryDto {
  id: number;
  name: string;
  shop_order?: number;
}

export interface PantryCategory {
  id: number;
  name: string;
  shopOrder: number;
}

export interface PantryItem {
  id: string;
  userId: string;
  name: string;
  categoryId: number;
  categoryName: string; // wyliczane / mapowane z tabeli kategorii
  quantity: number;
  unit: string;
  minQuantity: number;
  reorderQuantity: number;
  autoAddToShoppingList: boolean;
  lastRestockedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PantryCategoryGroup {
  categoryId: number;
  categoryName: string;
  shopOrder: number;
  items: PantryItem[];
}

export interface PantryItemDto {
  id: string;
  user_id: string;
  name: string;
  category_id: number;
  quantity: number | string;
  unit: string | null;
  min_quantity: number | string;
  reorder_quantity: number | string;
  auto_add_to_shopping_list: boolean | null;
  last_restocked_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PantryItemSaveInput {
  id?: string;
  name: string;
  categoryId: number;
  quantity: number;
  unit: string;
  minQuantity: number;
  reorderQuantity: number;
  autoAddToShoppingList: boolean;
}

export interface PantryItemSavePayload {
  id?: string;
  user_id: string;
  name: string;
  category_id: number;
  quantity: number;
  unit: string;
  min_quantity: number;
  reorder_quantity: number;
  auto_add_to_shopping_list: boolean;
  updated_at: string;
}
