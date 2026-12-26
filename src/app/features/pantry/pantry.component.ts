import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PantryService } from '../../core/services/pantry.service';
import { PANTRY_CATEGORIES, PantryCategoryKey, PantryItem } from '../../core/models/pantry.model';
import { PantryMapper } from '../../core/mappers/pantry.mapper';

@Component({
  selector: 'app-pantry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pantry.component.html',
  styleUrls: ['./pantry.component.scss']
})
export class PantryComponent implements OnInit {
  public pantryService = inject(PantryService);

  readonly categories = PANTRY_CATEGORIES;

  // Inline edycja zużycia dla konkretnego wiersza
  editingQtyId = signal<string | null>(null);
  draftQuantity = 0;

  // Modal dodawania / edycji pozycji
  isModalOpen = signal<boolean>(false);
  editingItemId = signal<string | null>(null);
  toastMessage = signal<string | null>(null);

  formData = {
    name: '',
    category: 'cleaning' as PantryCategoryKey,
    quantity: 1,
    unit: 'szt.',
    minQuantity: 1,
    reorderQuantity: 1,
    autoAddToShoppingList: true
  };

  groupedCategories = computed(() => PantryMapper.toGroupedCategories(this.pantryService.items()));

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

  openAddModal(category: PantryCategoryKey): void {
    this.editingItemId.set(null);
    this.formData = {
      name: '',
      category,
      quantity: 1,
      unit: category === 'spices' || category === 'meat' ? 'g' : 'szt.',
      minQuantity: category === 'spices' || category === 'meat' ? 50 : 1,
      reorderQuantity: category === 'spices' || category === 'meat' ? 100 : 1,
      autoAddToShoppingList: true
    };
    this.isModalOpen.set(true);
  }

  openEditModal(item: PantryItem): void {
    this.editingItemId.set(item.id);
    this.formData = {
      name: item.name,
      category: item.category,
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
    const current = Number(this.draftQuantity ?? 0);
    const next = Math.max(0, Number((current + delta).toFixed(2)));
    this.draftQuantity = next;
  }

  getStepForItem(item: PantryItem): number {
    return this.getQuantityStep(item.unit);
  }
}
