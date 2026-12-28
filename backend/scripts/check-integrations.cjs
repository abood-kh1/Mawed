// Manual live checks only. Run from backend after npm run build.
require('dotenv/config');
const { ConfigService } = require('@nestjs/config');
const { IntegrationsService } = require('../dist/modules/integrations/integrations.service');

// Exercise the real provider clients without reading or changing customer records.
const service = new IntegrationsService(
  new ConfigService(),
  { findById: async () => ({ email: 'delivered@resend.dev' }) },
  { get: async () => ({ language: 'en', emailNotifications: true }) },
);

async function check() {
  if (process.argv[2] === 'geocode') {
    const places = await service.geocode('Hebron, Palestine');
    if (!places.length) throw new Error();
    console.log(places[0]);
  } else if (process.argv[2] === 'send-test-email') {
    const accepted = await service.sendDecision(
      { id: 'demo-' + new Date().toISOString().slice(0, 10), bookingDate: '2030-05-01', status: 'CONFIRMED' },
      'Mawed demo hall',
    );
    if (!accepted) throw new Error();
    console.log('Resend accepted the request for delivered@resend.dev');
  } else {
    throw new Error();
  }
}

check().catch(() => {
  console.error('Live check failed. Check command, provider settings and quota.');
  process.exitCode = 1;
});
