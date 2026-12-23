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
import {
  formatStaffDate,
  formatStaffStatusLabel,
  type StaffUserRecord
} from '../../core/staff-users.adapter';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { StatePanelComponent } from '../../shared/components/state-panel/state-panel.component';

export type StaffDrawerStatus =
  | 'closed'
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'forbidden'
  | 'error';

@Component({
  selector: 'admin-staff-user-detail-drawer',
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
      width: min(36rem, 100vw);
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
    .staff-eyebrow {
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
    .section-title {
      margin: 0 0 0.625rem;
      font-size: 0.8125rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--admin-muted);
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
        aria-labelledby="staff-drawer-title"
        (keydown.tab)="onTabKey($event)"
      >
        <div class="drawer-header">
          <div>
            @if (user(); as item) {
              <p class="staff-eyebrow">
                {{ item.staffCode }} · Record #{{ item.id }}
                @if (item.airportSiteId) {
                  <span> · Site #{{ item.airportSiteId }}</span>
                }
              </p>
              <h2 id="staff-drawer-title" class="drawer-title">{{ item.displayName }}</h2>
              <p class="drawer-sub">{{ item.department }}</p>
            } @else {
              <p class="staff-eyebrow">Staff User Inspection</p>
              <h2 id="staff-drawer-title" class="drawer-title">Staff Account Details</h2>
              <p class="drawer-sub">Read-only airport staff directory record</p>
            }
          </div>
          <button
            #closeBtn
            type="button"
            class="close-btn"
            aria-label="Close staff user details"
            (click)="closed.emit()"
          >
            <admin-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="drawer-body">
          @if (status() === 'loading') {
            <admin-state-panel mode="loading" title="Loading staff user details..." />
          } @else if (status() === 'not-found') {
            <admin-state-panel
              mode="empty"
              title="Staff user not found"
              [description]="errorMessage() || 'The requested staff record does not exist on this airport site.'"
              actionLabel="Back to directory"
              (action)="closed.emit()"
            />
          } @else if (status() === 'forbidden') {
            <admin-state-panel
              mode="forbidden"
              title="Permission unavailable"
              [description]="errorMessage() || 'Backend approval and staff directory capability are required to inspect staff records.'"
              actionLabel="Close"
              (action)="closed.emit()"
            />
          } @else if (status() === 'error') {
            <admin-state-panel
              mode="error"
              title="Unable to load staff record"
              [description]="errorMessage() || 'An unexpected error occurred while loading staff user details.'"
              actionLabel="Retry"
              (action)="retry.emit()"
            />
          } @else if (user(); as item) {
            <div class="badge-row">
              <admin-status-badge
                [label]="statusLabel(item.status)"
                [tone]="statusTone(item.status)"
                [showDot]="true"
              />
              <admin-status-badge [label]="sourceLabel()" tone="neutral" />
            </div>

            <section aria-label="Staff directory profile">
              <h3 class="section-title">Staff Directory Profile</h3>
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-label">Staff Code</span>
                  <span class="meta-value">{{ item.staffCode }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Account Status</span>
                  <span class="meta-value">{{ statusLabel(item.status) }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Department</span>
                  <span class="meta-value">{{ item.department }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Role Label</span>
                  <span class="meta-value">{{ item.roleLabel }}</span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Airport Child Site</span>
                  <span class="meta-value">
                    @if (item.airportSiteId) {
                      Site #{{ item.airportSiteId }}
                    } @else {
                      Active child site
                    }
                  </span>
                </div>
                <div class="meta-card">
                  <span class="meta-label">Last Activity</span>
                  <span class="meta-value">{{ formatDate(item.lastActiveAt) }}</span>
                </div>
              </div>
            </section>

            <div class="readonly-banner" role="note">
              <admin-icon name="shield" [size]="18" />
              <span>
                <strong>Read-only foundation:</strong> The staff role matrix and backend staff-user API are pending approval. Role edits, user creation, deletion, password resets, and impersonation are intentionally disabled.
              </span>
            </div>
          }
        </div>
      </aside>
    }
  `
})
export class StaffUserDetailDrawerComponent {
  readonly status = input<StaffDrawerStatus>('closed');
  readonly user = input<StaffUserRecord | null>(null);
  readonly errorMessage = input<string>('');
  readonly sourceLabel = input<string>('Mock Data · Read-Only');

  readonly closed = output<void>();
  readonly retry = output<void>();

  readonly drawerPanel = viewChild<ElementRef<HTMLElement>>('drawerPanel');
  readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  readonly statusLabel = formatStaffStatusLabel;
  readonly formatDate = formatStaffDate;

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

  statusTone(status: string): BadgeTone {
    switch (status.toLowerCase()) {
      case 'active':
        return 'success';
      case 'pending_review':
        return 'warning';
      case 'suspended':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
