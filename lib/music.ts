/**
 * Music tracks guests can hear after they tap the invitation.
 * Only use royalty-free or licensed music. Film songs can lead to copyright claims.
 * Put the mp3 files in /public/music and list them here, for example:
 *   { id: 'shehnai', name: 'Shehnai morning', file: '/music/shehnai.mp3' }
 */
export type Track = { id: string; name: string; file: string };
export const TRACKS: Track[] = [];
