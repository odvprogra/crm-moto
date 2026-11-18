export type ActionState = {
  message?: string;
  ok?: boolean;
  fieldErrors?: Record<string, string>;
};

export type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;
