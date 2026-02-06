import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { Plan, Task } from '../models/types';

const DB_NAME = 'focusplan.db';
const STORAGE_VERSION = 3;
const WEB_VERSION_KEY = 'focusplan_storage_version';
const WEB_PLANS_KEY = 'focusplan_plans';
const WEB_TASKS_KEY = 'focusplan_tasks';
const WEB_TASK_ORDER_PREFIX = 'focusplan_task_order_';

class WebStorage {
  static plans: Plan[] = [];
  static tasks: Task[] = [];

  static save() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WEB_PLANS_KEY, JSON.stringify(this.plans));
      localStorage.setItem(WEB_TASKS_KEY, JSON.stringify(this.tasks));
    }
  }

  static load() {
    if (typeof localStorage !== 'undefined') {
      const p = localStorage.getItem(WEB_PLANS_KEY);
      const t = localStorage.getItem(WEB_TASKS_KEY);
      try {
        this.plans = p ? JSON.parse(p) : [];
      } catch {
        this.plans = [];
        localStorage.removeItem(WEB_PLANS_KEY);
      }
      try {
        const parsed = t ? JSON.parse(t) : [];
        this.tasks = Array.isArray(parsed) ? parsed : [];
        const map = new Map<string, Task>();
        for (const task of this.tasks) {
          const key = `${task.plan_id}|${task.task_date}`;
          const prev = map.get(key);
          if (!prev) {
            map.set(key, task);
            continue;
          }
          if (prev.status !== task.status) {
            map.set(key, prev.status === 'completed' ? prev : task);
            continue;
          }
          const prevTime = prev.created_at ? new Date(prev.created_at).getTime() : 0;
          const nextTime = task.created_at ? new Date(task.created_at).getTime() : 0;
          map.set(key, nextTime >= prevTime ? task : prev);
        }
        this.tasks = Array.from(map.values());
      } catch {
        this.tasks = [];
        localStorage.removeItem(WEB_TASKS_KEY);
      }
      this.save();
    }
  }

  static clear() {
    this.plans = [];
    this.tasks = [];
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(WEB_PLANS_KEY);
      localStorage.removeItem(WEB_TASKS_KEY);
      for (let i = localStorage.length - 1; i >= 0; i -= 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith(WEB_TASK_ORDER_PREFIX)) {
          localStorage.removeItem(key);
        }
      }
    }
  }
}

export class DatabaseManager {
  private static db: SQLite.SQLiteDatabase | null = null;

  static async getDB(): Promise<SQLite.SQLiteDatabase> {
    if (Platform.OS === 'web') {
      throw new Error('SQLite not supported on web');
    }
    if (!this.db) {
      this.db = await SQLite.openDatabaseAsync(DB_NAME);
    }
    return this.db;
  }

  static async initDB() {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        const v = localStorage.getItem(WEB_VERSION_KEY);
        if (v !== String(STORAGE_VERSION)) {
          WebStorage.clear();
          localStorage.setItem(WEB_VERSION_KEY, String(STORAGE_VERSION));
        }
      }
      WebStorage.load();
      return;
    }

    const db = await this.getDB();
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT
      );
      CREATE TABLE IF NOT EXISTS plans (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        icon TEXT NOT NULL,
        details TEXT,
        priority TEXT CHECK(priority IN ('high', 'medium', 'low')) DEFAULT 'medium',
        repeat_type TEXT CHECK(repeat_type IN ('once', 'daily', 'weekly', 'monthly')) DEFAULT 'once',
        repeat_config TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        plan_id TEXT NOT NULL,
        task_date DATE NOT NULL,
        status TEXT CHECK(status IN ('pending', 'completed')) DEFAULT 'pending',
        completed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS task_orders (
        task_date DATE NOT NULL,
        task_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        PRIMARY KEY (task_date, task_id)
      );
      CREATE INDEX IF NOT EXISTS idx_plans_category ON plans(category);
      CREATE INDEX IF NOT EXISTS idx_tasks_plan_id ON tasks(plan_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(task_date);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_plan_date ON tasks(plan_id, task_date);
      CREATE INDEX IF NOT EXISTS idx_task_orders_date ON task_orders(task_date);
    `);

    const row = await db.getFirstAsync<any>('SELECT value FROM meta WHERE key = ?', ['storage_version']);
    const v = row?.value as string | undefined;
    if (v !== String(STORAGE_VERSION)) {
      await db.runAsync('DELETE FROM tasks');
      await db.runAsync('DELETE FROM plans');
      await db.runAsync('DELETE FROM task_orders');
      await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', ['storage_version', String(STORAGE_VERSION)]);
    }
  }

  static async resetAllData() {
    if (Platform.OS === 'web') {
      WebStorage.clear();
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(WEB_VERSION_KEY, String(STORAGE_VERSION));
      }
      return;
    }

    const db = await this.getDB();
    await db.runAsync('DELETE FROM tasks');
    await db.runAsync('DELETE FROM plans');
    await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', ['storage_version', String(STORAGE_VERSION)]);
  }

  static async createPlan(plan: Plan) {
    if (Platform.OS === 'web') {
      WebStorage.plans.push(plan);
      WebStorage.save();
      return;
    }

    const db = await this.getDB();
    await db.runAsync(
      `INSERT INTO plans (id, title, category, icon, details, priority, repeat_type, repeat_config, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [plan.id, plan.title, plan.category, plan.icon, plan.details, plan.priority, plan.repeat_type, plan.repeat_config, plan.created_at, plan.updated_at]
    );
  }

  static async updatePlan(plan: Plan) {
    if (Platform.OS === 'web') {
      const idx = WebStorage.plans.findIndex(p => p.id === plan.id);
      if (idx >= 0) {
        WebStorage.plans[idx] = plan;
      } else {
        WebStorage.plans.push(plan);
      }
      WebStorage.save();
      return;
    }

    const db = await this.getDB();
    await db.runAsync(
      `UPDATE plans
       SET title = ?, category = ?, icon = ?, details = ?, priority = ?, repeat_type = ?, repeat_config = ?, updated_at = ?
       WHERE id = ?`,
      [plan.title, plan.category, plan.icon, plan.details, plan.priority, plan.repeat_type, plan.repeat_config, plan.updated_at, plan.id]
    );
  }

  static async getPlans(): Promise<Plan[]> {
    if (Platform.OS === 'web') {
      return [...WebStorage.plans].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    const db = await this.getDB();
    const result = await db.getAllAsync<Plan>('SELECT * FROM plans ORDER BY created_at DESC');
    return result as Plan[];
  }

  static async getPlan(id: string): Promise<Plan | null> {
    if (Platform.OS === 'web') {
      return WebStorage.plans.find(p => p.id === id) || null;
    }

    const db = await this.getDB();
    const result = await db.getFirstAsync<Plan>('SELECT * FROM plans WHERE id = ?', [id]);
    return result || null;
  }

  static async deletePlan(id: string) {
    if (Platform.OS === 'web') {
      WebStorage.plans = WebStorage.plans.filter(p => p.id !== id);
      WebStorage.tasks = WebStorage.tasks.filter(t => t.plan_id !== id);
      WebStorage.save();
      return;
    }

    const db = await this.getDB();
    await db.runAsync('DELETE FROM plans WHERE id = ?', [id]);
    await db.runAsync('DELETE FROM tasks WHERE plan_id = ?', [id]);
  }

  static async deletePendingTasksForPlanFromDate(planId: string, fromDate: string) {
    if (Platform.OS === 'web') {
      WebStorage.tasks = WebStorage.tasks.filter(t => !(t.plan_id === planId && t.status === 'pending' && t.task_date >= fromDate));
      WebStorage.save();
      return;
    }

    const db = await this.getDB();
    await db.runAsync('DELETE FROM tasks WHERE plan_id = ? AND status = ? AND task_date >= ?', [planId, 'pending', fromDate]);
  }

  static async createTask(task: Task) {
    if (Platform.OS === 'web') {
      if (WebStorage.tasks.some(t => t.plan_id === task.plan_id && t.task_date === task.task_date)) {
        return;
      }
      WebStorage.tasks.push(task);
      WebStorage.save();
      return;
    }

    const db = await this.getDB();
    await db.runAsync(
      `INSERT OR IGNORE INTO tasks (id, plan_id, task_date, status, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [task.id, task.plan_id, task.task_date, task.status, task.created_at]
    );
  }

  static async getTasksByDate(date: string): Promise<(Task & { plan: Plan })[]> {
    if (Platform.OS === 'web') {
      const tasks = WebStorage.tasks.filter(t => t.task_date === date);
      const result = tasks.map(t => {
        const plan = WebStorage.plans.find(p => p.id === t.plan_id);
        if (!plan) return null;
        return { ...t, plan };
      }).filter(item => item !== null) as (Task & { plan: Plan })[];

      const priorityMap = { high: 1, medium: 2, low: 3 };
      return result.sort((a, b) => priorityMap[a.plan.priority] - priorityMap[b.plan.priority]);
    }

    const db = await this.getDB();
    const result = await db.getAllAsync<any>(
      `SELECT t.*, 
              p.title as plan_title, p.category as plan_category, p.icon as plan_icon, p.priority as plan_priority
       FROM tasks t
       JOIN plans p ON t.plan_id = p.id
       WHERE t.task_date = ?
       ORDER BY 
         CASE p.priority 
           WHEN 'high' THEN 1 
           WHEN 'medium' THEN 2 
           WHEN 'low' THEN 3 
         END`,
      [date]
    );
    
    return result.map(row => ({
      id: row.id,
      plan_id: row.plan_id,
      task_date: row.task_date,
      status: row.status,
      completed_at: row.completed_at,
      created_at: row.created_at,
      plan: {
        id: row.plan_id,
        title: row.plan_title,
        category: row.plan_category,
        icon: row.plan_icon,
        priority: row.plan_priority,
      } as Plan
    }));
  }

  static async getTasksInRange(startDate: string, endDate: string): Promise<(Task & { plan: Plan })[]> {
    const start = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;

    if (Platform.OS === 'web') {
      const tasks = WebStorage.tasks.filter(t => t.task_date >= start && t.task_date <= end);
      const result = tasks.map(t => {
        const plan = WebStorage.plans.find(p => p.id === t.plan_id);
        if (!plan) return null;
        return { ...t, plan };
      }).filter(item => item !== null) as (Task & { plan: Plan })[];

      const priorityMap = { high: 1, medium: 2, low: 3 };
      return result.sort((a, b) => {
        if (a.task_date !== b.task_date) return a.task_date.localeCompare(b.task_date);
        return priorityMap[a.plan.priority] - priorityMap[b.plan.priority];
      });
    }

    const db = await this.getDB();
    const result = await db.getAllAsync<any>(
      `SELECT t.*, 
              p.title as plan_title, p.category as plan_category, p.icon as plan_icon, p.priority as plan_priority
       FROM tasks t
       JOIN plans p ON t.plan_id = p.id
       WHERE t.task_date BETWEEN ? AND ?
       ORDER BY t.task_date ASC,
         CASE p.priority 
           WHEN 'high' THEN 1 
           WHEN 'medium' THEN 2 
           WHEN 'low' THEN 3 
         END`,
      [start, end]
    );

    return result.map(row => ({
      id: row.id,
      plan_id: row.plan_id,
      task_date: row.task_date,
      status: row.status,
      completed_at: row.completed_at,
      created_at: row.created_at,
      plan: {
        id: row.plan_id,
        title: row.plan_title,
        category: row.plan_category,
        icon: row.plan_icon,
        priority: row.plan_priority,
      } as Plan
    }));
  }

  static async updateTaskStatus(id: string, status: 'pending' | 'completed') {
    if (Platform.OS === 'web') {
      const task = WebStorage.tasks.find(t => t.id === id);
      if (task) {
        task.status = status;
        task.completed_at = status === 'completed' ? new Date().toISOString() : null;
        WebStorage.save();
      }
      return;
    }

    const db = await this.getDB();
    const completedAt = status === 'completed' ? new Date().toISOString() : null;
    await db.runAsync(
      'UPDATE tasks SET status = ?, completed_at = ? WHERE id = ?',
      [status, completedAt, id]
    );
  }

  static async getTaskOrderForDate(date: string): Promise<string[]> {
    if (Platform.OS === 'web') {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(`${WEB_TASK_ORDER_PREFIX}${date}`);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((v: any) => typeof v === 'string') : [];
      } catch {
        localStorage.removeItem(`${WEB_TASK_ORDER_PREFIX}${date}`);
        return [];
      }
    }

    const db = await this.getDB();
    const rows = await db.getAllAsync<any>('SELECT task_id FROM task_orders WHERE task_date = ? ORDER BY position ASC', [date]);
    return rows.map(r => String(r.task_id)).filter(Boolean);
  }

  static async setTaskOrderForDate(date: string, orderedTaskIds: string[]) {
    const ids = orderedTaskIds.filter((id, idx) => typeof id === 'string' && id && orderedTaskIds.indexOf(id) === idx);
    if (Platform.OS === 'web') {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(`${WEB_TASK_ORDER_PREFIX}${date}`, JSON.stringify(ids));
      return;
    }

    const db = await this.getDB();
    await db.runAsync('DELETE FROM task_orders WHERE task_date = ?', [date]);
    for (let i = 0; i < ids.length; i += 1) {
      await db.runAsync('INSERT OR REPLACE INTO task_orders (task_date, task_id, position) VALUES (?, ?, ?)', [date, ids[i], i]);
    }
  }

  static async getCompletedTasks(): Promise<(Task & { plan: Plan })[]> {
    if (Platform.OS === 'web') {
      const tasks = WebStorage.tasks.filter(t => t.status === 'completed');
      const result = tasks.map(t => {
        const plan = WebStorage.plans.find(p => p.id === t.plan_id);
        if (!plan) return null;
        return { ...t, plan };
      }).filter(item => item !== null) as (Task & { plan: Plan })[];
      
      return result.sort((a, b) => {
        const timeA = a.completed_at ? new Date(a.completed_at).getTime() : 0;
        const timeB = b.completed_at ? new Date(b.completed_at).getTime() : 0;
        return timeB - timeA;
      });
    }

    const db = await this.getDB();
    const result = await db.getAllAsync<any>(
      `SELECT t.*, 
              p.title as plan_title, p.category as plan_category, p.icon as plan_icon, p.priority as plan_priority
       FROM tasks t
       JOIN plans p ON t.plan_id = p.id
       WHERE t.status = 'completed'
       ORDER BY t.completed_at DESC`
    );
    
    return result.map(row => ({
      id: row.id,
      plan_id: row.plan_id,
      task_date: row.task_date,
      status: row.status,
      completed_at: row.completed_at,
      created_at: row.created_at,
      plan: {
        id: row.plan_id,
        title: row.plan_title,
        category: row.plan_category,
        icon: row.plan_icon,
        priority: row.plan_priority,
      } as Plan
    }));
  }
  
  static async checkTaskExists(planId: string, date: string): Promise<boolean> {
      if (Platform.OS === 'web') {
          return WebStorage.tasks.some(t => t.plan_id === planId && t.task_date === date);
      }

      const db = await this.getDB();
      const result = await db.getFirstAsync('SELECT id FROM tasks WHERE plan_id = ? AND task_date = ?', [planId, date]);
      return !!result;
  }
}
