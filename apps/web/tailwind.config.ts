import type { Config } from 'tailwindcss';
export default { content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'], theme: { extend: { colors: { ink: '#172033', muted: '#748096', brand: '#6258e8', canvas: '#f6f7fb' }, boxShadow: { soft: '0 8px 28px rgba(24,32,54,.05)' } } }, plugins: [] } satisfies Config;
