// Outside websites linked from the app (opened in a new tab). Sent with GET /reference/work-queue
// as `externalLinks`; a page hides its banner when its link is missing. Wording is our own summary
// for students (not copied from the site).
const EXTERNAL_LINKS = Object.freeze({
  drugsAZ: {
    url: 'https://www.drugs.com/drug_information.html',
    source: 'drugs.com',
    title: 'Drugs A to Z',
    text: 'A free, alphabetical index of prescription and over-the-counter medicines. Pick a letter or search a name to open the drug’s information page.',
    action: 'Open Drugs A to Z',
    // What a drug page gives you.
    features: [
      { icon: 'bi-tags', title: 'Brand & generic names', text: 'Find the generic (active ingredient) behind a brand name, and the other way round.' },
      { icon: 'bi-diagram-3', title: 'Drug class', text: 'See which class a medicine belongs to, e.g. anticoagulant, insulin, opioid analgesic.' },
      { icon: 'bi-clipboard2-pulse', title: 'Uses', text: 'What the drug is prescribed for — helps you connect a medication to a documented condition.' },
      { icon: 'bi-exclamation-triangle', title: 'Side effects & warnings', text: 'Known adverse reactions, to recognise an adverse effect described in the note.' },
      { icon: 'bi-capsule-pill', title: 'Dosage forms & routes', text: 'Tablets, injections, inhalers … and how the drug is given (oral, IV, IM, subcutaneous).' },
    ],
    // How a medical coder uses it.
    tips: [
      'Match a brand name in the chart to its generic name before searching the ICD-10-CM Table of Drugs and Chemicals.',
      'Use the drug class to choose the right substance row when the exact drug is not listed in the Table.',
      'Confirm the route (e.g. injection vs oral) before picking a HCPCS J-code for a drug given in the office.',
      'Long-term use of drugs such as insulin, anticoagulants or opioids is coded with a Z79.- code when documented.',
    ],
    // From the Drugs.com "About Drugs.com" page (updated October 7, 2025); the mission is quoted,
    // the rest is summarised. Advertising and contact details are left out on purpose.
    about: {
      title: 'About Drugs.com',
      mission:
        'To empower patients with the knowledge to better manage their own healthcare and to improve consumer safety by assisting in the reduction of medication errors.',
      text: 'The largest, most widely visited independent medicine-information website. It aims to give independent, objective, comprehensive and up-to-date drug information in a clear format for both consumers and healthcare professionals.',
      stats: [
        { value: '24,000+', label: 'prescription drugs, OTC medicines and natural products' },
        { value: 'Peer reviewed', label: 'drug content from leading independent medical-information suppliers' },
        { value: 'Independent', label: 'not affiliated with any pharmaceutical company' },
      ],
      url: 'https://www.drugs.com/support/about.html',
      action: 'Read the full About page',
      sourcesTitle: 'Where the drug information comes from',
      sources: [
        { name: 'ASHP', role: 'American Society of Health-System Pharmacists — professional drug monographs (AHFS DI).' },
        { name: 'Cerner Multum', role: 'Consumer drug information: descriptions, side effects, missed doses, overdose, interactions.' },
        { name: 'Micromedex', role: 'Advanced consumer information: common brand names, warnings and precautions.' },
        { name: 'Harvard Health Publications', role: 'Health topics A to Z and decision guides, from Harvard Medical School.' },
        { name: 'News & FDA Drug Alerts', role: 'Industry press releases, medical journals, news sites and the FDA.' },
      ],
      facts: [
        'Drugs.com is not an online pharmacy — it is a free information service on how medicines work: uses, side effects and interactions.',
        'Its only funding from drug companies is the advertising shown on the site, and ads are clearly labelled.',
        'All material is for education only, not medical advice, diagnosis or treatment.',
      ],
    },
    note: 'Drug information is for learning about medicines; code only from what the provider documents.',
  },
});

module.exports = { EXTERNAL_LINKS };
