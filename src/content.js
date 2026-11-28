// ─────────────────────────────────────────────────────────────
//  ALL YOUR TEXT LIVES HERE. Edit this file, save, and the site updates.
//  demo: true  → shows a "Demo" tag. Remove it once the content is real.
// ─────────────────────────────────────────────────────────────
export default {
  name: 'Tanvir Alam Turjoy',
  email: '2002tanvir@gmail.com',
  photocard: 'img/photocard.webp',

  door: { title: 'Come on in.', text: 'This is my workspace. Scroll to open the door.' },

  intro: {
    role: 'Sr. Content & Social Media Executive',
    company: 'HaorGrix', url: 'https://haorgrix.com',
    text: 'I turn content into influence: video that holds attention, pages that grow, and campaigns built to sell.',
  },

  work: {
    title: 'My work.',
    text: 'Three skills, one goal: content that earns attention and turns it into business.',
    // each skill is its own sub-page
    skills: [
      {
        id: 'video-editing', name: 'Video editing', line: 'Promos, reels and brand films',
        title: 'Video editing',
        text: 'I shape raw material into a story people finish. Pace, sound, captions and colour each have a job to do.',
        points: ['Product promos and motion-led explainers', 'Short-form reels for social', 'Captions, sound design and colour'],
      },
      {
        id: 'meta-ads', name: 'Meta ads', line: 'Facebook and Instagram campaigns',
        title: 'Meta ads',
        text: 'I run paid campaigns on Facebook and Instagram, from the first audience to the final creative test.',
        points: ['Campaign structure and audience targeting', 'Ad creative made for the feed', 'Testing, reading results and improving'],
        slots: [['Reach', '—'], ['Cost per result', '—'], ['Return on ad spend', '—']],
      },
      {
        id: 'sales-marketing', name: 'Sales and marketing', line: 'From first message to closed deal',
        title: 'Sales and marketing',
        text: 'I connect the message, the audience and the offer, then follow the conversation through to a decision.',
        points: ['Social media strategy and page growth', 'Offer and message development', 'Lead follow-up and closing'],
        slots: [['Leads', '—'], ['Deals closed', '—'], ['Revenue', '—']],
      },
    ],
  },

  // video: a file in public/, or a YouTube link. Leave '' for an empty slot.
  projects: [
    { title: 'HaorGrix SaaS promo', kind: 'Product promo, 0:51, Bangla captions', loop: 'media/haorgrix-loop.mp4', poster: 'media/haorgrix-poster.webp', video: 'media/haorgrix-promo.mp4' },
    { title: 'Project two', kind: 'Short-form reel', video: '', demo: true },
    { title: 'Project three', kind: 'Brand film', video: '', demo: true },
  ],
  grade: { title: 'Black and white to colour', note: 'A live effect on a photo. Drag to compare.' },

  passion: {
    title: 'My passion.',
    text: 'Away from the desk I am on one side of the camera or the other.',
    items: [
      { id: 'photography', name: 'Photography', line: 'Behind the camera', title: 'Photography', text: 'I look for light first, then the moment. It is the same eye I bring to every edit.', photos: [] }, // filled from the folder: my photos/photography
      { id: 'modeling', name: 'Modeling', line: 'In front of the camera', title: 'Modeling', text: 'Being in front of the lens taught me what a subject needs to look at ease on screen.', photos: ['img/portrait.webp'] }, // plus everything in: my photos/modeling
    ],
  },

  contact: {
    title: 'Let’s work together.',
    text: 'Bring the product and the audience. I will bring the story, the edit and the strategy.',
    // paste each address between the quotes; empty ones stay hidden
    links: [
      ['Facebook', 'https://www.facebook.com/tanvir.alomturjoy/'],
      ['LinkedIn', ''],
      ['Twitter', ''],
    ],
  },

  // shown in the 60-second view
  also: 'CEO of Filoix, a heritage menswear brand',
  more: 'Web design, branding, graphic design',
  languages: 'Bangla, English, Hindi',
  education: ['HSC, Milestone College, Dhaka, 2020', 'SSC, Gov’t High School, Habiganj, 2018'],
}
