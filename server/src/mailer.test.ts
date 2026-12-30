import { afterEach, describe, expect, it, vi } from 'vitest';
import { configure, smtpUrl } from './mailer';

describe('mail provider', () => {
  it('only logs by default', () => {
    expect(configure({})).not.toHaveProperty('problem');
    expect(configure({}).name).toBe('log');
  });

  it('uses the chosen provider when its settings are there', () => {
    for (const name of ['brevo', 'resend', 'mailjet', 'sendgrid', 'postmark']) {
      const p = configure({ MAIL_PROVIDER: name, MAIL_FROM: 'a@example.com', MAIL_KEY: 'k' });
      expect(p.name).toBe(name);
      expect(p).not.toHaveProperty('problem');
    }
    expect(configure({ MAIL_PROVIDER: ' Brevo ', MAIL_FROM: 'a@example.com', MAIL_KEY: 'k' }).name).toBe('brevo');
    expect(
      configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com', MAIL_URL: 'smtp://localhost:1025' }).name,
    ).toBe('smtp');
  });

  it('falls back to logging when a setting is missing', () => {
    expect(configure({ MAIL_PROVIDER: 'nope' }).problem).toMatch(/unknown MAIL_PROVIDER/);
    expect(configure({ MAIL_PROVIDER: 'brevo', MAIL_KEY: 'k' }).problem).toMatch(/MAIL_FROM/);
    expect(configure({ MAIL_PROVIDER: 'brevo', MAIL_FROM: 'a@example.com' }).problem).toMatch(/MAIL_KEY/);
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com' }).problem).toMatch(/MAIL_URL/);
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com' }).name).toBe('log');
    expect(configure({ MAIL_PROVIDER: 'http', MAIL_FROM: 'a@example.com' }).problem).toMatch(/MAIL_URL/);
    expect(configure({ MAIL_PROVIDER: 'http', MAIL_FROM: 'a@example.com', MAIL_URL: 'ftp://x' }).problem).toMatch(
      /MAIL_URL/,
    );
  });

  it('takes the SMTP credentials from MAIL_KEY', () => {
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com', MAIL_URL: 'https://x' }).problem).toMatch(
      /MAIL_URL/,
    );
    expect(configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com', MAIL_URL: 'smtp://[h]' }).problem).toMatch(
      /not a valid/,
    );
    expect(
      configure({ MAIL_PROVIDER: 'smtp', MAIL_FROM: 'a@example.com', MAIL_URL: 'smtp://h:99999', MAIL_KEY: 'u:p' })
        .problem,
    ).toMatch(/not a valid/);
    expect(smtpUrl('smtp://mailpit:1025')).toBe('smtp://mailpit:1025');
    expect(smtpUrl('smtps://smtp.example.com:465', 'me@example.com:p:w@/#')).toBe(
      'smtps://me%40example.com:p%3Aw%40%2F%23@smtp.example.com:465',
    );
  });

  describe('custom address', () => {
    afterEach(() => vi.unstubAllGlobals());
    const mail = { to: 'b@example.com', subject: 'Hi', text: 'text', html: '<p>html</p>' };
    const from = { email: 'a@example.com', name: 'TRUESAVE' };
    const env = { MAIL_PROVIDER: 'brevo', MAIL_FROM: from.email, MAIL_KEY: 'k' };

    it("uses the provider's own address by default", async () => {
      const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
        async () => new Response('{}', { status: 201 }),
      );
      vi.stubGlobal('fetch', fetch);
      await configure(env).send(mail, from);
      expect(fetch.mock.calls[0][0]).toBe('https://api.brevo.com/v3/smtp/email');
    });

    it('sends to MAIL_URL in the same format', async () => {
      const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
        async () => new Response('{}', { status: 201 }),
      );
      vi.stubGlobal('fetch', fetch);
      await configure({ ...env, MAIL_URL: 'https://proxy.example.com/brevo' }).send(mail, from);
      const [url, init] = fetch.mock.calls[0];
      expect(url).toBe('https://proxy.example.com/brevo');
      expect((init.headers as Record<string, string>)['api-key']).toBe('k');
      expect(JSON.parse(init.body as string)).toMatchObject({
        sender: from,
        subject: 'Hi',
        htmlContent: '<p>html</p>',
      });
    });

    it('rejects an address that is not http', () => {
      expect(configure({ ...env, MAIL_URL: 'ftp://x' }).problem).toMatch(/MAIL_URL/);
    });
  });

  describe('generic http', () => {
    afterEach(() => vi.unstubAllGlobals());
    const mail = { to: 'b@example.com', subject: 'Hi', text: 'text', html: '<p>html</p>' };
    const from = { email: 'a@example.com', name: 'TRUESAVE' };

    it('posts the email as JSON, with the key as Bearer token', async () => {
      const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
        async () => new Response('{}', { status: 200 }),
      );
      vi.stubGlobal('fetch', fetch);
      const p = configure({
        MAIL_PROVIDER: 'http',
        MAIL_FROM: from.email,
        MAIL_URL: 'https://mail.example.com/send',
        MAIL_KEY: 'k',
      });
      expect(p.name).toBe('http');
      await p.send(mail, from);
      const [url, init] = fetch.mock.calls[0];
      expect(url).toBe('https://mail.example.com/send');
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer k');
      expect(JSON.parse(init.body as string)).toEqual({ from, ...mail });
    });

    it('works without a key and reports errors', async () => {
      const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
        async () => new Response('nope', { status: 500 }),
      );
      vi.stubGlobal('fetch', fetch);
      const p = configure({ MAIL_PROVIDER: 'http', MAIL_FROM: from.email, MAIL_URL: 'http://localhost:9000' });
      await expect(p.send(mail, from)).rejects.toThrow(/500/);
      const [, init] = fetch.mock.calls[0];
      expect(init.headers).not.toHaveProperty('authorization');
    });
  });
});
