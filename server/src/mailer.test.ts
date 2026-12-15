import { afterEach, describe, expect, it, vi } from 'vitest';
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
    expect(configure({ MAIL_PROVIDER: 'http', MAIL_FROM: 'a@example.com' }).problem).toMatch(/MAIL_API_URL/);
    expect(configure({ MAIL_PROVIDER: 'http', MAIL_FROM: 'a@example.com', MAIL_API_URL: 'ftp://x' }).problem).toMatch(/MAIL_API_URL/);
  });

  describe('generic http', () => {
    afterEach(() => vi.unstubAllGlobals());
    const mail = { to: 'b@example.com', subject: 'Hi', text: 'text', html: '<p>html</p>' };
    const from = { email: 'a@example.com', name: 'TRUESAVE' };

    it('posts the email as JSON, with the key as Bearer token', async () => {
      const fetch = vi.fn(async () => new Response('{}', { status: 200 }));
      vi.stubGlobal('fetch', fetch);
      const p = configure({ MAIL_PROVIDER: 'http', MAIL_FROM: from.email, MAIL_API_URL: 'https://mail.example.com/send', MAIL_API_KEY: 'k' });
      expect(p.name).toBe('http');
      await p.send(mail, from);
      const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://mail.example.com/send');
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer k');
      expect(JSON.parse(init.body as string)).toEqual({ from, ...mail });
    });

    it('works without a key and reports errors', async () => {
      const fetch = vi.fn(async () => new Response('nope', { status: 500 }));
      vi.stubGlobal('fetch', fetch);
      const p = configure({ MAIL_PROVIDER: 'http', MAIL_FROM: from.email, MAIL_API_URL: 'http://localhost:9000' });
      await expect(p.send(mail, from)).rejects.toThrow(/500/);
      const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(init.headers).not.toHaveProperty('authorization');
    });
  });
});
