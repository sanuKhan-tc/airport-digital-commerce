import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { AdminIconName } from '../../../core/navigation.config';

@Component({
  selector: 'admin-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      line-height: 0;
    }
    svg {
      display: block;
    }
  `],
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.85"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @switch (name()) {
        @case ('dashboard') {
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
        }
        @case ('orders') {
          <circle cx="9" cy="20" r="1.5" />
          <circle cx="18" cy="20" r="1.5" />
          <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 8H7" />
        }
        @case ('transactions') {
          <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
          <path d="M2.5 10h19" />
          <path d="M6.5 14.5h4" />
        }
        @case ('promotions') {
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <circle cx="7" cy="7" r="1.2" />
        }
        @case ('products') {
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
          <path d="M12 12l8-4.5" />
          <path d="M12 12v9" />
          <path d="M12 12L4 7.5" />
        }
        @case ('routes') {
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <path d="M8.5 18H13a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h4.5" />
        }
        @case ('schedules') {
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4" />
          <path d="M8 3v4" />
          <path d="M3 10h18" />
          <path d="M12 14v3l2 1" />
        }
        @case ('vehicles') {
          <rect x="4" y="5" width="16" height="12" rx="3" />
          <path d="M4 11h16" />
          <path d="M7 17v2" />
          <path d="M17 17v2" />
          <circle cx="8" cy="14" r="1" />
          <circle cx="16" cy="14" r="1" />
        }
        @case ('users') {
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        }
        @case ('bell') {
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
          <path d="M10.3 20a2 2 0 0 0 3.4 0" />
        }
        @case ('search') {
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        }
        @case ('menu') {
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h16" />
        }
        @case ('collapse') {
          <path d="M20 6H9" />
          <path d="M20 12h-7" />
          <path d="M20 18H9" />
          <path d="M7 9l-3 3 3 3" />
        }
        @case ('expand') {
          <path d="M4 6h11" />
          <path d="M4 12h7" />
          <path d="M4 18h11" />
          <path d="M17 9l3 3-3 3" />
        }
        @case ('chevron-down') {
          <path d="M6 9l6 6 6-6" />
        }
        @case ('chevron-left') {
          <path d="M15 6l-6 6 6 6" />
        }
        @case ('chevron-right') {
          <path d="M9 6l6 6-6 6" />
        }
        @case ('arrow-up') {
          <path d="M12 19V5" />
          <path d="M6 11l6-6 6 6" />
        }
        @case ('arrow-down') {
          <path d="M12 5v14" />
          <path d="M18 13l-6 6-6-6" />
        }
        @case ('filter') {
          <path d="M4 6h16l-6 7v5l-4 2v-7L4 6z" />
        }
        @case ('refresh') {
          <path d="M20 11a8 8 0 1 0 2 5.3" />
          <path d="M20 4v7h-7" />
        }
        @case ('close') {
          <path d="M18 6L6 18" />
          <path d="M6 6l12 12" />
        }
        @case ('globe') {
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        }
        @case ('alert') {
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <circle cx="12" cy="16.5" r="0.6" fill="currentColor" />
        }
        @case ('empty') {
          <rect x="4" y="5" width="16" height="14" rx="2" />
          <path d="M4 13h4l2 2h4l2-2h4" />
        }
        @case ('shield') {
          <path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z" />
          <path d="M9.5 12l1.8 1.8L15 10" />
        }
      }
    </svg>
  `
})
export class IconComponent {
  readonly name = input.required<AdminIconName>();
  readonly size = input<number>(20);
}
