import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TEMPLATES, getTemplate } from '@/lib/templates';
import type { InviteConfig } from '@/lib/types';
import InvitationView from '@/components/InvitationView';

export function generateStaticParams() { return TEMPLATES.map((t) => ({ template: t.id })); }

export async function generateMetadata({ params }: { params: Promise<{ template: string }> }): Promise<Metadata> {
  const t = getTemplate((await params).template);
  return t ? { title: `${t.name} demo`, description: t.blurb } : {};
}

function toHindiSample(c: InviteConfig): InviteConfig {
  if (c.occasion === 'birthday') {
    return {
      ...c, language: 'hi', names: ['कबीर'], hostLine: 'केक, खेल और ढेर सारी मस्ती के लिए पधारें',
      venue: { name: 'लिटिल स्टार्स प्ले हॉल', address: 'इंदिरानगर, बेंगलुरु, कर्नाटक 560038', mapQuery: c.venue.mapQuery },
      events: [{ name: 'जन्मदिन समारोह', when: 'रविवार, 17 जनवरी, शाम 4:00 बजे', where: 'लिटिल स्टार्स प्ले हॉल', dressCode: 'अपना पसंदीदा रंग पहनें' }],
      closingLine: 'सस्नेह, मम्मी और पापा',
    };
  }
  if (c.occasion === 'housewarming') {
    return {
      ...c, language: 'hi', names: ['शर्मा परिवार'], hostLine: 'हमारे नए घर के गृह प्रवेश एवं पूजन समारोह में सपरिवार सादर आमंत्रित हैं',
      venue: { name: 'विला 14, पाम मीडोज़', address: 'व्हाइटफील्ड, बेंगलुरु, कर्नाटक 560066', mapQuery: c.venue.mapQuery },
      events: [
        { name: 'गृह प्रवेश पूजन', when: 'रविवार, 18 अप्रैल, सुबह 10:30 बजे', where: 'विला 14, पाम मीडोज़', dressCode: 'पारंपरिक परिधान' },
        { name: 'सुरुचि भोज', when: 'रविवार, 18 अप्रैल, दोपहर 1:00 बजे', where: 'विला 14 लॉन', dressCode: 'उत्सव परिधान' },
      ],
      closingLine: 'सस्नेह, राजेश, सुनीता एवं परिवार',
    };
  }
  if (c.occasion === 'engagement') {
    return {
      ...c, language: 'hi', names: ['आर्यन', 'मेहक'], hostLine: 'आपको अपने सगाई एवं रिंग सेरेमनी उत्सव में सादर आमंत्रित करते हैं',
      venue: { name: 'द ताज वेस्ट एंड', address: 'रेस कोर्स रोड, बेंगलुरु, कर्नाटक 560001', mapQuery: c.venue.mapQuery },
      events: [{ name: 'सगाई एवं रात्रिभोज', when: 'शनिवार, 30 जनवरी, शाम 7:00 बजे', where: 'ग्रैंड बॉलरूम, ताज वेस्ट एंड', dressCode: 'इंडो-वेस्टर्न' }],
      closingLine: 'सस्नेह, मल्होत्रा एवं कपूर परिवार',
    };
  }
  if (c.occasion === 'celebration') {
    return {
      ...c, language: 'hi', names: ['बेबी रेयांश'], hostLine: 'नामकरण संस्कार एवं पारिवारिक उत्सव में पधारें',
      venue: { name: 'लोटस कोर्टयार्ड हॉल', address: 'कोरमंगला, बेंगलुरु, कर्नाटक 560034', mapQuery: c.venue.mapQuery },
      events: [{ name: 'नामकरण समारोह एवं भोज', when: 'शनिवार, 12 जून, सुबह 11:00 बजे', where: 'लोटस कोर्टयार्ड हॉल', dressCode: 'पारंपरिक परिधान' }],
      closingLine: 'सस्नेह, नेहा एवं रोहित',
    };
  }
  if (c.occasion === 'anniversary') {
    return {
      ...c, language: 'hi', names: ['रमेश', 'सुलोचना'], hostLine: '25 वर्ष के सुखद साथ का उत्सव मनाने के लिए सादर आमंत्रित करते हैं',
      venue: { name: 'द ऑर्किड बैंक्वेट', address: 'जयनगर, बेंगलुरु, कर्नाटक 560011', mapQuery: c.venue.mapQuery },
      events: [{ name: 'रजत जयंती रात्रिभोज', when: 'शनिवार, 6 मार्च, शाम 7:30 बजे', where: 'द ऑर्किड बैंक्वेट', dressCode: 'पारंपरिक या औपचारिक' }],
      closingLine: 'सस्नेह, अदिति और अर्जुन',
    };
  }
  return {
    ...c, language: 'hi',
    names: ['चन्द्रशेखर', 'वेंकटलक्ष्मी'],
    parents: ['श्री राजेश शर्मा एवं श्रीमती सुनीता शर्मा', 'श्री विक्रम मेहता एवं श्रीमती कविता मेहता'],
    venue: { name: 'राज विलास पैलेस', address: 'आमेर रोड, जयपुर, राजस्थान 302002', mapQuery: c.venue.mapQuery },
    events: [
      { name: 'हल्दी', when: 'बुधवार, 10 फ़रवरी, सुबह 10:00 बजे', where: 'द लॉन्स, राज विलास पैलेस', dressCode: 'पीला और सफ़ेद' },
      { name: 'मेहंदी', when: 'गुरुवार, 11 फ़रवरी, सुबह 11:00 बजे', where: 'कोर्टयार्ड, राज विलास पैलेस', dressCode: 'हरा रंग' },
      { name: 'संगीत', when: 'गुरुवार, 11 फ़रवरी, शाम 7:30 बजे', where: 'ग्रैंड बॉलरूम, राज विलास पैलेस', dressCode: 'इंडो-वेस्टर्न' },
      { name: 'शुभ विवाह', when: 'शुक्रवार, 12 फ़रवरी, रात 8:30 बजे', where: 'मंडप लॉन, राज विलास पैलेस', dressCode: 'पारंपरिक परिधान' },
    ],
    closingLine: 'सस्नेह, शर्मा एवं मेहता परिवार',
  };
}

/** A live demo with sample details. It shows every feature (Family plan) and saves nothing. */
export default async function Demo({ params, searchParams }: { params: Promise<{ template: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { template } = await params;
  const { lang } = await searchParams;
  const t = getTemplate(template);
  if (!t) notFound();
  const isHi = lang === 'hi';
  const cfg = isHi ? toHindiSample(t.sample) : t.sample;
  const guest = isHi ? { name: 'रमेश मामा', relationship: 'मामाजी', code: 'demo' } : { name: 'Ramesh Mama', relationship: 'Uncle', code: 'demo' };
  return (
    <>
      <InvitationView config={cfg} plan="family" slug={`demo-${t.id}`} guest={guest} mode="demo" />
      <div className="demo-bar">
        <span>Demo ({isHi ? 'हिन्दी' : 'English'})</span>
        <Link className="btn small" href={isHi ? `/demo/${t.id}` : `/demo/${t.id}?lang=hi`}>{isHi ? 'English' : 'हिन्दी'}</Link>
        <Link className="btn small" href={`/create?template=${t.id}`}>Use this template</Link>
        <Link href="/templates">All templates</Link>
      </div>
    </>
  );
}
