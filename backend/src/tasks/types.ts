export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  priority: Priority;
  done: boolean;
  /** Local calendar date as YYYY-MM-DD, or null when the task has no due date. */
  dueDate: string | null;
  createdAt: string;
}

export interface NewTask {
  title: string;
  priority: Priority;
  dueDate?: string | null;
}

export interface TaskPatch {
  title?: string;
  done?: boolean;
  /** A date sets the due date, null removes it. */
  dueDate?: string | null;
}

export interface TaskRepository {
  list(): Promise<Task[]>;
  get(id: number): Promise<Task | undefined>;
  create(input: NewTask): Promise<Task>;
  update(id: number, patch: TaskPatch): Promise<Task | undefined>;
  remove(id: number): Promise<boolean>;
}
