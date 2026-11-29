import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'royal-envelope',
  name: 'Royal Envelope',
  occasion: 'wedding',
  blurb: 'A maroon and gold envelope. The flap lifts, the card rises with your names.',
  theme: {
    bg: '#fbeee6', bg2: '#f3d9c9', paper: '#fffaf3', ink: '#4a1220', muted: '#8a5d63',
    accent: '#9b1f45', accent2: '#5c1230', gold: '#c39a4c',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'envelope', gateBg: 'radial-gradient(circle at 50% 0%,#a3294f 0%,transparent 60%),#5c1230',
    petals: { shape: 'petal', colors: ['#d9486d', '#f1a3b6', '#e6c077', '#fbd9e0'] },
  },
  sample: {
    occasion: 'wedding', template: 'royal-envelope', language: 'en',
    names: ['Kunal', 'Isha'],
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
    closingLine: 'With love, the Verma and Nair families',
    hashtag: '#KunalWedsIsha',
  },
};
export default template;
