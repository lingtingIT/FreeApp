import { DatabaseManager } from './DatabaseManager';
import { Plan } from '../models/types';
import { generateUUID } from '../utils/uuid';
import { eachDayOfInterval, format, getDay, getDate, getDaysInMonth } from 'date-fns';

export class TaskGenerator {
  private static shouldGenerateForPlan(plan: Plan, config: any, date: Date, dateStr: string) {
    const dayOfWeek = getDay(date);
    const dayOfMonth = getDate(date);

    if (plan.repeat_type === 'once') return config.date === dateStr;
    if (plan.repeat_type === 'daily') return true;
    if (plan.repeat_type === 'weekly') {
      return config.daysOfWeek && Array.isArray(config.daysOfWeek) && config.daysOfWeek.includes(dayOfWeek);
    }
    if (plan.repeat_type === 'monthly') {
      if (!(config.daysOfMonth && Array.isArray(config.daysOfMonth))) return false;
      const daysInThisMonth = getDaysInMonth(date);
      const effectiveDays = config.daysOfMonth
        .map((d: unknown) => (typeof d === 'number' ? Math.min(Math.max(1, d), daysInThisMonth) : null))
        .filter((d: number | null) => d !== null) as number[];
      return effectiveDays.includes(dayOfMonth);
    }
    return false;
  }

  static async generateTasksForDate(date: Date) {
    const plans = await DatabaseManager.getPlans();
    const dateStr = format(date, 'yyyy-MM-dd');

    console.log(`Generating tasks for ${dateStr}`);

    for (const plan of plans) {
      let config: any = {};
      try {
        config = plan.repeat_config ? JSON.parse(plan.repeat_config) : {};
      } catch (e) {
        console.error('Failed to parse repeat_config for plan', plan.id, e);
        continue;
      }

      const shouldGenerate = this.shouldGenerateForPlan(plan, config, date, dateStr);

      if (shouldGenerate) {
        const exists = await DatabaseManager.checkTaskExists(plan.id, dateStr);
        if (!exists) {
          console.log(`Creating task for plan: ${plan.title}`);
          await DatabaseManager.createTask({
            id: generateUUID(),
            plan_id: plan.id,
            task_date: dateStr,
            status: 'pending',
            completed_at: null,
            created_at: new Date().toISOString()
          });
        } else {
            console.log(`Task already exists for plan: ${plan.title}`);
        }
      }
    }
  }

  static async generateTasksForRange(startDate: Date, endDate: Date) {
    const safeStart = startDate <= endDate ? startDate : endDate;
    const safeEnd = startDate <= endDate ? endDate : startDate;
    const days = eachDayOfInterval({ start: safeStart, end: safeEnd });
    for (const day of days) {
      await this.generateTasksForDate(day);
    }
  }

  static async generateDailyTasks() {
    await this.generateTasksForDate(new Date());
  }
}
