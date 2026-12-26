// Shapes of what the server returns. Keep these in sync with server/prisma/schema.prisma.

// GET /api/me
export type User = {
  id: number;
  firebaseUid: string;
  email: string;
  name: string;
  // When they last saved the allergy survey; null = never (show a reminder).
  restrictionsSetAt: string | null;
};
