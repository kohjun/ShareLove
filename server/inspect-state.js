const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');

const prisma = new PrismaClient();
const redis = new Redis('redis://localhost:6379');

async function main() {
  console.log('=== Active Users in DB ===');
  const users = await prisma.user.findMany({
    include: { tags: true, preferences: true },
  });

  for (const u of users) {
    console.log(`\nUser: ${u.name} (ID: ${u.id})`);
    console.log(`- Phone: ${u.phone}`);
    console.log(`- Onboarded: ${u.onboarded}`);
    console.log(`- Gender: ${u.gender}`);
    console.log(`- BirthDate: ${u.birthDate}`);
    console.log(`- SubscriptionTier: ${u.subscriptionTier}`);
    console.log(`- Preferences: ${JSON.stringify(u.preferences)}`);
    console.log(`- Tags: ${u.tags.map(t => `${t.tagCategory}:${t.tagValue}`).join(', ')}`);

    const locationRaw = await redis.get(`user:location:${u.id}`);
    console.log(`- Redis location raw: ${locationRaw}`);
  }

  const geoList = await redis.zrange('user:locations:geo', 0, -1);
  console.log(`\n=== Redis user:locations:geo keys ===`);
  console.log(geoList);

  for (const key of geoList) {
    const pos = await redis.geopos('user:locations:geo', key);
    console.log(`- Key: ${key}, Position: ${JSON.stringify(pos)}`);
  }

  // Check locks
  const locks = await redis.keys('match:pair:*');
  console.log(`\n=== Redis active matching locks ===`);
  console.log(locks);

  await prisma.$disconnect();
  await redis.quit();
}

main().catch(console.error);
