export interface Plan {
  id: string;
  title: string;
  category: string;
  icon: string;
  details: string;
  priority: 'high' | 'medium' | 'low';
  repeat_type: 'once' | 'daily' | 'weekly' | 'monthly';
  repeat_config: string;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  plan_id: string;
  task_date: string;
  status: 'pending' | 'completed';
  completed_at: string | null;
  created_at: string;
}

export interface RepeatConfig {
  daysOfWeek?: number[];
  daysOfMonth?: number[];
}

export type RootStackParamList = {
  Main: undefined;
  CreatePlan: undefined;
  EditPlan: { planId: string };
};

export type TabParamList = {
  Today: undefined;
  Plans: undefined;
  Calendar: undefined;
};
