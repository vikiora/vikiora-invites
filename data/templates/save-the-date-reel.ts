import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'save-the-date-reel',
  name: 'Save-the-Date Reel',
  occasion: 'wedding',
  blurb: 'Cinema film-strip opening in noir and champagne gold. Tap play to roll the invitation.',
  theme: {
    bg: '#faf4ec', bg2: '#f0e2d0', paper: '#fffdf9', ink: '#1c1816', muted: '#74665c',
    accent: '#b85c4a', accent2: '#231d1b', gold: '#c99d4b',
    display: '"Playfair Display","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'reel', gateBg: 'radial-gradient(circle at 50% 25%,#3a2c27 0%,#14100f 75%)',
    petals: { shape: 'sparkle', colors: ['#e5c174', '#f6e1b2', '#d98a78'] },
  },
  sample: {
    occasion: 'wedding', template: 'save-the-date-reel', language: 'en',
    names: ['Vikram', 'Neha'],
    parents: ['Mr. Sanjay Khanna & Mrs. Meenakshi Khanna', 'Mr. Deepak Joshi & Mrs. Anjali Joshi'],
    dateTime: '2027-02-19T19:30:00+05:30',
    venue: { name: 'Taj Lake Palace', address: 'Pichola, Udaipur, Rajasthan 313001', mapQuery: 'Taj Lake Palace Udaipur' },
    events: [
      { name: 'Haldi', when: 'Thu, 18 Feb, 10:30 AM', where: 'Sunset Terrace, Taj Lake Palace', dressCode: 'Marigold yellow' },
      { name: 'Sangeet', when: 'Thu, 18 Feb, 8:00 PM', where: 'Lily Pond Courtyard', dressCode: 'Cocktail & shimmer' },
      { name: 'The Wedding', when: 'Fri, 19 Feb, 7:30 PM', where: 'Lakefront Mandap', dressCode: 'Traditional silk' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Khanna and Joshi families',
    hashtag: '#VikramAndNeha',
  },
};
export default template;
