import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { StaffSessionService } from '../../../core/staff-session.service';
import { MOCK_NOTICES } from '../../../core/mock-data';
import { IconComponent } from '../icon/icon.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';

@Component({
  selector: 'admin-top-nav',
  standalone: true,
  imports: [IconComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .topbar {
      position: sticky;
      inset-block-start: 0;
      z-index: 30;
      min-height: var(--topbar-height);
      background: rgba(246, 247, 251, 0.92);
      backdrop-filter: blur(8px);
      border-block-end: 1px solid var(--admin-border);
      padding-inline: 1.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }
    .menu-btn {
      display: none;
      align-items: center;
      justify-content: center;
      width: 2.25rem;
      height: 2.25rem;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-sm);
      background: var(--admin-surface);
      color: var(--admin-ink);
      cursor: pointer;
    }
    .page-title {
      margin: 0;
      font-size: 1.375rem;
      font-weight: 700;
      color: var(--admin-ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .airport-pill {
      display: inline-flex;
      align-items: center;
      padding: 0.25rem 0.625rem;
      border-radius: var(--radius-pill);
      background: var(--admin-primary-soft);
      color: var(--admin-primary);
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      white-space: nowrap;
    }
    .right {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      flex-shrink: 0;
    }
    .dir-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      height: 2.125rem;
      padding-inline: 0.625rem;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-sm);
      background: var(--admin-surface);
      color: var(--admin-ink-secondary);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .dir-btn:hover {
      background: var(--admin-surface-hover);
      color: var(--admin-ink);
    }
    .dir-btn.active {
      background: var(--admin-primary-soft);
      border-color: var(--admin-primary);
      color: var(--admin-primary);
    }
    .notice-wrapper {
      position: relative;
    }
    .icon-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.25rem;
      height: 2.25rem;
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-pill);
      background: var(--admin-surface);
      color: var(--admin-ink-secondary);
      cursor: pointer;
    }
    .icon-btn:hover {
      color: var(--admin-ink);
      border-color: var(--admin-border-strong);
    }
    .notice-count {
      position: absolute;
      inset-block-start: -0.2rem;
      inset-inline-end: -0.2rem;
      min-width: 1.125rem;
      height: 1.125rem;
      padding-inline: 0.25rem;
      border-radius: var(--radius-pill);
      background: #dc2626;
      color: #ffffff;
      font-size: 0.6875rem;
      font-weight: 700;
      display: grid;
      place-items: center;
    }
    .notice-popover {
      position: absolute;
      inset-block-start: calc(100% + 0.5rem);
      inset-inline-end: 0;
      width: 20rem;
      max-width: calc(100vw - 2rem);
      background: var(--admin-surface);
      border: 1px solid var(--admin-border);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-md);
      padding: 0.75rem;
      z-index: 40;
    }
    .notice-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-block-end: 0.5rem;
      margin-block-end: 0.5rem;
      border-block-end: 1px solid var(--admin-border);
      font-size: 0.8125rem;
      font-weight: 700;
    }
    .notice-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
    }
    .notice-item {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.8125rem;
    }
    .notice-title {
      font-weight: 600;
      color: var(--admin-ink);
    }
    .notice-detail {
      color: var(--admin-muted);
      line-height: 1.35;
    }
    .profile {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding-inline-start: 0.5rem;
    }
    .avatar {
      position: relative;
      width: 2.375rem;
      height: 2.375rem;
      border-radius: var(--radius-pill);
      background: linear-gradient(135deg, var(--admin-primary), var(--admin-accent));
      color: #ffffff;
      font-size: 0.8125rem;
      font-weight: 700;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .avatar-dot {
      position: absolute;
      inset-block-end: 0;
      inset-inline-end: 0;
      width: 0.625rem;
      height: 0.625rem;
      border-radius: var(--radius-pill);
      border: 2px solid var(--admin-surface);
      background: #16a34a;
    }
    .avatar-dot.warn {
      background: #d97706;
    }
    .avatar-dot.danger {
      background: #dc2626;
    }
    .profile-meta {
      display: flex;
      flex-direction: column;
      line-height: 1.25;
    }
    .profile-name {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--admin-ink);
    }
    .profile-status {
      font-size: 0.75rem;
      color: var(--admin-muted);
    }
    @media (max-width: 64rem) {
      .topbar {
        padding-inline: 1rem;
      }
      .menu-btn {
        display: inline-flex;
      }
    }
    @media (max-width: 44rem) {
      .airport-pill,
      .profile-meta {
        display: none;
      }
      .page-title {
        font-size: 1.0625rem;
      }
      .right {
        gap: 0.5rem;
      }
      .dir-btn {
        padding-inline: 0.5rem;
        font-size: 0.75rem;
      }
      .profile {
        padding-inline-start: 0;
      }
    }
  `],
  template: `
    <header class="topbar">
      <div class="left">
        <button
          #mobileMenuBtn
          type="button"
          class="menu-btn"
          aria-label="Open navigation menu"
          [attr.aria-expanded]="mobileMenuOpen()"
          (click)="openMobileMenu.emit()"
        >
          <admin-icon name="menu" [size]="20" />
        </button>

        <h1 class="page-title">{{ pageTitle() }}</h1>
        <span class="airport-pill">AUH · Abu Dhabi</span>
      </div>

      <div class="right">
        <button
          type="button"
          class="dir-btn"
          [class.active]="direction() === 'rtl'"
          [attr.aria-pressed]="direction() === 'rtl'"
          [attr.aria-label]="direction() === 'ltr' ? 'Enable RTL layout preview (English copy)' : 'Disable RTL layout preview and return to LTR'"
          title="Layout direction preview only; UI copy remains in English"
          (click)="toggleDirection.emit()"
        >
          <admin-icon name="globe" [size]="15" />
          <span>{{ direction() === 'ltr' ? 'RTL Preview' : 'RTL Preview: On' }}</span>
        </button>

        <div class="notice-wrapper">
          <button
            type="button"
            class="icon-btn"
            aria-label="Operational notices"
            [attr.aria-expanded]="noticesOpen()"
            (click)="noticesOpen.set(!noticesOpen())"
          >
            <admin-icon name="bell" [size]="18" />
            <span class="notice-count" aria-hidden="true">{{ notices.length }}</span>
          </button>

          @if (noticesOpen()) {
            <div class="notice-popover" role="region" aria-label="Operational notices">
              <div class="notice-head">
                <span>Operational Notices</span>
                <admin-status-badge label="Mock" tone="info" />
              </div>
              <ul class="notice-list">
                @for (notice of notices; track notice.id) {
                  <li class="notice-item">
                    <span class="notice-title">{{ notice.title }}</span>
                    <span class="notice-detail">{{ notice.detail }}</span>
                  </li>
                }
              </ul>
            </div>
          }
        </div>

        <div class="profile" aria-live="polite">
          <div class="avatar" aria-hidden="true">
            {{ session.initials() }}
            <span
              class="avatar-dot"
              [class.warn]="session.status() === 'preview'"
              [class.danger]="session.status() === 'unavailable'"
            ></span>
          </div>
          <div class="profile-meta">
            <span class="profile-name">{{ session.displayName() }}</span>
            <span class="profile-status">{{ session.statusBadgeText() }}</span>
          </div>
        </div>
      </div>
    </header>
  `
})
export class TopNavComponent {
  readonly session = inject(StaffSessionService);
  readonly pageTitle = input.required<string>();
  readonly direction = input<'ltr' | 'rtl'>('ltr');
  readonly mobileMenuOpen = input<boolean>(false);

  readonly openMobileMenu = output<void>();
  readonly toggleDirection = output<void>();

  readonly mobileMenuBtn = viewChild<ElementRef<HTMLButtonElement>>('mobileMenuBtn');

  readonly noticesOpen = signal(false);
  readonly notices = MOCK_NOTICES;

  focusMobileMenuButton(): void {
    this.mobileMenuBtn()?.nativeElement.focus();
  }
}
