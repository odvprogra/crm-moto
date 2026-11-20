export type LoginResponse = {
  accessToken: string;
  expiresAt: string;
  user: { id: string; fullName: string; email: string; roles: string[] };
};

export type LoginFormState = {
  message?: string;
  values?: { email?: string };
};
