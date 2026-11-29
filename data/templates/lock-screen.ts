import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'lock-screen',
  name: 'Lock Screen',
  occasion: 'wedding',
  blurb: 'Looks like a phone lock screen. A notification, then slide to open.',
  theme: {
    bg: '#f2f2f7', bg2: '#e2e4ee', paper: '#ffffff', ink: '#1c1c28', muted: '#6b6e80',
    accent: '#4f5bd5', accent2: '#1c1c28', gold: '#c9a24d',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'phone', gateBg: 'linear-gradient(160deg,#243b55,#141e30)',
    petals: { shape: 'sparkle', colors: ['#c9d0ff', '#ffffff', '#f0d28a'] },
  },
  sample: {
    occasion: 'wedding', template: 'lock-screen', language: 'en',
    names: ['Arjun', 'Sneha'],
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
    closingLine: 'With love, the Gupta and Reddy families',
    hashtag: '#ArjunAndSneha',
  },
};
export default template;
