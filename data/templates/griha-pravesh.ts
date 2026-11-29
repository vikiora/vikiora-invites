import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'griha-pravesh',
  name: 'Griha Pravesh',
  occasion: 'housewarming',
  blurb: 'Warm sandalwood, marigold and gold. Carved wooden doors open to welcome guests to your new home.',
  theme: {
    bg: '#fdf6ea', bg2: '#f6e4c4', paper: '#fffcf6', ink: '#42200c', muted: '#855f42',
    accent: '#c45b1a', accent2: '#7a2f0e', gold: '#c28b2c',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'doors', gateBg: 'radial-gradient(circle at 50% 40%,#ffd88c 0%,#b8691e 50%,#5a250b 100%)',
    petals: { shape: 'petal', colors: ['#ff9f1c', '#ffd166', '#e06d1f', '#fff1cc'] },
  },
  sample: {
    occasion: 'housewarming', template: 'griha-pravesh', language: 'en',
    names: ['The Sharma Family'],
    hostLine: 'joyfully invites you to the Griha Pravesh & Home Inauguration of our new residence',
    dateTime: '2027-04-18T10:30:00+05:30',
    venue: { name: 'Villa 14, Palm Meadows', address: 'Whitefield, Bengaluru, Karnataka 560066', mapQuery: 'Palm Meadows Whitefield Bengaluru' },
    events: [
      { name: 'Griha Pravesh Pooja', when: 'Sun, 18 Apr, 10:30 AM', where: 'Villa 14, Palm Meadows', dressCode: 'Traditional festive' },
      { name: 'Celebration Lunch', when: 'Sun, 18 Apr, 1:00 PM', where: 'Courtyard Lawn, Villa 14', dressCode: 'Comfortable ethnic' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With warmth and gratitude, Rajesh, Sunita & family',
    hashtag: '#SharmaNewHome',
  },
};
export default template;
