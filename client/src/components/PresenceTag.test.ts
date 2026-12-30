import { expect, test } from 'vitest';
import { byReach, invitable } from './PresenceTag';

test('friends away or reachable by notification come right after the online ones', () => {
  const friends = [
    { name: 'Anna', status: 'offline' },
    { name: 'Bea', status: 'playing' },
    { name: 'Paolo', status: 'offline', notifiable: true },
    { name: 'Marta', status: 'online' },
    { name: 'Zoe', status: 'away' },
    { name: 'Dario', status: 'offline', notifiable: true },
    { name: 'Carlo', status: 'online' },
  ] as const;
  expect([...friends].sort(byReach).map((f) => f.name)).toEqual([
    'Carlo',
    'Marta',
    'Zoe',
    'Dario',
    'Paolo',
    'Bea',
    'Anna',
  ]);
});

test('an unavailable friend cannot be invited, not even with a notification', () => {
  expect(invitable({ status: 'unavailable', notifiable: true })).toBe(false);
});

test('a friend who is away can be invited even without notifications', () => {
  expect(invitable({ status: 'away' })).toBe(true);
});
