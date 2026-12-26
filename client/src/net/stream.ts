import { getGame, type RoomView } from '@veroplay/shared';

/** The room after a live change of its game (e.g. a line added to a drawing), which arrives without the rest. */
export function followRoom(room: RoomView, change: unknown): RoomView {
  const { follow } = getGame(room.gameId);
  if (!follow || room.state === null) return room;
  const state = follow(room.state, change);
  return state === room.state ? room : { ...room, state };
}
