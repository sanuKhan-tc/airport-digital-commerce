import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { STAFF_NAV_SECTIONS, type NavSection } from '../../../core/navigation.config';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'admin-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
    }
    .backdrop {
      display: none;
    }
    .sidebar {
      position: sticky;
      inset-block-start: 0;
      height: 100vh;
      width: var(--sidebar-width);
      background: var(--admin-surface);
      border-inline-end: 1px solid var(--admin-border);
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      transition: width var(--transition-fast);
      z-index: 40;
    }
    .sidebar.collapsed {
      width: var(--sidebar-collapsed-width);
    }
    .brand-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.625rem;
      padding-block: 1.125rem;
      padding-inline: 1.125rem 0.875rem;
      min-height: var(--topbar-height);
    }
    .brand-link {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      text-decoration: none;
      color: var(--admin-ink);
      min-width: 0;
    }
    .brand-emblem {
      width: 2rem;
      height: 2rem;
      border-radius: var(--radius-md);
      background: linear-gradient(135deg, var(--admin-primary), var(--admin-accent));
      color: #ffffff;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      box-shadow: var(--shadow-primary);
    }
    .brand-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .brand-title {
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.2;
      color: var(--admin-ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .brand-sub {
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--admin-muted);
    }
    .collapse-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--admin-muted);
      cursor: pointer;
      flex-shrink: 0;
    }
    .collapse-btn:hover {
      background: var(--admin-surface-subtle);
      color: var(--admin-ink);
    }
    .mobile-close-btn {
      display: none;
    }
    .nav-body {
      flex: 1 1 auto;
      padding-block: 0.25rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .nav-section {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }
    .section-label {
      margin: 0;
      padding-inline: 1.5rem;
      padding-block: 0.25rem;
      font-size: 0.6875rem;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--admin-muted);
    }
    .nav-list {
      list-style: none;
      margin: 0;
      padding: 0 0.875rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .nav-link {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0.5625rem 0.875rem;
      border-radius: var(--radius-sm);
      color: var(--admin-muted);
      text-decoration: none;
      font-size: 0.9375rem;
      font-weight: 500;
      line-height: 1.4;
      transition: background-color var(--transition-fast), color var(--transition-fast);
    }
    .nav-link:hover {
      background: var(--admin-surface-hover);
      color: var(--admin-ink);
    }
    .nav-link.active {
      background: var(--admin-surface-subtle);
      color: var(--admin-ink);
      font-weight: 600;
    }
    .nav-link.active admin-icon {
      color: var(--admin-primary);
    }
    .sidebar.collapsed .brand-text,
    .sidebar.collapsed .section-label,
    .sidebar.collapsed .nav-label {
      display: none;
    }
    .sidebar.collapsed .brand-bar {
      justify-content: center;
      padding-inline: 0.5rem;
      flex-direction: column;
      gap: 0.5rem;
    }
    .sidebar.collapsed .nav-list {
      padding-inline: 0.625rem;
    }
    .sidebar.collapsed .nav-link {
      justify-content: center;
      padding-inline: 0.5rem;
    }
    .sidebar-footer {
      margin-block-start: auto;
      padding: 1rem 1.25rem;
      border-block-start: 1px solid var(--admin-border);
      font-size: 0.75rem;
      color: var(--admin-muted);
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .sidebar.collapsed .sidebar-footer span {
      display: none;
    }
    .sidebar.collapsed .sidebar-footer {
      justify-content: center;
      padding-inline: 0.5rem;
    }
    @media (max-width: 64rem) {
      .backdrop.open {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(24, 33, 43, 0.42);
        z-index: 45;
      }
      .sidebar {
        position: fixed;
        inset-block: 0;
        inset-inline-start: 0;
        width: var(--sidebar-width);
        transform: translateX(-100%);
        transition: transform 200ms ease;
        z-index: 50;
        box-shadow: var(--shadow-md);
      }
      :host-context([dir='rtl']) .sidebar:not(.mobile-open) {
        transform: translateX(100%);
      }
      .sidebar.mobile-open,
      :host-context([dir='rtl']) .sidebar.mobile-open {
        transform: translateX(0);
      }
      .collapse-btn {
        display: none;
      }
      .mobile-close-btn {
        display: inline-flex;
      }
    }
  `],
  template: `
    <div
      class="backdrop"
      [class.open]="mobileOpen()"
      aria-hidden="true"
      (click)="closeMobile.emit()"
    ></div>

    <aside
      #sidebarAside
      class="sidebar"
      [class.collapsed]="collapsed()"
      [class.mobile-open]="mobileOpen()"
      [attr.inert]="drawerInert() ? '' : null"
      [attr.aria-hidden]="drawerInert() ? 'true' : null"
      [attr.role]="isMobileViewport() && mobileOpen() ? 'dialog' : null"
      [attr.aria-modal]="isMobileViewport() && mobileOpen() ? 'true' : null"
      aria-label="Primary staff sidebar"
      (keydown.tab)="onTabKey($event)"
    >
      <div class="brand-bar">
        <a routerLink="/" class="brand-link" (click)="closeMobile.emit()">
          <span class="brand-emblem" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2L4 7v10l8 5 8-5V7l-8-5z" />
              <path d="M8 12h8" />
              <path d="M12 8l4 4-4 4" />
            </svg>
          </span>
          <span class="brand-text">
            <span class="brand-title">AUH Commerce</span>
            <span class="brand-sub">Staff Portal</span>
          </span>
        </a>

        <button
          type="button"
          class="collapse-btn"
          [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
          [attr.aria-expanded]="!collapsed()"
          (click)="toggleCollapse.emit()"
        >
          <admin-icon [name]="collapsed() ? 'expand' : 'collapse'" [size]="18" />
        </button>

        <button
          #mobileCloseBtn
          type="button"
          class="collapse-btn mobile-close-btn"
          aria-label="Close navigation menu"
          (click)="closeMobile.emit()"
        >
          <admin-icon name="close" [size]="18" />
        </button>
      </div>

      <nav class="nav-body" aria-label="Staff navigation">
        @for (section of sections(); track section.id) {
          <div class="nav-section">
            <p class="section-label">{{ section.label }}</p>
            <ul class="nav-list">
              @for (item of section.items; track item.route) {
                <li>
                  <a
                    class="nav-link"
                    [routerLink]="item.route"
                    [routerLinkActiveOptions]="{ exact: !!item.exact }"
                    routerLinkActive="active"
                    ariaCurrentWhenActive="page"
                    [attr.title]="collapsed() ? item.label : null"
                    (click)="closeMobile.emit()"
                  >
                    <admin-icon [name]="item.icon" [size]="20" />
                    <span class="nav-label">{{ item.label }}</span>
                  </a>
                </li>
              }
            </ul>
          </div>
        }
      </nav>

      <div class="sidebar-footer">
        <admin-icon name="shield" [size]="16" />
        <span>WordPress capability boundary</span>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  readonly sections = input<readonly NavSection[]>(STAFF_NAV_SECTIONS);
  readonly collapsed = input<boolean>(false);
  readonly mobileOpen = input<boolean>(false);
  readonly isMobileViewport = input<boolean>(false);

  readonly toggleCollapse = output<void>();
  readonly closeMobile = output<void>();

  readonly sidebarAside = viewChild<ElementRef<HTMLElement>>('sidebarAside');
  readonly mobileCloseBtn = viewChild<ElementRef<HTMLButtonElement>>('mobileCloseBtn');

  readonly drawerInert = computed(() => this.isMobileViewport() && !this.mobileOpen());

  constructor() {
    effect(() => {
      if (this.isMobileViewport() && this.mobileOpen()) {
        queueMicrotask(() => this.mobileCloseBtn()?.nativeElement.focus());
      }
    });
  }

  onTabKey(event: Event): void {
    if (!this.isMobileViewport() || !this.mobileOpen()) return;
    const aside = this.sidebarAside()?.nativeElement;
    if (!aside) return;

    const keyboardEvent = event as KeyboardEvent;
    const focusables = Array.from(
      aside.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => el.offsetParent !== null);

    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (keyboardEvent.shiftKey) {
      if (!active || active === first || !aside.contains(active)) {
        keyboardEvent.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !aside.contains(active)) {
      keyboardEvent.preventDefault();
      first.focus();
    }
  }
}
