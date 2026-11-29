import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'festive-gathering',
  name: 'Festive Celebration',
  occasion: 'celebration',
  blurb: 'Warm saffron, royal teal and gold for naming ceremonies, poojas, retirements and family milestones.',
  theme: {
    bg: '#fdf6ee', bg2: '#f4e3cc', paper: '#fffdf8', ink: '#1d3238', muted: '#5c6f75',
    accent: '#d4741a', accent2: '#184b59', gold: '#c7963b',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'curtain', gateBg: 'linear-gradient(160deg,#1f5c6b,#123540)',
    petals: { shape: 'sparkle', colors: ['#f2b84b', '#ffd88a', '#6eb8c4', '#fff1d1'] },
  },
  sample: {
    occasion: 'celebration', template: 'festive-gathering', language: 'en',
    names: ['Baby Reyansh'],
    hostLine: 'Join us for the Naming Ceremony & family celebration',
    dateTime: '2027-06-12T11:00:00+05:30',
    venue: { name: 'Lotus Courtyard Hall', address: 'Koramangala, Bengaluru, Karnataka 560034', mapQuery: 'Koramangala Bengaluru' },
    events: [
      { name: 'Naming Ceremony & Lunch', when: 'Sat, 12 Jun, 11:00 AM', where: 'Lotus Courtyard Hall', dressCode: 'Bright festive attire' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With blessings and joy, Neha & Rohit',
    hashtag: '#WelcomeReyansh',
  },
};
export default template;
