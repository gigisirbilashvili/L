import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { HealthResponse } from '@lineate/contracts';
import { catchError, map, of } from 'rxjs';

@Component({
  selector: 'app-root',
  template: `
    <main>
      <h1>Lineate Checkout</h1>
      <p role="status">{{ backendStatus() }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly backendStatus = toSignal(
    inject(HttpClient).get<HealthResponse>('/api/health').pipe(
      map(({ status }) => status === 'ok' ? 'Backend connected' : 'Backend unavailable'),
      catchError(() => of('Backend unavailable')),
    ),
    { initialValue: 'Connecting to backend…' },
  );
}
