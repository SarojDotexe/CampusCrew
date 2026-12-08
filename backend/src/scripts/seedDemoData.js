import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { rupeesToPaise } from '../utils/money.js';

const DEMO_USERS = [
  {
    name: 'Rohan Sharma',
    email: 'rohan.client@campuscrew.dev',
    role: 'client',
    collegeName: 'IIT Delhi',
    bio: 'Computer Science undergraduate looking for reliable peers for slides, CAD, and UI help.',
  },
  {
    name: 'Ananya Verma',
    email: 'ananya.dev@campuscrew.dev',
    role: 'freelancer',
    collegeName: 'NIT Trichy',
    programEnrolled: 'B.Tech Computer Science',
    academicYear: '3rd Year',
    skills: ['React', 'Node.js', 'Python', 'Tailwind CSS', 'Figma'],
    bio: 'Full-stack student developer and UI builder helping peers deliver clean code and slides.',
    rating: { average: 4.9, count: 6 },
    completedJobs: 6,
  },
  {
    name: 'Kabir Mehta',
    email: 'kabir.design@campuscrew.dev',
    role: 'freelancer',
    collegeName: 'BITS Pilani',
    programEnrolled: 'B.Des & Visual Media',
    academicYear: '4th Year',
    skills: ['PowerPoint', 'Canva', 'Figma', 'Illustrator', 'Pitch Decks'],
    bio: 'Design & pitch-deck specialist for hackathons, case competitions, and seminar slides.',
    rating: { average: 4.8, count: 4 },
    completedJobs: 4,
  },
];

function getSampleTasks(clientId) {
  const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return [
    {
      title: 'React & Tailwind Portfolio Website Polish',
      description:
        'Need a clean, responsive 3-section student portfolio with dark-navy styling, project cards, and smooth mobile navigation before placement interviews.',
      category: 'Programming & Development',
      requiredSkills: ['React', 'Tailwind CSS', 'Responsive UI'],
      budget: rupeesToPaise(850),
      deadline: daysFromNow(5),
      clientId,
      status: 'Open',
    },
    {
      title: '12-Slide Hackathon Pitch Deck Design',
      description:
        'Looking for a clean visual pitch deck covering problem statement, solution flow, student market size, and product mockups in PowerPoint or Figma.',
      category: 'Presentations & PPT',
      requiredSkills: ['PowerPoint', 'Pitch Decks', 'Visual Design'],
      budget: rupeesToPaise(600),
      deadline: daysFromNow(4),
      clientId,
      status: 'Open',
    },
    {
      title: 'DBMS ER Diagram & Normalization Report',
      description:
        'Require an organized BCNF normalization breakdown and clean ER diagram export (PDF + source diagram) for a university library case study.',
      category: 'Assignments & Documentation',
      requiredSkills: ['SQL', 'ER Diagrams', 'Technical Writing'],
      budget: rupeesToPaise(500),
      deadline: daysFromNow(7),
      clientId,
      status: 'Open',
    },
  ];
}

/**
 * Idempotently seeds sample CampusCrew student accounts and starter tasks.
 */
async function runSeed() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI must be set in backend/.env before running the seed script.');
  }

  await connectDatabase(env.mongoUri);

  const passwordHash = await bcrypt.hash('Password@123', 10);
  const usersByEmail = new Map();

  for (const profile of DEMO_USERS) {
    let user = await User.findOne({ email: profile.email });
    if (!user) {
      user = await User.create({
        ...profile,
        passwordHash,
      });
      console.log(`[Seed] Created user: ${profile.email} (${profile.role})`);
    } else {
      console.log(`[Seed] Existing user skipped: ${profile.email}`);
    }
    usersByEmail.set(profile.email, user);
  }

  const clientUser = usersByEmail.get('rohan.client@campuscrew.dev');
  if (clientUser) {
    const existingCount = await Task.countDocuments({ clientId: clientUser._id });
    if (existingCount === 0) {
      await Task.insertMany(getSampleTasks(clientUser._id));
      console.log('[Seed] Created 3 starter Open marketplace tasks.');
    } else {
      console.log(`[Seed] Skipped tasks (${existingCount} already exist for client).`);
    }
  }
}

runSeed()
  .then(async () => {
    await disconnectDatabase();
    console.log('[Seed] Completed successfully.');
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[Seed Error]', err.message);
    await disconnectDatabase();
    process.exit(1);
  });
