import { Component, DestroyRef, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Preferences } from '../preferences/preferences';
import { Session } from './session';

interface GoogleIdentity {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(node: HTMLElement, options: Record<string, string>): void;
}

let library: Promise<GoogleIdentity> | undefined;
function loadGoogle() {
  return (library ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => {
      const google = (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google;
      if (google?.accounts?.id) resolve(google.accounts.id);
      else reject();
    };
    script.onerror = () => {
      library = undefined;
      reject();
    };
    document.head.append(script);
  }));
}

@Component({
  selector: 'app-google-button',
  template: `
    @if (available()) {
      <p>{{ p.t(link() ? 'Link your Google account' : 'Or') }}</p>
    }
    <div #button [hidden]="busy()"></div>
    @if (message()) {
      <p role="status">{{ p.t(message()) }}</p>
    }
  `,
  styles: `
    div {
      display: flex;
      justify-content: center;
    }
    p {
      text-align: center;
      font-size: 0.86rem;
    }
  `,
})
export class GoogleButton {
  role = input<'OWNER' | 'CUSTOMER'>();
  link = input(false);
  button = viewChild.required<ElementRef<HTMLElement>>('button');
  p = inject(Preferences);
  available = signal(false);
  busy = signal(false);
  message = signal('');
  private session = inject(Session);
  private router = inject(Router);
  private destroy = inject(DestroyRef);
  private http = inject(HttpClient);

  ngOnInit() {
    this.http
      .get<{ clientId: string | null }>(environment.apiBaseUrl + '/auth/google/config')
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: async ({ clientId }) => {
          if (!clientId) return;
          try {
            const google = await loadGoogle();
            if (this.destroy.destroyed) return;
            this.available.set(true);
            google.initialize({
              client_id: clientId,
              callback: ({ credential }) => this.submit(credential),
            });
            google.renderButton(this.button().nativeElement, {
              type: 'standard',
              size: 'large',
              text: 'continue_with',
              locale: this.p.language(),
            });
          } catch {
            this.message.set('Google sign-in is unavailable.');
          }
        },
        error: () => this.message.set('Google sign-in is unavailable.'),
      });
  }

  private submit(credential: string) {
    if (this.destroy.destroyed || this.busy()) return;
    this.busy.set(true);
    this.message.set('Please wait…');
    this.session
      .google(credential, this.role(), this.link())
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          if (this.link()) {
            this.message.set('Google account linked.');
            this.available.set(false);
          } else void this.router.navigateByUrl('/account', { replaceUrl: true });
        },
        error: (err) => {
          this.busy.set(false);
          if (err.status === 409)
            this.message.set('Sign in with your password and link Google in My account.');
          else if (err.status === 400)
            this.message.set(
              this.link()
                ? 'Choose the same email as your Mawed account.'
                : 'Create an account first and select your account type.',
            );
          else
            this.message.set('Google sign-in failed. Use a verified Gmail or Workspace account.');
        },
      });
  }
}
