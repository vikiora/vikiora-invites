import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'ring-ceremony',
  name: 'Ring Ceremony',
  occasion: 'engagement',
  blurb: 'Champagne rose, deep plum and gold. A wax-sealed envelope opens to announce your engagement.',
  theme: {
    bg: '#faf1f4', bg2: '#f1dce4', paper: '#fffbfd', ink: '#3a1628', muted: '#7e596c',
    accent: '#9c2d5e', accent2: '#561534', gold: '#c79b4b',
    display: '"Playfair Display","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'envelope', gateBg: 'radial-gradient(circle at 50% 0%,#9c2d5e 0%,transparent 60%),#4e132f',
    petals: { shape: 'sparkle', colors: ['#f2b5cc', '#e8c47a', '#fff0f5', '#d97fa5'] },
  },
  sample: {
    occasion: 'engagement', template: 'ring-ceremony', language: 'en',
    names: ['Aryan', 'Mehek'],
    hostLine: 'invite you to celebrate their Engagement & Ring Ceremony',
    dateTime: '2027-01-30T19:00:00+05:30',
    venue: { name: 'The Taj West End', address: 'Race Course Road, Bengaluru, Karnataka 560001', mapQuery: 'Taj West End Bengaluru' },
    events: [
      { name: 'Ring Ceremony & Dinner', when: 'Sat, 30 Jan, 7:00 PM', where: 'Grand Ballroom, Taj West End', dressCode: 'Cocktail & Indo-western' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Malhotra and Kapoor families',
    hashtag: '#AryanAndMehekEngaged',
  },
};
export default template;
