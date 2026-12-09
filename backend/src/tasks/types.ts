export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  priority: Priority;
  done: boolean;
  createdAt: string;
}

export interface NewTask {
  title: string;
  priority: Priority;
}

export interface TaskPatch {
  title?: string;
  done?: boolean;
}

export interface TaskRepository {
  list(): Promise<Task[]>;
  get(id: number): Promise<Task | undefined>;
  create(input: NewTask): Promise<Task>;
  update(id: number, patch: TaskPatch): Promise<Task | undefined>;
  remove(id: number): Promise<boolean>;
}
