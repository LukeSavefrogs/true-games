import { describe, expect, it } from 'vitest';
import {
  equippedAvatar,
  favoritePayload,
  lenient,
  leaderboardPayload,
  loginBody,
  parse,
  payload,
  recordsPayload,
  registerBody,
  searchPayload,
  soloPayload,
  subscribePayload,
  tokenBody,
} from './schemas';

const TOKEN = 'a'.repeat(43);

describe('account bodies', () => {
  it('cleans a registration', () => {
    const r = parse(registerBody, {
      username: ' Anna_1 ',
      email: ' Anna@Example.COM ',
      password: 'secret123',
      lang: 'en',
    });
    expect(r).toEqual({
      ok: true,
      data: { username: 'Anna_1', email: 'anna@example.com', password: 'secret123', lang: 'en' },
    });
  });

  it('refuses a registration with the first problem, in field order', () => {
    const error = (body: unknown) => {
      const r = parse(registerBody, body);
      return r.ok ? null : r.error;
    };
    expect(error({})).toBe('Il nome utente deve avere 3-20 caratteri tra lettere, numeri e _');
    expect(error(['x'])).toBe('Il nome utente deve avere 3-20 caratteri tra lettere, numeri e _');
    expect(error({ username: 'a b c', email: 'x', password: '' })).toBe(
      'Il nome utente deve avere 3-20 caratteri tra lettere, numeri e _',
    );
    expect(error({ username: 'anna', email: 'anna@', password: 'secret123' })).toBe('Email non valida');
    expect(error({ username: 'anna', email: `${'a'.repeat(250)}@x.it`, password: 'secret123' })).toBe(
      'Email non valida',
    );
    expect(error({ username: 'anna', email: 'a@b.it', password: 7 })).toBe('La password deve avere almeno 8 caratteri');
    expect(error({ username: 'anna', email: 'a@b.it', password: 'x'.repeat(201) })).toBe('Password troppo lunga');
  });

  it('leaves an unknown language unset', () => {
    const r = parse(registerBody, { username: 'anna', email: 'a@b.it', password: 'secret123', lang: 'de' });
    expect(r.ok && r.data.lang).toBeNull();
  });

  it('uses the fallback message where the schema has none', () => {
    expect(parse(loginBody, { login: '  ', password: 'x' }, 'Inserisci')).toEqual({ ok: false, error: 'Inserisci' });
    expect(parse(loginBody, { login: ' anna ', password: 'x' })).toEqual({
      ok: true,
      data: { login: 'anna', password: 'x' },
    });
  });

  it('accepts only emailed tokens', () => {
    expect(parse(tokenBody, { token: TOKEN }).ok).toBe(true);
    expect(parse(tokenBody, { token: `${TOKEN}=` }).ok).toBe(false);
    expect(parse(tokenBody, { token: 42 }).ok).toBe(false);
  });

  it('equips an item id or nothing', () => {
    expect(equippedAvatar.safeParse(null).success).toBe(true);
    expect(equippedAvatar.safeParse('cat').success).toBe(true);
    expect(equippedAvatar.safeParse(undefined).success).toBe(false);
    expect(equippedAvatar.safeParse(3).success).toBe(false);
  });
});

describe('socket payloads', () => {
  it('reads lenient payloads with defaults', () => {
    expect(lenient(leaderboardPayload, undefined)).toEqual({ gameId: null, friends: false });
    expect(lenient(leaderboardPayload, { gameId: 4, friends: 'yes' })).toEqual({ gameId: null, friends: false });
    expect(lenient(leaderboardPayload, { gameId: 'tictactoe', friends: true })).toEqual({
      gameId: 'tictactoe',
      friends: true,
    });
    expect(lenient(searchPayload, { query: 'x'.repeat(30) }).query).toHaveLength(20);
    expect(lenient(searchPayload, null).query).toBe('');
  });

  it('refuses invalid payloads', () => {
    expect(payload(favoritePayload, { gameId: 'tictactoe', favorite: true })).toEqual({
      gameId: 'tictactoe',
      favorite: true,
    });
    expect(payload(favoritePayload, { gameId: 'nope', favorite: true })).toBeNull();
    expect(payload(favoritePayload, { gameId: 'tictactoe', favorite: 1 })).toBeNull();
    expect(payload(recordsPayload, { gameId: 'sudoku' })).toEqual({ gameId: 'sudoku', level: null, friends: false });
    expect(payload(recordsPayload, { gameId: 'tictactoe' })).toBeNull();
    expect(payload(soloPayload, { results: [] })).toBeNull();
    expect(payload(soloPayload, { results: Array(51).fill({}) })).toBeNull();
  });

  it('keeps only known push services and the two keys', () => {
    const keys = { p256dh: 'k', auth: 'a', extra: 'x' };
    expect(payload(subscribePayload, { subscription: { endpoint: 'https://fcm.googleapis.com/x', keys } })).toEqual({
      subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'k', auth: 'a' } },
    });
    expect(payload(subscribePayload, { subscription: { endpoint: 'https://evil.example/x', keys } })).toBeNull();
    expect(
      payload(subscribePayload, { subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { auth: 'a' } } }),
    ).toBeNull();
  });
});
