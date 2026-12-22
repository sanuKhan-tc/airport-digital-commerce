import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { StaffSessionService } from './core/staff-session.service';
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
    <a class="skip-link" href="#staff-main-content">Skip to main content</a>
    <div class="admin-shell" [attr.dir]="direction()">
      <admin-sidebar
        [collapsed]="sidebarCollapsed()"
        [mobileOpen]="mobileMenuOpen()"
        (toggleCollapse)="sidebarCollapsed.set(!sidebarCollapsed())"
        (closeMobile)="mobileMenuOpen.set(false)"
      />

      <div class="main-column">
        <admin-top-nav
          [pageTitle]="pageTitle()"
          [direction]="direction()"
          (openMobileMenu)="mobileMenuOpen.set(true)"
          (toggleDirection)="toggleDirection()"
        />

        <main id="staff-main-content" class="workspace-content" tabindex="-1">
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

  private navSub: Subscription | null = null;

  readonly sidebarCollapsed = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly direction = signal<'ltr' | 'rtl'>('ltr');
  readonly pageTitle = signal('Dashboard');

  ngOnInit(): void {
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
    this.pageTitle.set(typeof title === 'string' && title.length > 0 ? title : 'Dashboard');
  }
}
