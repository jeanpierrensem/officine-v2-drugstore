import { TestBed } from '@angular/core/testing';
import { HELICES, HelixParams, LoginBackdrop, helixGeometry, motionScale, parallaxOffset } from './login-backdrop';

const P: HelixParams = { cx: 100, y0: 0, dy: 10, pairs: 6, radius: 50, sphere: 10, twist: 0.5, speed: 1, tilt: 0, sway: 20, swayPeriod: 10, phase: 0, flow: 5, depth: 10, far: false, extra: false };

describe('parallaxOffset', () => {
  it('va de -1 (bord) à 1 (bord opposé), 0 au centre', () => {
    expect(parallaxOffset(0, 1000)).toBe(-1);
    expect(parallaxOffset(500, 1000)).toBe(0);
    expect(parallaxOffset(1000, 1000)).toBe(1);
  });

  it('borne les valeurs hors fenêtre et gère une taille nulle', () => {
    expect(parallaxOffset(-50, 1000)).toBe(-1);
    expect(parallaxOffset(2000, 1000)).toBe(1);
    expect(parallaxOffset(10, 0)).toBe(0);
  });
});

describe('helixGeometry', () => {
  it('produit deux sphères et un barreau par paire, plus une paire de marge à chaque extrémité', () => {
    const f = helixGeometry(P, 0);
    expect(f.spheres.length).toBe((P.pairs + 2) * 2);
    expect(f.rungs.length).toBe(P.pairs + 2);
    expect(f.spheres.filter((s) => s.strand === 'a').length).toBe(P.pairs + 2);
  });

  it('place les deux brins symétriquement de part et d\'autre de l\'axe', () => {
    const f = helixGeometry(P, 0);
    for (const r of f.rungs) {
      expect((r.x1 + r.x2) / 2).toBeCloseTo(P.cx, 6);
      expect(r.y1).toBe(r.y2);
    }
  });

  it('range les sphères de l\'arrière vers l\'avant et grossit celles du premier plan', () => {
    const f = helixGeometry(P, 0.3);
    const zs = f.spheres.map((s) => s.z);
    expect(zs).toEqual([...zs].sort((a, b) => a - b));
    const front = f.spheres[f.spheres.length - 1];
    const back = f.spheres[0];
    expect(front.r).toBeGreaterThan(back.r);
  });

  it('fait tourner l\'hélice avec le temps', () => {
    const a = helixGeometry(P, 0).pathA;
    expect(helixGeometry(P, 0.5).pathA).not.toBe(a);
    expect(helixGeometry(P, 0).pathA).toBe(a);
  });

  it('contraint les rayons dans [r·0,65 ; r·1,35] et la profondeur dans [-1 ; 1]', () => {
    for (const s of helixGeometry(P, 1.7).spheres) {
      expect(s.z).toBeGreaterThanOrEqual(-1);
      expect(s.z).toBeLessThanOrEqual(1);
      expect(s.r).toBeGreaterThanOrEqual(P.sphere * 0.65 - 1e-9);
      expect(s.r).toBeLessThanOrEqual(P.sphere * 1.35 + 1e-9);
    }
  });
});

describe('motionScale', () => {
  it('ralentit l\'animation sans la figer quand le système demande moins de mouvement', () => {
    expect(motionScale(false)).toBe(1);
    expect(motionScale(true)).toBeGreaterThan(0);
    expect(motionScale(true)).toBeLessThan(1);
  });
});

describe('mouvement cyclique', () => {
  it('le balancement revient exactement à son point de départ après un cycle', () => {
    const start = helixGeometry(P, 3);
    const later = helixGeometry(P, 3 + P.swayPeriod);
    expect(later.dx).toBeCloseTo(start.dx, 6);
    expect(later.dy).toBeCloseTo(start.dy, 6);
    expect(later.tilt).toBeCloseTo(start.tilt, 6);
  });

  it('reste dans l\'amplitude prévue', () => {
    for (let t = 0; t < 30; t += 0.7) {
      const f = helixGeometry(P, t);
      expect(Math.abs(f.dx)).toBeLessThanOrEqual(P.sway + 1e-9);
      expect(Math.abs(f.dy)).toBeLessThanOrEqual(P.sway * 0.5 + 1e-9);
      expect(Math.abs(f.tilt - P.tilt)).toBeLessThanOrEqual(4 + 1e-9);
    }
  });

  it('le glissement le long de l\'axe boucle sans à-coup (une paire plus loin, même image)', () => {
    const still: HelixParams = { ...P, speed: 0, sway: 0 };
    const loop = still.dy / still.flow; // durée pour avancer d'une paire
    const ys = (t: number) => helixGeometry(still, t).rungs.map((r) => Math.round(r.y1 * 1000) / 1000).sort((a, b) => a - b);
    const xs = (t: number) => helixGeometry(still, t).rungs.map((r) => Math.round(r.x1 * 1000) / 1000).sort((a, b) => a - b);
    expect(ys(loop)).toEqual(ys(0));
    expect(xs(loop)).toEqual(xs(0));
  });

  it('fait réellement avancer les sphères le long de l\'axe entre deux instants', () => {
    const still: HelixParams = { ...P, speed: 0, sway: 0 };
    const y0 = helixGeometry(still, 0).rungs[0].y1;
    const y1 = helixGeometry(still, 0.4).rungs[0].y1;
    expect(y1 - y0).toBeCloseTo(still.flow * 0.4, 6);
  });

  it('couvre toute la hauteur de la scène (aucune extrémité visible) pour les hélices du fond', () => {
    for (const h of HELICES) {
      const f = helixGeometry(h, 0);
      const ys = f.rungs.map((r) => r.y1);
      expect(Math.min(...ys)).toBeLessThanOrEqual(-h.sway - 30);
      expect(Math.max(...ys)).toBeGreaterThanOrEqual(700 + h.sway + 30);
    }
  });
});

describe('LoginBackdrop', () => {
  it('est purement décoratif et dessine toutes les sphères', () => {
    const fixture = TestBed.createComponent(LoginBackdrop);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    const expected = HELICES.reduce((n, h) => n + (h.pairs + 2) * 2, 0);
    expect(el.querySelectorAll('circle').length).toBe(expected);
  });

  it('suit la souris sans erreur', () => {
    const fixture = TestBed.createComponent(LoginBackdrop);
    fixture.detectChanges();
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 10 }));
    fixture.detectChanges();
    expect(fixture.nativeElement).toBeTruthy();
  });
});
