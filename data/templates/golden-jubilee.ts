import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'golden-jubilee',
  name: 'Golden Jubilee 50th',
  occasion: 'anniversary',
  blurb: 'Deep royal emerald and burnished gold for 25th & 50th milestone anniversaries. A mandala unveils the invite.',
  theme: {
    bg: '#f4f7f2', bg2: '#e1ebe0', paper: '#fffdf7', ink: '#173024', muted: '#546b5e',
    accent: '#1f5c41', accent2: '#113827', gold: '#c89635',
    display: '"Playfair Display","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'mandala', gateBg: 'radial-gradient(circle at 50% 45%,#246146 0%,#0f2d1f 80%)',
    petals: { shape: 'sparkle', colors: ['#e8be63', '#f7df9d', '#a9d4bc', '#fff4d4'] },
  },
  sample: {
    occasion: 'anniversary', template: 'golden-jubilee', language: 'en',
    names: ['Harish', 'Nirmala'],
    hostLine: 'invite you to celebrate 50 golden years of love and togetherness',
    dateTime: '2027-05-08T19:30:00+05:30',
    venue: { name: 'ITC Grand Chola', address: 'Guindy, Chennai, Tamil Nadu 600032', mapQuery: 'ITC Grand Chola Chennai' },
    events: [
      { name: '50th Golden Jubilee Dinner', when: 'Sat, 8 May, 7:30 PM', where: 'Rajendra Hall, ITC Grand Chola', dressCode: 'Traditional or gold accents' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love from their children & grandchildren',
    hashtag: '#50YearsOfHarishAndNirmala',
  },
};
export default template;
