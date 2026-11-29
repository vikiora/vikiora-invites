export type Guide = { slug: string; title: string; summary: string; body: { h?: string; p: string }[] };

export const GUIDES: Guide[] = [
  {
    slug: 'how-to-word-a-wedding-invitation',
    title: 'How to word a wedding invitation',
    summary: 'Simple wording for the families, the hosts and the event details, with examples you can copy.',
    body: [
      { p: 'A wedding invitation has to say four things clearly: who is getting married, who is inviting, when and where it happens, and how to reply. Everything else is decoration.' },
      { h: 'Who is inviting', p: 'Traditionally the bride\'s parents invite, but today many families write "Together with their families". This works when both sides host, and it avoids any awkward choice.' },
      { h: 'The invitation line', p: 'Keep it short. "request the pleasure of your company at the celebration of their wedding" is the classic line. For a warmer tone, try "We would be honoured to have you with us as we begin our new life together."' },
      { h: 'Date, time and place', p: 'Write the weekday, date and time of each function, then the venue name and a short address. Add a map link so guests do not need to ask for directions.' },
      { h: 'Dress code and reply', p: 'If you have a colour theme, name it for each function. Ask guests to reply by a date, and say how many people the reply is for. A digital invitation can collect this for you.' },
    ],
  },
  {
    slug: 'invite-guests-on-whatsapp-without-a-forward',
    title: 'How to invite guests on WhatsApp so it does not feel like a forward',
    summary: 'A forwarded image feels like a mass message. Here is how to keep the personal touch.',
    body: [
      { p: 'Most Indian families send invitations on WhatsApp now. The problem is that a forwarded image looks the same for everyone, so guests may not take it seriously.' },
      { h: 'Use the guest\'s name', p: 'Start the message with their name, the way you would say it in person: "Ramesh Mama, we would love to have you at the wedding." A personal link that greets them by name takes this one step further.' },
      { h: 'Send one message per person', p: 'Avoid broadcast lists and big groups for the first invitation. Send each person a short message with the link, and send a second message the day before as a reminder.' },
      { h: 'Check who has opened it', p: 'Elders and close relatives still expect a phone call or a visit. If a guest has not opened the invitation after a few days, that is the sign to call them.' },
      { h: 'Respect consent', p: 'Only message people who would expect to hear from you, and stop if someone asks you to.' },
    ],
  },
];
export const getGuide = (slug: string) => GUIDES.find((g) => g.slug === slug);
