import { describe, expect, it } from 'vitest';
import { resetMail, welcomeMail } from './mail';

const site = 'https://truesave.example';

describe('email templates', () => {
  it('renders every email in every language', () => {
    for (const lang of ['it', 'en', 'es'] as const) {
      const mails = [
        resetMail('a@example.com', 'Anna', `${site}/reset-password#tok`, site, 30, lang),
        welcomeMail('a@example.com', 'Anna', site, lang, { link: `${site}/verify-email#tok`, days: 7 }),
        welcomeMail('a@example.com', 'Anna', site, lang, { link: `${site}/verify-email#tok`, days: 7 }, true),
      ];
      for (const m of mails) {
        expect(m.subject).toBeTruthy();
        expect(m.html).toContain(`<html lang="${lang}">`);
        expect(m.html).toContain('#tok"');
        expect(m.text).toContain('#tok');
        expect(m.html + m.text).not.toMatch(/\{\{|\}\}/);
      }
    }
  });

  it('fills the placeholders', () => {
    const m = resetMail('a@example.com', 'Anna', `${site}/reset-password#tok`, site, 30, 'it');
    expect(m.text).toContain('Ciao Anna,');
    expect(m.text).toContain('30 minuti');
    expect(m.text).toContain('truesave.example');
  });

  it('escapes names in the HTML only', () => {
    const m = welcomeMail('a@example.com', '<b>x</b>', site, null, { link: `${site}/verify-email#tok`, days: 7 });
    expect(m.html).not.toContain('<b>x</b>');
    expect(m.html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(m.text).toContain('<b>x</b>');
  });
});
