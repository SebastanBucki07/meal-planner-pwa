export type PantryCategoryKey =
  'frozen' | 'spices' | 'hygiene' | 'cleaning' | 'meat' | 'grains' | 'cans' | 'coffee';

export interface PantryCategoryOption {
  key: PantryCategoryKey;
  label: string;
}

export interface PantryItem {
  id: string;
  userId: string;
  name: string;
  category: PantryCategoryKey;
  categoryLabel: string; // Wyliczane / mapowane przez mapper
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
  categoryKey: PantryCategoryKey;
  categoryLabel: string;
  items: PantryItem[];
}

export interface PantryItemDto {
  id: string;
  user_id: string;
  name: string;
  category: string;
  ingredient_id?: string | null;
  quantity: number | string;
  unit: string | null;
  min_quantity: number | string;
  reorder_quantity: number | string;
  auto_add_to_shopping_list: boolean | null;
  last_restocked_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PantryItemSavePayload {
  id?: string;
  user_id: string;
  name: string;
  category: PantryCategoryKey;
  quantity: number;
  unit: string;
  min_quantity: number;
  reorder_quantity: number;
  auto_add_to_shopping_list: boolean;
  updated_at: string;
}

export const PANTRY_CATEGORIES: PantryCategoryOption[] = [
  { key: 'frozen', label: 'Mrożonki' },
  { key: 'spices', label: 'Przyprawy' },
  { key: 'hygiene', label: 'Higiena i kosmetyki' },
  { key: 'cleaning', label: 'Chemia domowa' },
  { key: 'meat', label: 'Mięso' },
  { key: 'grains', label: 'Ryże, Kasze, Makarony' },
  { key: 'cans', label: 'Konserwy' },
  { key: 'coffee', label: 'Kawa i Herbata' }
];
