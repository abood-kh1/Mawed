import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import { createConnection, Types } from 'mongoose';
import db from './data-source';
import { documents, ensureIndexes } from './documents';
import { BlockedDate, Booking, BookingService, Hall, HallService, User } from './entities';
import { lockHall } from './lock-hall';

function id(n: number) {
  return 'a1000000-0000-4000-8000-' + String(n).padStart(12, '0');
}
function hash(password: string) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });
  return ['scrypt', 131072, 8, 1, salt.toString('hex'), key.toString('hex')].join('$');
}

async function seed() {
  const password = process.env.SEED_PASSWORD;
  const pg = new URL(process.env.POSTGRES_URL!);
  const mongo = new URL(process.env.MONGO_URL!);
  if (
    process.env.NODE_ENV !== 'development' ||
    !password?.trim() ||
    pg.host !== '127.0.0.1:5433' ||
    pg.pathname !== '/mawed_db' ||
    pg.search ||
    mongo.host !== '127.0.0.1:27018' ||
    mongo.pathname !== '/mawed_nosql' ||
    mongo.search !== '?authSource=admin'
  ) {
    throw new Error('Expected local Compose databases, NODE_ENV=development and SEED_PASSWORD');
  }
  await db.initialize();
  try {
    const c = await createConnection(mongo.href).asPromise();
    try {
      await ensureIndexes(c);
      const people = ['Mira Salem', 'Rami Noor', 'Lina Karim', 'Sami Nader', 'Dana Amin'];
      await db.transaction(async (m) => {
        const existing = await m.findBy(
          User,
          people.map((_, i) => ({ id: id(i) })),
        );
        if (existing.length) {
          if (
            existing.length !== 5 ||
            !people.every((_, i) =>
              existing.some((u) => u.id === id(i) && u.email === 'demo' + i + '@example.test'),
            )
          )
            throw new Error('Seed identity conflict');
          return;
        }
        for (const [i, fullName] of people.entries()) {
          await m.insert(User, {
            id: id(i),
            fullName,
            email: 'demo' + i + '@example.test',
            passwordHash: hash(password),
            role: i === 0 ? 'ADMIN' : i < 3 ? 'OWNER' : 'CUSTOMER',
          });
        }
        const days = await m.query(
          "SELECT ((now() AT TIME ZONE 'Asia/Gaza')::date + n)::text AS day FROM generate_series(14,17) n ORDER BY n",
        );
        // More than one page of halls for local search and sorting demonstrations.
        const halls = [
          ['Olive Terrace', 'Hebron', 250, '3200.00', '/halls/featured-lotus.webp'],
          ['Jasmine Garden', 'Bethlehem', 320, '3600.00', '/halls/featured-02.webp'],
          ['Moonlit Courtyard', 'Ramallah', 180, '2800.00', '/halls/featured-03.webp'],
          ['Golden Arch', 'Hebron', 450, '4700.00', '/halls/featured-04.webp'],
          ['Rose Palace', 'Nablus', 400, '4100.00', '/halls/featured-05.webp'],
          ['Lily Hall', 'Bethlehem', 120, '2300.00', '/halls/featured-06.webp'],
          ['Garden House', 'Ramallah', 500, '5200.00', '/home/halls.jpg'],
          ['Sunset Ballroom', 'Jericho', 350, '3900.00', '/ballroom.jpg'],
        ] as const;
        for (const [i, [name, city, capacity, dailyPrice, imageUrl]] of halls.entries()) {
          const hallId = id(10 + i);
          await m.insert(Hall, {
            id: hallId,
            ownerId: id(1 + (i % 2)),
            name,
            city,
            address: 'Orchard Street ' + (i + 1),
            capacity, dailyPrice, imageUrl,
          });
          await lockHall(m, hallId);
          await m.insert(HallService, [
            { id: id(20 + i), hallId, name: 'Flowers', price: '250.00', pricingType: 'FIXED' },
            { id: id(30 + i), hallId, name: 'Dessert', price: '12.50', pricingType: 'PER_GUEST' },
          ]);
          if (i >= 3) continue;
          const bookingId = id(40 + i);
          await m.insert(Booking, {
            id: bookingId,
            hallId,
            customerId: id(3 + (i % 2)),
            bookingDate: days[i].day,
            guestCount: 100,
            hallPrice: dailyPrice,
            servicesTotal: '250.00',
            totalPrice: (Number(dailyPrice) + 250).toFixed(2),
            status: i === 0 ? 'CONFIRMED' : i === 1 ? 'PENDING' : 'REJECTED',
          });
          await m.insert(BookingService, {
            bookingId,
            hallServiceId: id(20 + i),
            serviceName: 'Flowers',
            pricingType: 'FIXED',
            unitPrice: '250.00',
            quantity: 1,
            subtotal: '250.00',
          });
          await m.insert(BlockedDate, { hallId, blockedDate: days[3].day, reason: 'Maintenance' });
        }
      });
      const { prefs, notices, logs } = documents(c);
      for (const i of [3, 4]) {
        const userId = id(i);
        const _id = new Types.ObjectId('aa000000000000000000000' + i);
        if (!(await prefs.exists({ userId }))) await prefs.create({ userId });
        if (!(await notices.exists({ _id })))
          await notices.create({
            _id,
            userId,
            type: 'WELCOME',
            title: 'Welcome',
            message: 'Your demo profile is ready.',
          });
        if (!(await logs.exists({ _id })))
          await logs.create({
            _id,
            userId,
            action: 'DEMO_CREATED',
            entityType: 'user',
            entityId: userId,
            metadata: { source: 'seed' },
          });
      }
      console.log('Development fixtures verified or inserted');
    } finally {
      await c.close();
    }
  } finally {
    await db.destroy();
  }
}
seed().catch(() => {
  console.error(
    'Seed aborted. Check development settings, password, migrations and fixture conflicts.',
  );
  process.exitCode = 1;
});
