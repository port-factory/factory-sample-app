import type pg from 'pg';
import type { NewTask, Task, TaskPatch, TaskRepository } from './types.js';

interface TaskRow {
  id: number;
  title: string;
  priority: Task['priority'];
  done: boolean;
  due_date: string | null;
  created_at: Date;
}

// due_date is formatted in SQL so a DATE never goes through a JS Date (and its time zone).
const COLUMNS =
  "id, title, priority, done, to_char(due_date, 'YYYY-MM-DD') AS due_date, created_at";

const toTask = (row: TaskRow): Task => ({
  id: row.id,
  title: row.title,
  priority: row.priority,
  done: row.done,
  dueDate: row.due_date,
  createdAt: row.created_at.toISOString(),
});

export class PgTaskRepository implements TaskRepository {
  constructor(private readonly pool: pg.Pool) {}

  async list() {
    const { rows } = await this.pool.query<TaskRow>(`SELECT ${COLUMNS} FROM tasks`);
    return rows.map(toTask);
  }

  async get(id: number) {
    const { rows } = await this.pool.query<TaskRow>(`SELECT ${COLUMNS} FROM tasks WHERE id = $1`, [
      id,
    ]);
    return rows[0] && toTask(rows[0]);
  }

  async create({ title, priority, dueDate }: NewTask) {
    const { rows } = await this.pool.query<TaskRow>(
      `INSERT INTO tasks (title, priority, due_date) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
      [title, priority, dueDate ?? null],
    );
    return toTask(rows[0]);
  }

  async update(id: number, { title, done, dueDate }: TaskPatch) {
    const { rows } = await this.pool.query<TaskRow>(
      `UPDATE tasks SET
         title = COALESCE($2, title),
         done = COALESCE($3, done),
         due_date = CASE WHEN $4 THEN $5::date ELSE due_date END
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, title ?? null, done ?? null, dueDate !== undefined, dueDate ?? null],
    );
    return rows[0] && toTask(rows[0]);
  }

  async remove(id: number) {
    const { rowCount } = await this.pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    return rowCount === 1;
  }
}
