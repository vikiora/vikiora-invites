import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'ivory-minimal',
  name: 'Ivory Minimal',
  occasion: 'wedding',
  blurb: 'Quiet ivory and sage green with thin gold lines. Curtains part to reveal the card.',
  theme: {
    bg: '#f6f3ec', bg2: '#e8eadb', paper: '#fffdf8', ink: '#2c3a2f', muted: '#6c7a6d',
    accent: '#5d7a62', accent2: '#34503b', gold: '#a68a4d',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'curtain', gateBg: 'linear-gradient(160deg,#4a6650,#2c4433)',
    petals: { shape: 'sparkle', colors: ['#d8c58a', '#c9d6c0', '#efe6c8'] },
  },
  sample: {
    occasion: 'wedding', template: 'ivory-minimal', language: 'en',
    names: ['Rohan', 'Meera'],
    parents: ['Mr. Anil Kapoor & Mrs. Neeta Kapoor', 'Mr. Suresh Iyer & Mrs. Lakshmi Iyer'],
    dateTime: '2027-02-12T20:30:00+05:30',
    venue: { name: 'Raj Vilas Palace', address: 'Amer Road, Jaipur, Rajasthan 302002', mapQuery: 'Raj Vilas Palace Jaipur' },
    events: [
      { name: 'Haldi', when: 'Wed, 10 Feb, 10:00 AM', where: 'The Lawns, Raj Vilas Palace', dressCode: 'Yellow and white' },
      { name: 'Sangeet', when: 'Thu, 11 Feb, 7:30 PM', where: 'Grand Ballroom, Raj Vilas Palace', dressCode: 'Indo-western' },
      { name: 'The Wedding', when: 'Fri, 12 Feb, 8:30 PM', where: 'Mandap Lawn, Raj Vilas Palace', dressCode: 'Traditional, pastel or ivory' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Kapoor and Iyer families',
    hashtag: '#RohanAndMeera',
  },
};
export default template;
