import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'royal-rose',
  name: 'Royal Rose',
  occasion: 'wedding',
  blurb: 'Blush pink, maroon and gold. A sealed card that opens with falling petals.',
  theme: {
    bg: '#fbeaee', bg2: '#f6d7df', paper: '#fff7f5', ink: '#4b1527', muted: '#8d6372',
    accent: '#b43a5c', accent2: '#7d1f3d', gold: '#b88a3c',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'seal', gateBg: 'radial-gradient(circle at 30% 20%,#9c3a58 0%,transparent 55%),#7d1f3d',
    petals: { shape: 'petal', colors: ['#f4a9bb', '#f7c6d2', '#e98aa3', '#fbd9e0', '#e2b66a'] },
  },
  sample: {
    occasion: 'wedding', template: 'royal-rose', language: 'en',
    names: ['Aarav', 'Ananya'],
    parents: ['Mr. Rajesh Sharma & Mrs. Sunita Sharma', 'Mr. Vikram Mehta & Mrs. Kavita Mehta'],
    dateTime: '2027-02-12T20:30:00+05:30',
    venue: { name: 'Raj Vilas Palace', address: 'Amer Road, Jaipur, Rajasthan 302002', mapQuery: 'Raj Vilas Palace Jaipur' },
    events: [
      { name: 'Haldi', when: 'Wed, 10 Feb, 10:00 AM', where: 'The Lawns, Raj Vilas Palace', dressCode: 'Yellow and white' },
      { name: 'Mehendi', when: 'Thu, 11 Feb, 11:00 AM', where: 'The Courtyard, Raj Vilas Palace', dressCode: 'Wear something green' },
      { name: 'Sangeet', when: 'Thu, 11 Feb, 7:30 PM', where: 'Grand Ballroom, Raj Vilas Palace', dressCode: 'Indo-western, jewel tones' },
      { name: 'The Wedding', when: 'Fri, 12 Feb, 8:30 PM', where: 'Mandap Lawn, Raj Vilas Palace', dressCode: 'Traditional, pastel or ivory' },
      { name: 'Reception', when: 'Sat, 13 Feb, 8:00 PM', where: 'Durbar Hall, Raj Vilas Palace', dressCode: 'Formal' },
    ],
    photos: [], video: null, music: null,
    closingLine: 'With love, the Sharma and Mehta families',
    hashtag: '#AaravWedsAnanya',
  },
};
export default template;
