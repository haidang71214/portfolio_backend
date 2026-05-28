import * as dotenv from 'dotenv';
dotenv.config();

import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const adapter = new PrismaMariaDb({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 8888,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true, 
});

const prisma = new PrismaClient({ adapter });
async function main() {
  const users = await prisma.users.findMany({
    select: {
      id: true,
      username: true,
      email: true,
      major: true,
      role: true,
    }
  });
  console.log('USERS:', JSON.stringify(users, null, 2));

  let templates = await prisma.theme_templates.findMany();
  console.log('EXISTING TEMPLATES:', JSON.stringify(templates, null, 2));

  if (templates.length === 0) {
    console.log('Seeding templates...');
    const journalistTemplate = await prisma.theme_templates.create({
      data: {
        id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
        slug: "theme-journalist-1",
        name: "The Inkwell",
        description: "A premium classic journalist newspaper theme.",
        price: 0,
        default_config: {},
        is_active: true,
        target_major: "journalist",
      }
    });
    const itTemplate = await prisma.theme_templates.create({
      data: {
        id: "1c3e390c-51db-44a6-932d-20c2d3ef12a3",
        slug: "theme-it-1",
        name: "Dev Terminal",
        description: "A dark developer terminal styled theme.",
        price: 0,
        default_config: {},
        is_active: true,
        target_major: "it",
      }
    });
    const ecoTemplate = await prisma.theme_templates.create({
      data: {
        id: "2d4f481d-62ec-45b7-a43e-31d3e4f623b4",
        slug: "theme-economics-1",
        name: "Market Pulse",
        description: "A clean corporate theme for financial analysts and economists.",
        price: 0,
        default_config: {},
        is_active: true,
        target_major: "economics",
      }
    });
    console.log('Templates seeded successfully!');
    templates = await prisma.theme_templates.findMany();
    console.log('TEMPLATES NOW:', JSON.stringify(templates, null, 2));
  }

  const portfolios = await prisma.user_portfolios.findMany();
  console.log('PORTFOLIOS:', JSON.stringify(portfolios, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
