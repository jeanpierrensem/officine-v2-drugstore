import { TestBed } from '@angular/core/testing';
import { DICT, I18nService, LANGUAGES } from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('traduit une clé selon la langue courante', () => {
    const i18n = TestBed.inject(I18nService);
    i18n.setLang('fr');
    expect(i18n.t('common.save')).toBe('Enregistrer');
    i18n.setLang('en');
    expect(i18n.t('common.save')).toBe('Save');
  });

  it('renvoie la clé elle-même si elle est inconnue', () => {
    expect(TestBed.inject(I18nService).t('cle.inexistante')).toBe('cle.inexistante');
  });

  it('met à jour <html lang> et mémorise le choix', () => {
    const i18n = TestBed.inject(I18nService);
    i18n.setLang('en');
    TestBed.tick();
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('officine.lang')).toBe('en');
  });

  it('propose le français et l\'anglais', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(['fr', 'en']);
  });
});

describe('dictionnaires', () => {
  const en = Object.keys(DICT.en).sort();
  const fr = Object.keys(DICT.fr).sort();

  it('ont exactement les mêmes clés en FR et en EN', () => {
    expect(en.filter((k) => !(k in DICT.fr))).toEqual([]);
    expect(fr.filter((k) => !(k in DICT.en))).toEqual([]);
  });

  it('n\'ont aucune traduction vide', () => {
    for (const lang of ['fr', 'en'] as const) {
      const empty = Object.entries(DICT[lang]).filter(([, v]) => !v.trim());
      expect(empty).toEqual([]);
    }
  });

  it('couvrent tous les statuts de bons internes, mouvements et états de paiement', () => {
    const keys = [
      ...['BROUILLON', 'ENVOYE', 'PARTIEL', 'TRAITE', 'ANNULE'].map((s) => `stock.status.${s}`),
      ...['ENTREE', 'SORTIE', 'AJUSTEMENT_INVENTAIRE', 'CORRECTION', 'TRANSFERT', 'RESERVATION', 'ANNULATION_RESERVATION', 'AUTRE'].map(
        (t) => `stock.type.${t}`,
      ),
      ...['A_ENCAISSER', 'PAYE', 'REMBOURSE'].map((s) => `sales.pay.${s}`),
      ...['NON', 'PARTIELLE', 'COMPLETE'].map((s) => `proc.status.${s}`),
    ];
    for (const k of keys) {
      expect(DICT.fr[k], k).toBeTruthy();
      expect(DICT.en[k], k).toBeTruthy();
    }
  });
});
