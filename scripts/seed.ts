import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('johndoe123', 10);

  const user = await prisma.user.upsert({
    where: { email: 'john@doe.com' },
    update: { name: 'John Doe', passwordHash, role: 'admin' },
    create: {
      email: 'john@doe.com',
      name: 'John Doe',
      passwordHash,
      role: 'admin',
    },
  });

  // Seed some content library items
  const contentItems = [
    {
      title: 'Company Overview',
      content: 'Our company has been delivering innovative solutions for over a decade. We combine deep industry expertise with cutting-edge technology to help organizations achieve their goals efficiently and effectively.',
      category: 'General',
      tags: 'company,overview,about',
    },
    {
      title: 'Security & Compliance Statement',
      content: 'We maintain SOC 2 Type II compliance and adhere to industry-leading security standards. Our infrastructure is hosted in certified data centers with 99.99% uptime SLA. All data is encrypted at rest and in transit using AES-256 encryption.',
      category: 'Security',
      tags: 'security,compliance,soc2',
    },
    {
      title: 'Team Qualifications',
      content: 'Our team comprises certified professionals with extensive experience across diverse industries. Each project is led by a senior consultant with 10+ years of relevant experience, supported by a dedicated team of specialists.',
      category: 'Team',
      tags: 'team,qualifications,experience',
    },
  ];

  for (const item of contentItems) {
    await prisma.contentLibraryItem.upsert({
      where: { id: `seed-${item.title.replace(/\s+/g, '-').toLowerCase()}` },
      update: { ...item, userId: user.id },
      create: { id: `seed-${item.title.replace(/\s+/g, '-').toLowerCase()}`, ...item, userId: user.id },
    });
  }

  console.log('Seed completed successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
