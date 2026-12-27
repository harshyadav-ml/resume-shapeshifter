/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      '@prisma/client',
      '@prisma/adapter-better-sqlite3',
      'unpdf',
      'mammoth',
    ],
  },
};

export default nextConfig;
