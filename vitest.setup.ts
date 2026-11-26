import '@testing-library/jest-dom';

process.env.DATABASE_URL = process.env.DATABASE_URL || "mysql://root:@localhost:3306/compliance_db";
process.env.NEXT_AUTH_SECRET = process.env.NEXT_AUTH_SECRET || "test-secret-at-least-32-characters-long";
process.env.AUTH_SECRET = process.env.AUTH_SECRET || "test-secret-at-least-32-characters-long";
