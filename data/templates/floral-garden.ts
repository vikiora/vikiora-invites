import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'floral-garden',
  name: 'Floral Garden',
  occasion: 'wedding',
  blurb: 'Botanical emerald, soft peach and gold. A floral wreath blooms open to reveal the card.',
  theme: {
    bg: '#f4f8f3', bg2: '#e2efe2', paper: '#ffffff', ink: '#1e3528', muted: '#5c7566',
    accent: '#2f6f4e', accent2: '#1d4d35', gold: '#c29446',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'floral', gateBg: 'radial-gradient(circle at 50% 35%,#356c4e 0%,#183b29 80%)',
    petals: { shape: 'petal', colors: ['#f7b7a3', '#fbd6c8', '#a3cfa8', '#f2cf88'] },
  },
  sample: {
    occasion: 'wedding', template: 'floral-garden', language: 'en',
    names: ['Aditya', 'Kavya'],
    parents: ['Mr. Ramesh Menon & Mrs. Lakshmi Menon', 'Mr. Mohan Rao & Mrs. Padma Rao'],
    dateTime: '2027-03-14T10:30:00+05:30',
    venue: { name: 'Tamarind Tree Gardens', address: 'Kanakapura Road, Bengaluru, Karnataka 560062', mapQuery: 'The Tamarind Tree Bengaluru' },
    events: [
      { name: 'Haldi', when: 'Sat, 13 Mar, 10:00 AM', where: 'Banyan Lawn, Tamarind Tree', dressCode: 'Shades of yellow' },
      { name: 'Muhurtham', when: 'Sun, 14 Mar, 10:30 AM', where: 'Temple Pavilion, Tamarind Tree', dressCode: 'Kanjeevaram & veshti' },
      { name: 'Reception', when: 'Sun, 14 Mar, 7:00 PM', where: 'Pond Courtyard, Tamarind Tree', dressCode: 'Evening ethnic' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Menon and Rao families',
    hashtag: '#AdityaWedsKavya',
  },
};
export default template;
