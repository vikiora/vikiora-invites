import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'mandala-gold',
  name: 'Mandala Gold',
  occasion: 'wedding',
  blurb: 'Deep royal indigo and burnished gold. A sacred mandala spins open to unveil the invite.',
  theme: {
    bg: '#fbf6ec', bg2: '#f2e5cb', paper: '#fffdf7', ink: '#261b3a', muted: '#6b5e80',
    accent: '#4a2c7a', accent2: '#2a184b', gold: '#c59333',
    display: '"Playfair Display","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'mandala', gateBg: 'radial-gradient(circle at 50% 45%,#4b2b7a 0%,#1f1138 78%)',
    petals: { shape: 'sparkle', colors: ['#e8be63', '#f7df9d', '#c7a4f0', '#fff4d4'] },
  },
  sample: {
    occasion: 'wedding', template: 'mandala-gold', language: 'en',
    names: ['Pranav', 'Shreya'],
    parents: ['Mr. Vivek Agarwal & Mrs. Alka Agarwal', 'Mr. Manoj Bansal & Mrs. Rekha Bansal'],
    dateTime: '2027-02-26T20:00:00+05:30',
    venue: { name: 'Rambagh Palace', address: 'Bhawani Singh Road, Jaipur, Rajasthan 302005', mapQuery: 'Rambagh Palace Jaipur' },
    events: [
      { name: 'Mehendi', when: 'Thu, 25 Feb, 12:00 PM', where: 'Naksha Garden, Rambagh Palace', dressCode: 'Emerald & lime' },
      { name: 'Sangeet', when: 'Thu, 25 Feb, 8:00 PM', where: 'Jaipur Ballroom', dressCode: 'Royal jewel tones' },
      { name: 'Pheras', when: 'Fri, 26 Feb, 8:00 PM', where: 'Surya Mahal Lawn', dressCode: 'Traditional royal' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Agarwal and Bansal families',
    hashtag: '#PranavWedsShreya',
  },
};
export default template;
