import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ProfessionalSearchComponent } from './professional-search.component';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

describe('Catalogue des prestataires', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'explore', component: ProfessionalSearchComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { userRole: () => null } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function openCatalog(url = '/explore') {
    const harness = await RouterTestingHarness.create(url);
    http.expectOne(api + '/referentials/cities').flush([]);
    http.expectOne(api + '/referentials/categories').flush([]);
    return harness;
  }

  it('applique les filtres présents dans le lien partagé', async () => {
    const harness = await openCatalog('/explore?cityId=2&maxBudget=3000&sortBy=price_asc');
    const search = http.expectOne(req => req.url === api + '/professionals/search');
    expect(search.request.params.get('cityId')).toBe('2');
    expect(search.request.params.get('maxBudget')).toBe('3000');
    expect(search.request.params.get('sortBy')).toBe('price_asc');
    search.flush([]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Aucune adresse trouvée');
  });

  it('affiche un message si le serveur est indisponible', async () => {
    const harness = await openCatalog();
    http.expectOne(req => req.url === api + '/professionals/search')
      .flush({}, { status: 503, statusText: 'Unavailable' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Catalogue indisponible');
  });
});
