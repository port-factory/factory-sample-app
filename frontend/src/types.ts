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

export interface TaskListResponse {
  tasks: Task[];
  summary: { total: number; done: number; open: number };
}
