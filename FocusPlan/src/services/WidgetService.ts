import { NativeModules } from 'react-native';
import { DatabaseManager } from './DatabaseManager';
import { format } from 'date-fns';

export class WidgetService {
  static async updateWidgetData() {
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const tasks = await DatabaseManager.getTasksByDate(today);
      const completedTasks = tasks.filter(t => t.status === 'completed');
      
      const widgetData = {
        tasks: tasks.slice(0, 3).map(t => ({
          title: t.plan.title,
          status: t.status,
          priority: t.plan.priority
        })),
        completedCount: completedTasks.length,
        totalCount: tasks.length,
        lastUpdated: new Date().toISOString()
      };

      console.log('Widget Data Updated:', widgetData);
    } catch (e) {
      console.error('Failed to update widget data', e);
    }
  }
}
