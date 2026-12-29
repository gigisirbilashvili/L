import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the result of the backend health check', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/health');
    request.flush({ status: 'ok' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Backend connected');
  });

  it('shows an unavailable backend', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/health');
    request.flush(null, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Backend unavailable');
  });
});
