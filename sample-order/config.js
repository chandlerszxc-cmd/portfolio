// Change this file, the photos in img/ and menu.csv for each shop. See SETUP.md.
const SHOP = {
  name: 'Mumo Home Bakery',
  headline: 'Fill a box and we will bake it for your day',
  intro: 'Small-batch breads, cookies and cakes from a home kitchen in Quezon City.',
  sample: true,            // true = demo label on top, and orders go nowhere
  messenger: '',           // e.g. 'https://m.me/yourpagename'
  sheet: 'https://docs.google.com/spreadsheets/d/14E4fymNeBYen0S9vGq4H9B0GQBJXU_4OPY4iLR0Ih08/edit',               // the shop's Google Sheet link. Blank = use menu.csv
  colors: { box: '#f6b9c6', tint: '#fdf0f3', ink: '#3a1a2e', go: '#a5164c' },
  leadDays: 2,             // earliest order date, counted from today
  hours: {                 // 24-hour Manila time. null = closed
    Mon: null, Tue: ['08:00', '17:00'], Wed: ['08:00', '17:00'], Thu: ['08:00', '17:00'],
    Fri: ['08:00', '17:00'], Sat: ['08:00', '18:00'], Sun: ['08:00', '12:00']
  },
  address: '24 Halimbawa Street, Quezon City',
  mapLink: '',             // Google Maps share link. Blank = no button
  delivery: 'We book the rider and send you the delivery fee in chat.',
  payment: 'Pay by GCash or cash after we confirm your order in chat.'
};
