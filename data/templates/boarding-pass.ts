import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'boarding-pass',
  name: 'Boarding Pass',
  occasion: 'wedding',
  blurb: 'The viral travel-ticket card. Guests check in to a flight to forever.',
  theme: {
    bg: '#eef4fb', bg2: '#dbe8f6', paper: '#ffffff', ink: '#10263f', muted: '#5d7189',
    accent: '#1d5fa8', accent2: '#0f2a4a', gold: '#d4a23a',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'boarding', gateBg: 'linear-gradient(160deg,#0f2a4a,#1d4a7a)',
    petals: { shape: 'sparkle', colors: ['#ffffff', '#9cc4ee', '#f0d28a'] },
  },
  sample: {
    occasion: 'wedding', template: 'boarding-pass', language: 'en',
    names: ['Dev', 'Tanya'],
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
    closingLine: 'With love, the Malhotra and Bose families',
    hashtag: '#DevAndTanyaTakeOff',
  },
};
export default template;
