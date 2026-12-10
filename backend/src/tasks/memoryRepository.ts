import type { NewTask, Task, TaskPatch, TaskRepository } from './types.js';

export class InMemoryTaskRepository implements TaskRepository {
  private tasks = new Map<number, Task>();
  private nextId = 1;

  async list() {
    return [...this.tasks.values()];
  }

  async get(id: number) {
    return this.tasks.get(id);
  }

  async create(input: NewTask) {
    const task: Task = {
      id: this.nextId++,
      title: input.title,
      priority: input.priority,
      dueDate: input.dueDate ?? null,
      done: false,
      createdAt: new Date().toISOString(),
    };
    this.tasks.set(task.id, task);
    return task;
  }

  async update(id: number, patch: TaskPatch) {
    const task = this.tasks.get(id);
    if (!task) return undefined;
    const updated = { ...task, ...patch };
    this.tasks.set(id, updated);
    return updated;
  }

  async remove(id: number) {
    return this.tasks.delete(id);
  }
}
