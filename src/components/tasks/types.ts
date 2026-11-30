export interface Subtask {
  id: number;
  task_id?: number;
  title: string;
  is_completed: boolean;
  order: number;
}

export interface TagItem {
  id: number;
  name: string;
  color?: string;
}

export interface TaskDependency {
  id: number;
  title: string;
  status: string;
}

export interface Task {
  id: number;
  user_id?: number;
  assigned_to?: number | null;
  title: string;
  description?: string | null;
  status: 'todo' | 'in_progress' | 'in_review' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date?: string | null;
  start_date?: string | null;
  project_id?: number | null;
  category_id?: number | null;
  goal_id?: number | null;
  order?: number;
  requires_report?: boolean;
  requires_review?: boolean;
  is_recurring?: boolean;
  recurrence_pattern?: 'daily' | 'weekly' | 'monthly' | null;
  subtasks?: Subtask[];
  tags?: TagItem[];
  project?: { id: number; title: string; color?: string };
  category?: { id: number; name: string; color?: string };
  goal?: { id: number; title: string };
  dependencies?: TaskDependency[];
  dependents?: TaskDependency[];
  assignee?: { id: number; name: string; email?: string; avatar?: string | null };
}

export interface ProjectMilestoneItem {
  id: number;
  project_id: number;
  title: string;
  due_date?: string | null;
  is_completed: boolean;
  order?: number;
}

export interface ProjectItem {
  id: number;
  title: string;
  status?: string;
  color?: string;
}

export interface UserItem {
  id: number;
  name: string;
  email: string;
  role?: string;
}

export interface CategoryItem {
  id: number;
  name: string;
  color?: string;
}
