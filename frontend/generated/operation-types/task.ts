// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

/** One person (by id, by name or the caller); nobody unassigns the task. */
export interface AssignIn {
  /** The task's id. Give it, or its number or title in `task`. */
  id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
  /** Id of the staff member (Staff app). */
  member_id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
  /** true: assign it to the caller's own staff record. */
  to_me?: boolean;
}

export interface CommentIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The task's id. Give it, or its number or title in `task`. */
  task_id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
  /** The comment (up to 5000 characters). */
  text: string;
}

export interface CommentListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** The task's id. Give it, or its number or title in `task`. */
  task_id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
}

export interface CommentOut {
  id: string;
  task_id: string;
  text: string;
  author_id: string | null;
  author_name: string | null;
  created_at: string;
}

export interface DeletedOut {
  id: string;
}

export interface Page_CommentOut_ {
  rows: CommentOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_ProjectOut_ {
  rows: ProjectOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_TaskOut_ {
  rows: TaskOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface ProjectIn {
  /** Short code of the project, unique in the business (q3-audit). */
  code: string;
  /** Name of the project. */
  name: string;
  /** Colour of the project, as #RRGGBB; empty for none. */
  color?: string;
  /** Id of the staff member who owns the project. */
  owner_id?: string | null;
  /** Name of the staff member who owns the project, when the id is not known. */
  owner?: string | null;
}

export interface ProjectListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the code or the name. */
  search?: string | null;
  /** Keep the projects whose code contains this. */
  code?: string | null;
  /** Keep the projects whose name contains this. */
  name?: string | null;
  /** Keep the projects whose colour (#RRGGBB) contains this. */
  color?: string | null;
  /** true: only the active projects; false: only the inactive ones. */
  is_active?: boolean | null;
  /** Keep the projects of this owner (staff member id). */
  owner_id?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'code' | '-code' | 'name' | '-name' | 'color' | '-color' | 'is_active' | '-is_active' | 'owner_name' | '-owner_name' | 'task_count' | '-task_count' | 'open_task_count' | '-open_task_count' | 'created_at' | '-created_at' | 'id' | '-id';
}

export interface ProjectOut {
  id: string;
  code: string;
  name: string;
  color: string;
  is_active: boolean;
  owner_id: string | null;
  owner_name: string | null;
  task_count: number;
  open_task_count: number;
  created_at: string;
  updated_at: string;
}

/** Only the fields sent are changed; the code never changes (it is the project's key). */
export interface ProjectPatchIn {
  /** The project's id. Give it, or its code or name in `project`. */
  id?: string | null;
  /** The project's code or name, when its id is not known. */
  project?: string | null;
  /** New name. */
  name?: string | null;
  /** Colour of the project, as #RRGGBB; empty for none. */
  color?: string | null;
  /** false takes the project out of use (its tasks stay); true brings it back. */
  is_active?: boolean | null;
  /** Id of the staff member who owns the project. Send null to clear it. */
  owner_id?: string | null;
  /** Name of the owner, when the id is not known. */
  owner?: string | null;
}

export interface ProjectRefIn {
  /** The project's id. Give it, or its code or name in `project`. */
  id?: string | null;
  /** The project's code or name, when its id is not known. */
  project?: string | null;
}

export interface SetStatusIn {
  /** The task's id. Give it, or its number or title in `task`. */
  id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
  /** The new status: todo, in_progress, blocked, done or cancelled. */
  status: 'todo' | 'in_progress' | 'blocked' | 'done' | 'cancelled';
}

/** The subtasks of the task named by ``id`` or ``task``. */
export interface SubtaskListIn {
  /** The task's id. Give it, or its number or title in `task`. */
  id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
}

export interface TaskIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** What has to be done, in a short sentence. */
  title: string;
  /** Details of the task; empty for none. */
  description?: string;
  /** Priority: low, medium, high or urgent. */
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  /** The day it is due (YYYY-MM-DD); a date and time counts as its day in the business's time zone. */
  due_date?: string | null;
  /** The project's id. Give it, or its code or name in `project`. */
  project_id?: string | null;
  /** The project's code or name, when its id is not known. */
  project?: string | null;
  /** Id of the task this one is a subtask of. Give it, or its number or title in `parent`. */
  parent_id?: string | null;
  /** Number or title of the task this one is a subtask of, when its id is not known. */
  parent?: string | null;
  /** Id of the staff member who will do it. */
  assigned_to_id?: string | null;
  /** Name of the staff member who will do it, when the id is not known. */
  assignee?: string | null;
  /** Free labels of the task (at most 20, each up to 50 characters). */
  tags?: string[];
}

export interface TaskListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the number, title, description, assignee, project or tags. */
  search?: string | null;
  /** Keep the tasks whose number contains this. */
  number?: string | null;
  /** Keep the tasks whose title contains this. */
  title?: string | null;
  /** Keep the tasks in this status: todo, in_progress, blocked, done or cancelled. */
  status?: 'todo' | 'in_progress' | 'blocked' | 'done' | 'cancelled' | null;
  /** Keep the tasks of this priority. */
  priority?: 'low' | 'medium' | 'high' | 'urgent' | null;
  /** true: only open tasks (to do, in progress, blocked); false: only done or cancelled. */
  open?: boolean | null;
  /** true: only open tasks whose due date has passed (the business's today). */
  overdue?: boolean | null;
  /** Keep the tasks of this project (by id). */
  project_id?: string | null;
  /** Keep the tasks of this project, by its code or its name. */
  project?: string | null;
  /** Keep the tasks assigned to this staff member (by id). */
  assigned_to_id?: string | null;
  /** Keep the tasks whose assignee's name contains this (Ana, Ana López). */
  assignee?: string | null;
  /** true: only the tasks nobody is assigned to. */
  unassigned?: boolean | null;
  /** Keep the subtasks of this task (by id). */
  parent_id?: string | null;
  /** true: only tasks that are not a subtask. */
  top_level?: boolean | null;
  /** Keep the tasks with this tag. */
  tag?: string | null;
  /** Keep the tasks due on or after this day. */
  due_from?: string | null;
  /** Keep the tasks due on or before this day. */
  due_to?: string | null;
  /** Keep the tasks completed on or after this day. */
  completed_from?: string | null;
  /** Keep the tasks completed on or before this day. */
  completed_to?: string | null;
  /** Keep the tasks created on or after this day. */
  created_from?: string | null;
  /** Keep the tasks created on or before this day. */
  created_to?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'number' | '-number' | 'title' | '-title' | 'status' | '-status' | 'priority' | '-priority' | 'due_date' | '-due_date' | 'completed_at' | '-completed_at' | 'created_at' | '-created_at' | 'project_name' | '-project_name' | 'assignee_name' | '-assignee_name' | 'id' | '-id';
}

export interface TaskMineIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the number, the title or the tags. */
  search?: string | null;
  /** Only the tasks due within this many days from today (undated ones are left out). */
  due_within_days?: number | null;
}

export interface TaskOut {
  id: string;
  number: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'blocked' | 'done' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  project_id: string | null;
  project_name: string | null;
  project_color: string | null;
  parent_id: string | null;
  parent_number: string | null;
  parent_title: string | null;
  assigned_to_id: string | null;
  assignee_name: string | null;
  created_by_id: string | null;
  created_by_name: string | null;
  due_date: string | null;
  completed_at: string | null;
  tags: string[];
  subtask_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
  /** Whether the caller may change this task. */
  can_change: boolean;
}

/** Only the fields sent are changed. ``null`` clears ``due_date`` and ``project_id``. */
export interface TaskPatchIn {
  /** The task's id. Give it, or its number or title in `task`. */
  id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
  /** What has to be done, in a short sentence. */
  title?: string | null;
  /** Details of the task; empty for none. */
  description?: string | null;
  /** Priority: low, medium, high or urgent. */
  priority?: 'low' | 'medium' | 'high' | 'urgent' | null;
  /** The day it is due (YYYY-MM-DD); a date and time counts as its day in the business's time zone. Send null to clear it. */
  due_date?: string | null;
  /** The project's id. Give it, or its code or name in `project`. Send null to take it out. */
  project_id?: string | null;
  /** The project's code or name, when its id is not known. */
  project?: string | null;
  /** Free labels of the task (at most 20, each up to 50 characters). Replaces the list. */
  tags?: string[] | null;
}

export interface TaskRefIn {
  /** The task's id. Give it, or its number or title in `task`. */
  id?: string | null;
  /** The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known. */
  task?: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'task.comment.add': { input: CommentIn; output: CommentOut };
    'task.comment.list': { input: CommentListIn; output: Page_CommentOut_ };
    'task.project.create': { input: ProjectIn; output: ProjectOut };
    'task.project.delete': { input: ProjectRefIn; output: DeletedOut };
    'task.project.detail': { input: ProjectRefIn; output: ProjectOut };
    'task.project.list': { input: ProjectListIn; output: Page_ProjectOut_ };
    /** Only the fields sent are changed; the code never changes (it is the project's key). */
    'task.project.update': { input: ProjectPatchIn; output: ProjectOut };
    /** One person (by id, by name or the caller); nobody unassigns the task. */
    'task.task.assign': { input: AssignIn; output: TaskOut };
    'task.task.complete': { input: TaskRefIn; output: TaskOut };
    'task.task.create': { input: TaskIn; output: TaskOut };
    'task.task.delete': { input: TaskRefIn; output: DeletedOut };
    'task.task.detail': { input: TaskRefIn; output: TaskOut };
    'task.task.list': { input: TaskListIn; output: Page_TaskOut_ };
    'task.task.mine': { input: TaskMineIn; output: Page_TaskOut_ };
    'task.task.set_status': { input: SetStatusIn; output: TaskOut };
    /** The subtasks of the task named by ``id`` or ``task``. */
    'task.task.subtasks': { input: SubtaskListIn; output: Page_TaskOut_ };
    /** Only the fields sent are changed. ``null`` clears ``due_date`` and ``project_id``. */
    'task.task.update': { input: TaskPatchIn; output: TaskOut };
  }
}
