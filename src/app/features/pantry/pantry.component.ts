import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PantryService } from '../../core/services/pantry.service';
import { PantryItem, PantryItemSaveInput } from '../../core/models/pantry.model';
import { PantryMapper } from '../../core/mappers/pantry.mapper';

// ID kategorii zgodne z tabelą w bazie (np. 5 = Mięso, 9 = Przyprawy, 10 = Inne, 11 = Chemia domowa)
const SPICE_OR_MEAT_CATEGORY_IDS = new Set<number>([5, 9]);
const DEFAULT_CATEGORY_ID = 10;

@Component({
  selector: 'app-pantry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pantry.component.html',
  styleUrls: ['./pantry.component.scss']
})
export class PantryComponent implements OnInit {
  public pantryService = inject(PantryService);

  readonly categories = this.pantryService.categories;

  // Inline edycja zużycia dla konkretnego wiersza
  editingQtyId = signal<string | null>(null);
  draftQuantity = 0;

  // Modal dodawania / edycji pozycji
  isModalOpen = signal<boolean>(false);
  editingItemId = signal<string | null>(null);
  toastMessage = signal<string | null>(null);

  formData: PantryItemSaveInput = {
    name: '',
    categoryId: DEFAULT_CATEGORY_ID,
    quantity: 1,
    unit: 'szt.',
    minQuantity: 1,
    reorderQuantity: 1,
    autoAddToShoppingList: true
  };

  groupedCategories = computed(() =>
    PantryMapper.toGroupedCategories(this.pantryService.items(), this.pantryService.categories())
  );

  async ngOnInit(): Promise<void> {
    await this.pantryService.fetchItems();
  }

  startEditUsage(item: PantryItem): void {
    this.editingQtyId.set(item.id);
    this.draftQuantity = item.quantity;
  }

  cancelEditUsage(): void {
    this.editingQtyId.set(null);
  }

  async saveUsage(item: PantryItem): Promise<void> {
    const res = await this.pantryService.setQuantity(item, this.draftQuantity);
    this.editingQtyId.set(null);

    if (!res.ok) {
      this.showToast('Nie udało się zapisać zużycia.');
      return;
    }

    this.showToast(
      res.triggeredShopping
        ? `Zaktualizowano „${item.name}” — stan spadł poniżej minimum, dodano do listy zakupów.`
        : `Zaktualizowano stan „${item.name}”.`
    );
  }

  openAddModal(categoryId?: number): void {
    const resolvedCategoryId = categoryId ?? this.categories()[0]?.id ?? DEFAULT_CATEGORY_ID;
    const isWeightCategory = SPICE_OR_MEAT_CATEGORY_IDS.has(resolvedCategoryId);

    this.editingItemId.set(null);
    this.formData = {
      name: '',
      categoryId: resolvedCategoryId,
      quantity: 1,
      unit: isWeightCategory ? 'g' : 'szt.',
      minQuantity: isWeightCategory ? 50 : 1,
      reorderQuantity: isWeightCategory ? 100 : 1,
      autoAddToShoppingList: true
    };
    this.isModalOpen.set(true);
  }

  openEditModal(item: PantryItem): void {
    this.editingItemId.set(item.id);
    this.formData = {
      name: item.name,
      categoryId: item.categoryId,
      quantity: item.quantity,
      unit: item.unit,
      minQuantity: item.minQuantity,
      reorderQuantity: item.reorderQuantity,
      autoAddToShoppingList: item.autoAddToShoppingList
    };
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
  }

  async onSubmit(): Promise<void> {
    if (!this.formData.name.trim()) return;

    const ok = await this.pantryService.saveItem({
      id: this.editingItemId() ?? undefined,
      ...this.formData
    });

    if (ok) {
      this.closeModal();
      this.showToast('Zapisano pozycję w zapasach.');
    }
  }

  async onDelete(item: PantryItem): Promise<void> {
    const ok = await this.pantryService.deleteItem(item.id);
    if (ok) {
      this.showToast(`Usunięto „${item.name}".`);
    }
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => {
      if (this.toastMessage() === msg) this.toastMessage.set(null);
    }, 3500);
  }

  private getQuantityStep(unit: string): number {
    const normalized = (unit || '').trim().toLowerCase();
    if (normalized === 'szt.' || normalized === 'szt' || normalized === 'opak.') {
      return 1;
    }
    return 0.5;
  }

  adjustDraftQuantity(item: PantryItem, delta: number): void {
    void item;
    const current = Number(this.draftQuantity ?? 0);
    const next = Math.max(0, Number((current + delta).toFixed(2)));
    this.draftQuantity = next;
  }

  getStepForItem(item: PantryItem): number {
    return this.getQuantityStep(item.unit);
  }
}
