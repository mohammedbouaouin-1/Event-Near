import { chromium } from './browser/node_modules/playwright/index.mjs';
import { mkdir, writeFile } from 'node:fs/promises';

const site = 'http://localhost:4200';
const api = 'http://localhost:8081/api/v1';
const reports = [];
const errors = [];
const out = 'recette';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });

async function apiGet(path, token) {
  const response = await fetch(api + path, {
    headers: token ? { Authorization: 'Bearer ' + token } : {}
  });
  if (!response.ok) throw new Error(path + ': HTTP ' + response.status);
  return response.json();
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function settle(page) {
  await page.locator('main h1').first().waitFor({ timeout: 15000 });
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.evaluate(async () => {
    await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  });
}

async function capture(page, name) {
  await settle(page);
  const layout = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    title: document.querySelector('main h1')?.textContent?.trim(),
    brokenImages: Array.from(document.querySelectorAll('main img'))
      .filter(i => i.complete && !i.naturalWidth).map(i => i.getAttribute('src')),
    overflow: Array.from(document.querySelectorAll('main *'))
      .filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.right > innerWidth + 2 &&
          !e.closest('.table-wrap, .gallery-stage, .tabs-bar, .lightbox');
      }).slice(0, 8).map(e => e.tagName + '.' + (typeof e.className === 'string' ? e.className : ''))
  }));
  reports.push({ name, ...layout });
  console.log('ECRAN ' + JSON.stringify({ name, ...layout }));
  await page.screenshot({ path: out + '/' + name + '.png', fullPage: true, animations: 'disabled' });
  if (layout.scrollWidth > layout.width + 2) errors.push(name + ': débordement horizontal');
  if (layout.brokenImages.length) errors.push(name + ': images cassées');
}

async function visit(page, path, name) {
  await page.goto(site + path, { waitUntil: 'domcontentloaded' });
  await capture(page, name);
}

async function login(page, email, password, route) {
  await page.goto(site + '/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.waitForURL('**/' + route, { timeout: 15000 });
  const token = await page.evaluate(() => localStorage.getItem('eventnear_token'));
  check(token, 'Session absente après connexion ' + route);
  return token;
}

try {
  const pros = await apiGet('/professionals/search');
  check(pros.length > 0, 'Catalogue de démonstration vide');
  console.log('CATALOGUE ' + pros.length + ' prestataires');
  for (const width of [1440, 768, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(width + ': ' + e.message));
    page.on('response', r => {
      if (r.url().startsWith(api) && r.status() >= 500) errors.push('HTTP ' + r.status() + ': ' + r.url());
    });
    const suffix = '-' + width;
    await visit(page, '/', 'accueil' + suffix);
    await page.locator('main').getByRole('link', { name: 'Trouver un prestataire', exact: true }).first().click();
    await page.waitForURL('**/explore');
    await capture(page, 'catalogue' + suffix);
    await page.locator('#query').fill('zzzz-introuvable-123');
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    await page.getByText('Aucune adresse trouvée.').waitFor();
    await page.getByRole('button', { name: 'Voir toutes les adresses' }).click();
    await page.locator('app-pro-card').first().waitFor();
    await visit(page, '/professionals/' + pros[0].id, 'fiche' + suffix);
    await visit(page, '/devenir-prestataire', 'devenir-prestataire' + suffix);
    await visit(page, '/register', 'inscription' + suffix);
    await visit(page, '/forgot-password', 'recuperation' + suffix);
    await visit(page, '/login', 'connexion' + suffix);

    if (width === 390) {
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
      await page.locator('#mobile-nav').waitFor();
      await capture(page, 'menu-mobile' + suffix);
      await page.getByRole('button', { name: 'Fermer le menu' }).click();
    }
    await page.getByRole('button', { name: 'Passer en mode sombre' }).click();
    await capture(page, 'connexion-sombre' + suffix);
    await page.getByRole('button', { name: 'Passer en mode clair' }).click();

    const orgToken = await login(page, 'organisateur.demo@eventnear.ma', 'Demo1234!', 'organizer');
    await capture(page, 'organisateur' + suffix);
    const events = await apiGet('/events', orgToken);
    check(events.length > 0, 'Aucun événement de démonstration');
    await visit(page, '/organizer/events/' + events[0].id + '/planner', 'planificateur' + suffix);
    await visit(page, '/profile', 'compte' + suffix);
    await page.goto(site + '/organizer');
    await page.getByRole('tab', { name: /Nouvel événement/ }).click();
    await page.locator('#ev-title').waitFor();
    await capture(page, 'nouvel-evenement' + suffix);
    await page.evaluate(() => localStorage.clear());

    await login(page, 'dj.atlas@demo.eventnear.ma', 'Demo1234!', 'pro');
    await capture(page, 'professionnel' + suffix);
    for (const [label, name] of [['Prestations','prestations'], ['Disponibilités','disponibilites'], ['Demandes','demandes'], ['Réservations','reservations'], ['Avis','avis']]) {
      await page.getByRole('tab', { name: new RegExp(label) }).click();
      await capture(page, name + suffix);
    }
    await page.evaluate(() => localStorage.clear());

    await login(page, 'admin@eventnear.ma', 'Admin1234!', 'admin');
    await capture(page, 'admin' + suffix);
    for (const [label, name] of [['Professionnels','admin-professionnels'], ['Référentiels','admin-referentiels'], ['Avis & Utilisateurs','admin-avis']]) {
      await page.getByRole('tab', { name: new RegExp(label) }).click();
      await capture(page, name + suffix);
    }
    await context.close();
  }
} catch (error) {
  errors.push(error.message);
} finally {
  await browser.close();
  await writeFile(out + '/rapport.json', JSON.stringify({ reports, errors }, null, 2));
  console.log('BILAN ' + JSON.stringify({ screens: reports.length, errors }));
  if (errors.length) process.exitCode = 1;
}
