import { Injectable, signal } from '@angular/core';

/**
 * Coordinates modal overlay state across the staff shell so background
 * landmarks (skip-link, sidebar, top navigation) become natively `inert`
 * while a page-level modal drawer is open.
 */
@Injectable({ providedIn: 'root' })
export class ModalStateService {
  private readonly _pageModalOpen = signal(false);

  readonly pageModalOpen = this._pageModalOpen.asReadonly();

  setPageModalOpen(open: boolean): void {
    this._pageModalOpen.set(open);
  }
}
