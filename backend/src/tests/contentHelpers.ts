import fs from 'node:fs';
import path from 'node:path';
import { courseContentSchema, type CourseContent } from '../lib/courseSchema';

const dir = path.resolve(__dirname, '../../../content/courses');
export const PATHS = ['web-development', 'frontend-development', 'backend-development', 'full-stack-development', 'android-app-development', 'mobile-app-development',
  'python-programming', 'java-programming', 'javascript', 'ui-ux-design', 'digital-marketing', 'database-development', 'data-analytics', 'cybersecurity-fundamentals', 'cloud-and-devops', 'machine-learning-ai'];
export const COURSE_DIR = dir;
export const load = (slug: string): CourseContent => courseContentSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, `${slug}.json`), 'utf8')));
