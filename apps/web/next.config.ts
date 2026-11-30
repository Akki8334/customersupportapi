import type { NextConfig } from 'next';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });
const config: NextConfig = { transpilePackages: ['@supportai/database'] };
export default config;
