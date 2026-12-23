import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  input,
  output,
  viewChild
} from '@angular/core';
import type { BadgeTone } from '../../core/mock-data';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';

export type ShuttleDrawerStatus = 'closed' | 'loading' | 'ready' | 'not-found' | 'forbidden' | 'error';

export interface ShuttleDrawerBadge {
  readonly label: string;
  readonly tone: BadgeTone;
  readonly showDot?: boolean;
}

export interface ShuttleDrawerField {
  readonly label: string;
  readonly value: string;
}

export interface ShuttleDrawerDetail {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badges: readonly ShuttleDrawerBadge[];
  readonly sectionTitle: string;
  readonly fields: readonly ShuttleDrawerField[];
  readonly listTitle?: string;
  readonly listItems?: readonly string[];
  readonly notesTitle?: string;
  readonly notesBody?: string;
  readonly boundaryNotice: string;
}

@Component({
  selector: 'admin-shuttle-detail-drawer',
  standalone: true,
  imports: [IconComponent, StatusBadgeComponent, StatePanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 42, 38, 0.42);
      z-index: 60;
    }
    .drawer-panel {
      position: fixed;
      inset-block: 0;
      inset-inline-end: 0;
      width: min(38rem, 100vw);
      background: var(--admin-surface);
      border-inline-start: 1px solid var(--admin-border);
      box-shadow: var(--shadow-md);
      z-index: 65;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .drawer-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.25rem 1.5rem;
      border-block-end: 1px solid var(--admin-border);
      background: var(--admin-surface-subtle);
    }
    .drawer-eyebrow {
      margin: 0 0 0.25rem;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--admin-primary);
    }
    .drawer-title {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--admin-ink);
      line-height: 1.3;
    }
    .drawer-sub {
      margin: 0.25rem 0 0;
      font-size: 0.875rem;
      color: var(--admin-muted);
    }
    .close-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.125rem;
      height: 2.125rem;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-sm);
      background: var(--admin-surface);
      color: var(--admin-ink);
      cursor: pointer;
      flex-shrink: 0;
    }
    .close-btn:hover {
      background: var(--admin-surface-hover);
    }
    .drawer-body {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 1.25rem 1.5rem 2rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .badge-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .section-title {
      margin: 0 0 0.625rem;
      font-size: 0.8125rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--admin-muted);
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .meta-card {
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-bg);
    }
    .meta-label {
      display: block;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--admin-muted);
      margin-block-end: 0.25rem;
    }
    .meta-value {
      font-size: 0.9375rem;
      font-weight: 700;
      color: var(--admin-ink);
      word-break: break-word;
    }
    .detail-list {
      margin: 0;
      padding: 0;
      list-style: none;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-md);
      background: var(--admin-bg);
      overflow: hidden;
    }
    .detail-list li {
      padding: 0.625rem 1rem;
      border-block-end: 1px solid var(--admin-border);
      font-size: 0.875rem;
      color: var(--admin-ink-secondary);
    }
    .detail-list li:last-child {
      border-block-end: 0;
    }
    .notes-box {
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-bg);
      font-size: 0.875rem;
      color: var(--admin-ink-secondary);
      line-height: 1.5;
      margin: 0;
    }
    .readonly-banner {
      display: flex;
      align-items: flex-start;
      gap: 0.625rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--admin-border);
      background: var(--admin-primary-soft);
      color: var(--admin-primary);
      font-size: 0.8125rem;
      line-height: 1.45;
    }
    @media (max-width: 32rem) {
      .meta-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    @if (status() !== 'closed') {
      <div class="drawer-backdrop" aria-hidden="true" (click)="closed.emit()"></div>

      <aside
        #drawerPanel
        class="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shuttle-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            @if (detail(); as item) {
              <p class="drawer-eyebrow">{{ item.eyebrow }}</p>
              <h2 id="shuttle-drawer-title" class="drawer-title">{{ item.title }}</h2>
              <p class="drawer-sub">{{ item.subtitle }}</p>
            } @else {
              <p class="drawer-eyebrow">Shuttle Operations</p>
              <h2 id="shuttle-drawer-title" class="drawer-title">{{ fallbackTitle() }}</h2>
              <p class="drawer-sub">Read-only synthetic operational record</p>
            }
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            [attr.aria-label]="closeAriaLabel()"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          @if (status() === 'loading') {
            <admin-state-panel mode="loading" title="Loading shuttle operational details..." />
          } @else if (status() === 'not-found') {
            <admin-state-panel
              mode="empty"
              title="Record not found"
              [description]="errorMessage() || 'The requested shuttle operational record does not exist on this airport site.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'forbidden') {
            <admin-state-panel
              mode="forbidden"
              title="Permission unavailable"
              [description]="errorMessage() || 'WordPress manage_airport_staff and an approved shuttle operations capability are required.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'error') {
            <admin-state-panel
              mode="error"
              title="Unable to load details"
              [description]="errorMessage() || 'An unexpected error occurred while loading shuttle details.'"
              actionLabel="Retry"
              (action)="retry.emit()"
            />
          } @else if (detail(); as item) {
            <div class="badge-row">
              @for (badge of item.badges; track badge.label) {
                <admin-status-badge
                  [label]="badge.label"
                  [tone]="badge.tone"
                  [showDot]="badge.showDot ?? false"
                />
              }
            </div>

            <section [attr.aria-label]="item.sectionTitle">
              <h3 class="section-title">{{ item.sectionTitle }}</h3>
              <div class="meta-grid">
                @for (field of item.fields; track field.label) {
                  <div class="meta-card">
                    <span class="meta-label">{{ field.label }}</span>
                    <span class="meta-value">{{ field.value }}</span>
                  </div>
                }
              </div>
            </section>

            @if (item.listItems && item.listItems.length > 0) {
              <section [attr.aria-label]="item.listTitle || 'Reference items'">
                <h3 class="section-title">{{ item.listTitle || 'Reference items' }}</h3>
                <ul class="detail-list">
                  @for (entry of item.listItems; track entry) {
                    <li>{{ entry }}</li>
                  }
                </ul>
              </section>
            }

            @if (item.notesBody) {
              <section [attr.aria-label]="item.notesTitle || 'Operational notes'">
                <h3 class="section-title">{{ item.notesTitle || 'Operational notes' }}</h3>
                <p class="notes-box">{{ item.notesBody }}</p>
              </section>
            }

            <div class="readonly-banner" role="note">
              <admin-icon name="shield" [size]="18" />
              <span>{{ item.boundaryNotice }}</span>
            </div>
          }
        </div>
      </aside>
    }
  `
})
export class ShuttleDetailDrawerComponent {
  readonly status = input<ShuttleDrawerStatus>('closed');
  readonly detail = input<ShuttleDrawerDetail | null>(null);
  readonly errorMessage = input<string>('');
  readonly fallbackTitle = input<string>('Shuttle Details');
  readonly closeAriaLabel = input<string>('Close shuttle details');

  readonly closed = output<void>();
  readonly retry = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  constructor() {
    effect(() => {
      if (this.status() !== 'closed') {
        queueMicrotask(() => this.closeBtn()?.nativeElement.focus());
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.status() !== 'closed') {
      this.closed.emit();
    }
  }

  onTabKey(event: Event): void {
    const panel = this.drawerPanel()?.nativeElement;
    if (!panel) return;
    const keyboardEvent = event as KeyboardEvent;
    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => el.offsetParent !== null);

    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (keyboardEvent.shiftKey) {
      if (!active || active === first || !panel.contains(active)) {
        keyboardEvent.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !panel.contains(active)) {
      keyboardEvent.preventDefault();
      first.focus();
    }
  }
}
