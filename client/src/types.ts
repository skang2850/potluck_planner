// Shapes of what the server returns. Keep these in sync with server/prisma/schema.prisma.

// GET /api/me
export type User = {
  id: number;
  firebaseUid: string;
  email: string;
  name: string;
};
