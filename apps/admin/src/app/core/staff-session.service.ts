import { Injectable, computed, signal } from '@angular/core';
import { getStaffIdentity, type StaffIdentity } from '../staff-session';
import { StaffHttpError, readWordPressMountConfig } from './staff-http.client';

export type StaffSessionStatus = 'idle' | 'loading' | 'authenticated' | 'preview' | 'unavailable';

@Injectable({ providedIn: 'root' })
export class StaffSessionService {
  private readonly _status = signal<StaffSessionStatus>('idle');
  private readonly _identity = signal<StaffIdentity | null>(null);
  private readonly _errorMessage = signal<string | null>(null);

  readonly status = this._status.asReadonly();
  readonly identity = this._identity.asReadonly();
  readonly errorMessage = this._errorMessage.asReadonly();

  readonly displayName = computed(() => {
    const status = this._status();
    const identity = this._identity();
    if (status === 'authenticated' && identity) return identity.displayName;
    if (status === 'preview') return 'Local Preview Staff';
    if (status === 'loading') return 'Verifying session...';
    return 'Session unavailable';
  });

  readonly initials = computed(() => {
    const name = this.displayName().trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'ST';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  });

  readonly statusBadgeText = computed(() => {
    switch (this._status()) {
      case 'authenticated':
        return 'WP Session Active';
      case 'preview':
        return 'Local Preview';
      case 'loading':
        return 'Checking Session';
      case 'unavailable':
        return 'Session Unavailable';
      default:
        return 'Initializing';
    }
  });

  async loadSession(): Promise<void> {
    const config = readWordPressMountConfig();

    // Standalone local preview only when NO WordPress mount attributes exist.
    if (!config.isWordPressHost) {
      this._identity.set(null);
      this._errorMessage.set(null);
      this._status.set('preview');
      return;
    }

    // Fail closed if WordPress mount attributes are partial or incomplete.
    if (!config.sessionUrl || !config.restNonce) {
      this._identity.set(null);
      this._errorMessage.set(
        'WordPress staff session configuration is incomplete. Reload or sign in again.'
      );
      this._status.set('unavailable');
      return;
    }

    this._status.set('loading');
    this._errorMessage.set(null);

    try {
      const identity = await getStaffIdentity();
      this._identity.set(identity);
      this._status.set('authenticated');
    } catch (error: unknown) {
      this._identity.set(null);
      if (error instanceof StaffHttpError) {
        this._errorMessage.set(error.message);
      } else {
        this._errorMessage.set('WordPress staff session could not be verified. Sign in again.');
      }
      this._status.set('unavailable');
    }
  }
}
