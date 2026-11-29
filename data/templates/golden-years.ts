import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'golden-years',
  name: 'Golden Years',
  occasion: 'anniversary',
  blurb: 'Midnight blue and gold for an anniversary dinner. Curtains open on the story.',
  theme: {
    bg: '#10182f', bg2: '#1a2547', paper: '#172041', ink: '#f6ecd2', muted: '#b7b0a0',
    accent: '#e0b44f', accent2: '#f6d57a', gold: '#e0b44f',
    display: '"Playfair Display","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari",Arial,sans-serif',
    gate: 'curtain', gateBg: 'linear-gradient(160deg,#243562,#10182f)',
    petals: { shape: 'sparkle', colors: ['#e0b44f', '#f6d57a', '#fff3c4'] },
  },
  sample: {
    occasion: 'anniversary', template: 'golden-years', language: 'en',
    names: ['Ramesh', 'Sulochana'],
    hostLine: 'invite you to celebrate 25 years of togetherness',
    dateTime: '2027-03-06T19:30:00+05:30',
    venue: { name: 'The Orchid Banquet', address: 'Jayanagar, Bengaluru, Karnataka 560011', mapQuery: 'Jayanagar Bengaluru' },
    events: [{ name: 'Silver Anniversary Dinner', when: 'Sat, 6 Mar, 7:30 PM', where: 'The Orchid Banquet', dressCode: 'Festive formal' }],
    photos: [], video: null, music: null, closingLine: 'With love, Aditi and Arjun', hashtag: '#25YearsOfRameshAndSulochana',
  },
};
export default template;
