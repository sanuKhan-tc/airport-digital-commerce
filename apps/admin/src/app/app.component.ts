import { ChangeDetectionStrategy, Component, HostListener, Injector, OnDestroy, OnInit, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { StaffSessionService } from './core/staff-session.service';
import { ModalStateService } from './core/modal-state.service';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';
import { TopNavComponent } from './shared/components/top-nav/top-nav.component';

@Component({
  selector: 'airport-admin',
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, TopNavComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .admin-shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      background: var(--admin-bg);
    }
    .main-column {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .workspace-content {
      flex: 1 1 auto;
      width: 100%;
      max-width: 82rem;
      margin-inline: auto;
      padding: 1.5rem 1.75rem 2.5rem;
    }
    @media (max-width: 64rem) {
      .admin-shell {
        grid-template-columns: minmax(0, 1fr);
      }
      .workspace-content {
        padding: 1.25rem 1rem 2rem;
      }
    }
  `],
  template: `
    <a
      class="skip-link"
      href="#staff-main-content"
      [attr.inert]="chromeInert() ? '' : null"
      [attr.aria-hidden]="chromeInert() ? 'true' : null"
    >Skip to main content</a>
    <div class="admin-shell" [attr.dir]="direction()">
      <admin-sidebar
        [collapsed]="sidebarCollapsed()"
        [mobileOpen]="mobileMenuOpen()"
        [isMobileViewport]="isMobileViewport()"
        [attr.inert]="modalState.pageModalOpen() ? '' : null"
        [attr.aria-hidden]="modalState.pageModalOpen() ? 'true' : null"
        (toggleCollapse)="sidebarCollapsed.set(!sidebarCollapsed())"
        (closeMobile)="closeMobileMenu(true)"
      />

      <div
        class="main-column"
        [attr.inert]="backgroundInert() ? '' : null"
        [attr.aria-hidden]="backgroundInert() ? 'true' : null"
      >
        <admin-top-nav
          [pageTitle]="pageTitle()"
          [direction]="direction()"
          [mobileMenuOpen]="mobileMenuOpen()"
          [attr.inert]="modalState.pageModalOpen() ? '' : null"
          [attr.aria-hidden]="modalState.pageModalOpen() ? 'true' : null"
          (openMobileMenu)="openMobileMenu()"
          (toggleDirection)="toggleDirection()"
        />

        <main id="staff-main-content" class="workspace-content" tabindex="-1">
          <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {{ routeAnnouncement() }}
          </div>
          <router-outlet />
        </main>
      </div>
    </div>
  `
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly session = inject(StaffSessionService);
  readonly modalState = inject(ModalStateService);
  private readonly injector = inject(Injector);

  private navSub: Subscription | null = null;
  private mobileMediaQuery: MediaQueryList | null = null;
  private readonly handleViewportChange = (event: MediaQueryListEvent): void => {
    this.isMobileViewport.set(event.matches);
    if (!event.matches) {
      this.mobileMenuOpen.set(false);
    }
  };

  readonly topNav = viewChild(TopNavComponent);
  readonly sidebarCollapsed = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly isMobileViewport = signal(false);
  readonly backgroundInert = computed(() => this.isMobileViewport() && this.mobileMenuOpen());
  readonly chromeInert = computed(() => this.backgroundInert() || this.modalState.pageModalOpen());
  readonly direction = signal<'ltr' | 'rtl'>('ltr');
  readonly pageTitle = signal('Dashboard');
  readonly routeAnnouncement = signal('');

  ngOnInit(): void {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.mobileMediaQuery = window.matchMedia('(max-width: 64rem)');
      this.isMobileViewport.set(this.mobileMediaQuery.matches);
      this.mobileMediaQuery.addEventListener('change', this.handleViewportChange);
    }
    void this.session.loadSession();
    this.syncTitle();
    this.navSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => {
        this.mobileMenuOpen.set(false);
        this.syncTitle();
      });
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
    this.mobileMediaQuery?.removeEventListener('change', this.handleViewportChange);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.mobileMenuOpen()) {
      this.closeMobileMenu(true);
    }
  }

  openMobileMenu(): void {
    this.mobileMenuOpen.set(true);
  }

  closeMobileMenu(restoreFocus = false): void {
    if (!this.mobileMenuOpen()) return;
    this.mobileMenuOpen.set(false);
    if (restoreFocus && this.isMobileViewport()) {
      afterNextRender(() => this.topNav()?.focusMobileMenuButton(), { injector: this.injector });
    }
  }

  toggleDirection(): void {
    const next = this.direction() === 'ltr' ? 'rtl' : 'ltr';
    this.direction.set(next);
    document.documentElement.setAttribute('dir', next);
  }

  private syncTitle(): void {
    let route: ActivatedRoute | null = this.activatedRoute;
    while (route?.firstChild) {
      route = route.firstChild;
    }
    const title = route?.snapshot.data['title'];
    const resolved = typeof title === 'string' && title.length > 0 ? title : 'Dashboard';
    this.pageTitle.set(resolved);
    if (typeof document !== 'undefined') {
      document.title = `${resolved} · Airport Staff`;
    }
    this.routeAnnouncement.set(`Navigated to ${resolved}`);
  }
}
