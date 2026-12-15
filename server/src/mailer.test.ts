import { describe, expect, it } from 'vitest';
import { configure } from './mailer';

describe('mail provider', () => {
  it('only logs by default', () => {
    expect(configure({})).not.toHaveProperty('problem');
    expect(configure({}).name).toBe('log');
  });

  it('uses the chosen provider when its settings are there', () => {
    for (const name of ['brevo', 'resend', 'mailjet', 'sendgrid', 'postmark']) {
      const p = configure({ MAIL_PROVIDER: name, MAIL_FROM: 'a@example.com', MAIL_API_KEY: 'k' });
      expect(p.name).toBe(name);
      expect(p).not.toHaveProperty('problem');
    }
    expect(configure({ MAIL_PROVIDER: ' Brevo ', MAIL_FROM: 'a@example.com', MAIL_API_KEY: 'k' }).name).toBe('brevo');
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com', MAIL_SMTP_URL: 'smtp://localhost:1025' }).name).toBe('smtp');
  });

  it('falls back to logging when a setting is missing', () => {
    expect(configure({ MAIL_PROVIDER: 'nope' }).problem).toMatch(/unknown MAIL_PROVIDER/);
    expect(configure({ MAIL_PROVIDER: 'brevo', MAIL_API_KEY: 'k' }).problem).toMatch(/MAIL_FROM/);
    expect(configure({ MAIL_PROVIDER: 'brevo', MAIL_FROM: 'a@example.com' }).problem).toMatch(/MAIL_API_KEY/);
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com' }).problem).toMatch(/MAIL_SMTP_URL/);
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com' }).name).toBe('log');
  });
});
