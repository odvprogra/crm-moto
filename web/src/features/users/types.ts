export type User = {
  id: string;
  fullName: string;
  email: string;
  roles: string[];
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
};

export type UserFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};
