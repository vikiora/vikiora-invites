import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'confetti-party',
  name: 'Confetti Party',
  occasion: 'birthday',
  blurb: 'Bright and playful. Tap the party popper and the confetti flies.',
  theme: {
    bg: '#fff4e0', bg2: '#ffe0ec', paper: '#ffffff', ink: '#2b2350', muted: '#6f6a8f',
    accent: '#ff5a8a', accent2: '#5b3fd0', gold: '#ffb400',
    display: '"Fredoka","Baloo 2","Noto Sans Devanagari",sans-serif',
    body: '"Poppins","Noto Sans Devanagari",Arial,sans-serif',
    gate: 'confetti', gateBg: 'linear-gradient(160deg,#5b3fd0,#ff5a8a)',
    petals: { shape: 'confetti', colors: ['#ff5a8a', '#ffb400', '#34c3a0', '#5b3fd0', '#4aa3ff'] },
  },
  sample: {
    occasion: 'birthday', template: 'confetti-party', language: 'en',
    names: ['Kabir'], age: 5,
    hostLine: 'Join us for cake, games and lots of fun',
    dateTime: '2027-01-17T16:00:00+05:30',
    venue: { name: 'Little Stars Play Hall', address: 'Indiranagar, Bengaluru, Karnataka 560038', mapQuery: 'Indiranagar Bengaluru' },
    events: [{ name: 'Birthday Party', when: 'Sun, 17 Jan, 4:00 PM', where: 'Little Stars Play Hall', dressCode: 'Come in your favourite colours' }],
    photos: [], video: null, music: null, closingLine: 'With love, Mom and Dad', hashtag: '#KabirTurns5',
  },
};
export default template;
