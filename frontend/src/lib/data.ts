// Public-site content. Learning-path outlines here are previews; full roadmaps, lessons and guides
// are loaded from the database. Platform numbers (learners, courses, jobs) come from /api/public/stats; there are no
// invented ratings or counts anywhere in this file.
import type { LucideIcon } from 'lucide-react';
import { Code2, Layout, Server, Layers, Smartphone, TabletSmartphone, Terminal, Coffee, FileCode2, PenTool, Megaphone, Database, BarChart3, ShieldCheck, Cloud, Cpu } from 'lucide-react';

const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`;

export interface PathInfo {
  slug: string; title: string; blurb: string; category: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced'; hours: number;
  badge?: string; icon: LucideIcon; from: string; to: string; image: string; stages: string[];
}

export const paths: PathInfo[] = [
  { slug: 'web-development', title: 'Web Development', blurb: 'Learn modern web development with React & Next.js.', category: 'Development', level: 'Beginner', hours: 12, badge: 'Bestseller', icon: Code2, from: '#3478F6', to: '#7C5CFF', image: u('1498050108023-c5249f4df085'),
    stages: ['Introduction to Web Development', 'HTML', 'CSS', 'JavaScript', 'React', 'Backend Development', 'Database', 'Projects and Portfolio'] },
  { slug: 'ui-ux-design', title: 'UI/UX Design', blurb: 'Create stunning user experiences with modern tools.', category: 'Design', level: 'Beginner', hours: 10, badge: 'New', icon: PenTool, from: '#10B981', to: '#3478F6', image: u('1581291518857-4e27b48ff24e'),
    stages: ['Design Foundations', 'User Research', 'Wireframing', 'Visual Design', 'Prototyping', 'Usability Testing', 'Portfolio Case Study'] },
  { slug: 'digital-marketing', title: 'Digital Marketing', blurb: 'Grow brands with proven strategies.', category: 'Marketing', level: 'Beginner', hours: 8, badge: 'Popular', icon: Megaphone, from: '#F59E0B', to: '#EF4444', image: u('1460925895917-afdab827c52f'),
    stages: ['Marketing Fundamentals', 'SEO', 'Content Marketing', 'Social Media', 'Email Marketing', 'Paid Ads', 'Analytics and Reporting'] },
  { slug: 'python-programming', title: 'Python Programming', blurb: 'Master Python from beginner to expert.', category: 'Programming', level: 'Beginner', hours: 15, icon: Terminal, from: '#3478F6', to: '#FBBF24', image: u('1526379095098-d400fd0bf935'),
    stages: ['Getting Started', 'Variables and Data Types', 'Control Flow', 'Functions', 'Data Structures', 'Files and Modules', 'Object-Oriented Python', 'Projects'] },
  { slug: 'javascript', title: 'JavaScript', blurb: 'The language of the web, from basics to async code.', category: 'Programming', level: 'Beginner', hours: 14, icon: FileCode2, from: '#FBBF24', to: '#F97316', image: u('1555066931-4365d14bab8c'),
    stages: ['Variables and Types', 'Operators and Conditions', 'Loops and Functions', 'Arrays and Objects', 'DOM and Events', 'Async JavaScript', 'Projects'] },
  { slug: 'frontend-development', title: 'Frontend Development', blurb: 'Build fast, accessible interfaces people enjoy using.', category: 'Development', level: 'Intermediate', hours: 16, icon: Layout, from: '#5796FF', to: '#7C5CFF', image: u('1461749280684-dccba630e2f6'),
    stages: ['HTML and CSS Mastery', 'JavaScript Essentials', 'React', 'State and Data Fetching', 'Accessibility and Performance', 'Testing', 'Frontend Projects'] },
  { slug: 'backend-development', title: 'Backend Development', blurb: 'Design APIs, services and secure server-side logic.', category: 'Development', level: 'Intermediate', hours: 16, icon: Server, from: '#06B6D4', to: '#3478F6', image: u('1517694712202-14dd9538aa97'),
    stages: ['How Servers Work', 'Node.js and Express', 'REST API Design', 'Authentication and Security', 'Databases', 'Testing and Deployment'] },
  { slug: 'full-stack-development', title: 'Full Stack Development', blurb: 'Ship complete products from database to browser.', category: 'Development', level: 'Advanced', hours: 30, icon: Layers, from: '#7C5CFF', to: '#EC4899', image: u('1522202176988-66273c2fd55f'),
    stages: ['Frontend Foundations', 'Backend Foundations', 'Databases and ORMs', 'Authentication', 'Deployment', 'Capstone Product'] },
  { slug: 'android-app-development', title: 'Android App Development', blurb: 'Build native Android apps with modern tooling.', category: 'Mobile', level: 'Intermediate', hours: 20, icon: Smartphone, from: '#22C55E', to: '#06B6D4', image: u('1512941937669-90a1b58e7e9c'),
    stages: ['Android Basics', 'Kotlin Fundamentals', 'Layouts and Compose', 'Navigation and State', 'Data and Networking', 'Publishing an App'] },
  { slug: 'mobile-app-development', title: 'Mobile App Development', blurb: 'Create cross-platform apps for iOS and Android.', category: 'Mobile', level: 'Intermediate', hours: 18, icon: TabletSmartphone, from: '#3478F6', to: '#22C55E', image: u('1551288049-bebda4e38f71'),
    stages: ['Mobile Fundamentals', 'Cross-platform Frameworks', 'UI Components', 'Device Features', 'APIs and Storage', 'App Store Release'] },
  { slug: 'java-programming', title: 'Java Programming', blurb: 'Object-oriented Java for real-world applications.', category: 'Programming', level: 'Beginner', hours: 18, icon: Coffee, from: '#EF4444', to: '#F59E0B', image: u('1515378791036-0648a3ef77b2'),
    stages: ['Java Basics', 'Control Flow and Methods', 'Object-Oriented Programming', 'Collections', 'Exceptions and Files', 'Projects'] },
  { slug: 'database-development', title: 'Database Development', blurb: 'Model, query and manage data with SQL and PostgreSQL.', category: 'Data', level: 'Beginner', hours: 10, icon: Database, from: '#0EA5E9', to: '#7C5CFF', image: u('1544383835-bda2bc66a55d'),
    stages: ['Database Concepts', 'SQL Queries', 'Tables and Relationships', 'Joins and Aggregation', 'Indexes and Performance', 'Design Project'] },
  { slug: 'data-analytics', title: 'Data Analytics', blurb: 'Turn raw data into clear answers with SQL, Python and charts.', category: 'Data', level: 'Beginner', hours: 10, badge: 'New', icon: BarChart3, from: '#06B6D4', to: '#7C5CFF', image: u('1544383835-bda2bc66a55d'),
    stages: ['Questions and Data Basics', 'Cleaning and Exploring Data', 'SQL and Python Analysis', 'Visualising and Presenting'] },
  { slug: 'cybersecurity-fundamentals', title: 'Cybersecurity Fundamentals', blurb: 'Protect accounts, networks and web applications.', category: 'Security', level: 'Beginner', hours: 10, badge: 'New', icon: ShieldCheck, from: '#10B981', to: '#3478F6', image: u('1517694712202-14dd9538aa97'),
    stages: ['Principles and Threats', 'Protecting Accounts and Devices', 'Network and Web Application Security', 'Response and Practical Review'] },
  { slug: 'cloud-and-devops', title: 'Cloud and DevOps', blurb: 'Ship software reliably with Git, containers and pipelines.', category: 'Infrastructure', level: 'Intermediate', hours: 12, badge: 'New', icon: Cloud, from: '#5796FF', to: '#EC4899', image: u('1526379095098-d400fd0bf935'),
    stages: ['Command Line and Version Control', 'Containers', 'Automation: CI and CD', 'Cloud, Monitoring and Deployment'] },
  { slug: 'machine-learning-ai', title: 'Artificial Intelligence and Machine Learning', blurb: 'Train, evaluate and responsibly use machine learning models.', category: 'AI', level: 'Intermediate', hours: 12, badge: 'New', icon: Cpu, from: '#7C5CFF', to: '#06B6D4', image: u('1526379095098-d400fd0bf935'),
    stages: ['Problems and Data', 'Supervised Learning and Evaluation', 'Neural Networks and Language Models', 'Responsible AI and Delivery'] },
];

// `to` is where a tile leads. Protected pages send logged-out visitors to the login page first. Community leads to the student project showcase, the platform's shared space.
export const features: { title: string; text: string; to?: string }[] = [
  { title: 'AI Career Assistant', text: 'Get personalized guidance', to: '/student/assistant' },
  { title: 'Skill Assessments', text: 'Test & improve skills', to: '/assessments' },
  { title: 'Learning Roadmap', text: 'Your personalized plan', to: '/courses' },
  { title: 'Portfolio Builder', text: 'Showcase your work', to: '/student/portfolio' },
  { title: 'Job & Internship', text: 'Find the right opportunity', to: '/jobs' },
  { title: 'Community', text: 'Learn together', to: '/projects' },
];
