import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'admin-not-found-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .not-found {
      padding: 3rem 1.5rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.875rem;
    }
    h2 {
      margin: 0;
      font-size: 1.5rem;
      color: var(--admin-ink);
    }
    p {
      margin: 0;
      color: var(--admin-muted);
      max-width: 28rem;
    }
  `],
  template: `
    <section class="surface-card not-found" aria-labelledby="not-found-heading">
      <h2 id="not-found-heading">Staff route not found</h2>
      <p>The requested staff workspace route does not exist under /app/staff/.</p>
      <a routerLink="/" class="btn btn-primary">Return to Dashboard</a>
    </section>
  `
})
export class NotFoundPageComponent {}
