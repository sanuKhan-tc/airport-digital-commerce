import { Component, OnInit, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { getStaffIdentity } from './staff-session';

@Component({
  selector: 'airport-admin',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="layout">
      <aside class="sidebar">
        <div class="brand">Airport Commerce</div>
        <nav aria-label="Staff navigation">
          <a routerLink="/" [routerLinkActiveOptions]="{ exact: true }" routerLinkActive="active" ariaCurrentWhenActive="page">Dashboard</a>
          <a routerLink="/management/user" routerLinkActive="active" ariaCurrentWhenActive="page">Staff users</a>
        </nav>
      </aside>
      <main class="content">
        <header>Staff workspace <span aria-live="polite">{{ sessionLabel() }}</span></header>
        <router-outlet />
      </main>
    </div>`
})
export class AppComponent implements OnInit {
  readonly sessionLabel = signal('');

  ngOnInit(): void {
    if (!document.querySelector('airport-admin')?.hasAttribute('data-session-url')) {
      this.sessionLabel.set(' · Local preview');
      return;
    }
    getStaffIdentity()
      .then((identity) => this.sessionLabel.set(' · ' + identity.displayName))
      .catch(() => this.sessionLabel.set(' · Session unavailable. Sign in again.'));
  }
}
