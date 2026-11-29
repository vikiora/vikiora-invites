import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'love-story-timeline',
  name: 'Love Story Timeline',
  occasion: 'wedding',
  blurb: 'Warm terracotta and cream. Opens with a milestone card from First Met to Forever.',
  theme: {
    bg: '#fbf2ea', bg2: '#f2decb', paper: '#fffaf4', ink: '#3b2116', muted: '#856354',
    accent: '#c05a3a', accent2: '#7a311c', gold: '#c29248',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'timeline', gateBg: 'linear-gradient(160deg,#8c3b23,#4a1e12)',
    petals: { shape: 'petal', colors: ['#e89c7e', '#f4c8b2', '#d9ab60', '#fce6d8'] },
  },
  sample: {
    occasion: 'wedding', template: 'love-story-timeline', language: 'en',
    names: ['Kabir', 'Diya'],
    parents: ['Mr. Pradeep Deshmukh & Mrs. Kavita Deshmukh', 'Mr. Harish Kulkarni & Mrs. Snehal Kulkarni'],
    dateTime: '2027-01-24T19:00:00+05:30',
    venue: { name: 'The Leela Palace', address: 'Old Airport Road, Bengaluru, Karnataka 560008', mapQuery: 'The Leela Palace Bengaluru' },
    events: [
      { name: 'Mehendi', when: 'Sat, 23 Jan, 11:00 AM', where: 'Garden Pavilion, The Leela', dressCode: 'Pastels & florals' },
      { name: 'Sangeet', when: 'Sat, 23 Jan, 7:30 PM', where: 'Grand Ballroom, The Leela', dressCode: 'Festive glam' },
      { name: 'The Wedding', when: 'Sun, 24 Jan, 7:00 PM', where: 'Royal Courtyard, The Leela', dressCode: 'Traditional Indian' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Deshmukh and Kulkarni families',
    hashtag: '#KabirKiDiya',
  },
};
export default template;
