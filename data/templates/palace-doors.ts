import type { Template } from '@/lib/template-types';

const template: Template = {
  id: 'palace-doors',
  name: 'Palace Doors',
  occasion: 'wedding',
  blurb: 'Carved palace doors swing open to a regal red and gold invitation.',
  theme: {
    bg: '#fdf1dc', bg2: '#f6dcab', paper: '#fff8ea', ink: '#4a1a0c', muted: '#8a5a3c',
    accent: '#a3201f', accent2: '#6e1410', gold: '#b9852a',
    display: '"Cormorant Garamond","Noto Serif Devanagari",Georgia,serif',
    body: '"Jost","Noto Sans Devanagari","Helvetica Neue",Arial,sans-serif',
    gate: 'doors', gateBg: 'radial-gradient(circle at 50% 40%,#ffd98a 0%,#c8872c 45%,#5a2a08 100%)',
    petals: { shape: 'petal', colors: ['#ff9f1c', '#ffcf5c', '#e63946', '#fff1c1'] },
  },
  sample: {
    occasion: 'wedding', template: 'palace-doors', language: 'en',
    names: ['Siddharth', 'Riya'],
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
    closingLine: 'With love, the Rathore and Singhania families',
    hashtag: '#SidWedsRiya',
  },
};
export default template;
