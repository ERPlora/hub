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
  /** The comment's id. */
  id: string;
  /** Id of the task the comment is on. */
  task_id: string;
  /** What the comment says. */
  text: string;
  /** Id of the business's user who wrote it; null when it is not known. */
  author_id: string | null;
  /** Name of the person who wrote it, as the Hub shows people; null when it is not known. */
  author_name: string | null;
  /** When it was written (ISO 8601 date and time, in UTC). */
  created_at: string;
}

export interface DeletedOut {
  /** Id of the task or the project that was deleted. */
  id: string;
}

export interface Page_CommentOut_ {
  /** The rows of this page, in the list's order. */
  rows: CommentOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped before this page, as asked. */
  offset: number;
}

export interface Page_ProjectOut_ {
  /** The rows of this page, in the list's order. */
  rows: ProjectOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped before this page, as asked. */
  offset: number;
}

export interface Page_TaskOut_ {
  /** The rows of this page, in the list's order. */
  rows: TaskOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped before this page, as asked. */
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
  /** The project's id. */
  id: string;
  /** Short code of the project, unique in the business whatever its case; it never changes. */
  code: string;
  /** Name of the project. */
  name: string;
  /** Colour of the project, as #RRGGBB; empty for none. */
  color: string;
  /** false: taken out of use (its tasks stay); true: in use. */
  is_active: boolean;
  /** Id of the staff member (Staff app) who owns it; null for none. */
  owner_id: string | null;
  /** Full name of the owner; null for none. */
  owner_name: string | null;
  /** How many of its tasks the caller sees. */
  task_count: number;
  /** How many of those are open: to do, in progress or blocked. */
  open_task_count: number;
  /** When it was created (ISO 8601 date and time, in UTC). */
  created_at: string;
  /** When it last changed (ISO 8601 date and time, in UTC). */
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
  /** Keep the tasks due on or after this day (YYYY-MM-DD; a date and time counts as its day in the business's time zone). */
  due_from?: string | null;
  /** Keep the tasks due on or before this day (YYYY-MM-DD; a date and time counts as its day in the business's time zone). */
  due_to?: string | null;
  /** Keep the tasks completed on or after this day (YYYY-MM-DD; a date and time counts as its day in the business's time zone). */
  completed_from?: string | null;
  /** Keep the tasks completed on or before this day (YYYY-MM-DD; a date and time counts as its day in the business's time zone). */
  completed_to?: string | null;
  /** Keep the tasks created on or after this day (YYYY-MM-DD; a date and time counts as its day in the business's time zone). */
  created_from?: string | null;
  /** Keep the tasks created on or before this day (YYYY-MM-DD; a date and time counts as its day in the business's time zone). */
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
  /** The task's id. */
  id: string;
  /** The task's number, unique in the business: TSK-, the day it was created (YYYYMMDD, the business's calendar) and its order on that day (TSK-20270104-0003). */
  number: string;
  /** What has to be done, in a short sentence. */
  title: string;
  /** Details of the task; empty when it has none. */
  description: string;
  /** todo: not started; in_progress: someone is on it; blocked: waiting on something; done: finished (completed_at says when); cancelled: it will not be done. Done and cancelled are the closed ones. */
  status: 'todo' | 'in_progress' | 'blocked' | 'done' | 'cancelled';
  /** Priority: low, medium, high or urgent. */
  priority: 'low' | 'medium' | 'high' | 'urgent';
  /** Id of the project the task belongs to; null when it has none. */
  project_id: string | null;
  /** Name of that project; null when the task has none. */
  project_name: string | null;
  /** Colour of that project, as #RRGGBB or empty when it has none; null when the task has no project. */
  project_color: string | null;
  /** Id of the task this one is a subtask of; null for a top-level task. */
  parent_id: string | null;
  /** Number of the parent task; null for a top-level task or when the caller does not see the parent. */
  parent_number: string | null;
  /** Title of the parent task; null for a top-level task or when the caller does not see the parent. */
  parent_title: string | null;
  /** Id of the staff member (Staff app) who will do it; null when nobody is assigned. */
  assigned_to_id: string | null;
  /** Full name of that staff member (Ana López); null when nobody is assigned. */
  assignee_name: string | null;
  /** Id of the business's user who created the task; null when it is not known. */
  created_by_id: string | null;
  /** Name of the person who created the task, as the Hub shows people; null when it is not known. */
  created_by_name: string | null;
  /** The day it is due (YYYY-MM-DD, the business's calendar); null for none. */
  due_date: string | null;
  /** When it was marked done (ISO 8601 date and time, in UTC); null unless the status is done. */
  completed_at: string | null;
  /** Free labels of the task, in the order they were given. */
  tags: string[];
  /** How many of its subtasks the caller sees. */
  subtask_count: number;
  /** How many comments its thread has. */
  comment_count: number;
  /** When it was created (ISO 8601 date and time, in UTC). */
  created_at: string;
  /** When it last changed (ISO 8601 date and time, in UTC). */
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
    /** Adds a comment to the thread of a task the caller may change, signed by the caller; a comment cannot be edited and goes only with its task. The task is named by its id, number or title; a retry with the same ``attempt_key`` answers the comment it made. */
    'task.comment.add': { input: CommentIn; output: CommentOut };
    /** Lists the comments of one task (named by its id, number or title), the newest first, with who wrote each one. */
    'task.comment.list': { input: CommentListIn; output: Page_CommentOut_ };
    /** Creates a project to group related tasks, with a code no other project has (whatever its case), a name and an optional colour and owner. A code already taken is refused with 409 ``task.project_exists``; the owner may be named by id or by name. */
    'task.project.create': { input: ProjectIn; output: ProjectOut };
    /** Deletes a project for good; its tasks stay, without a project. */
    'task.project.delete': { input: ProjectRefIn; output: DeletedOut };
    /** Returns one task project, named by its id, its code or its name, with its owner and how many of its tasks (and open ones) the caller sees. */
    'task.project.detail': { input: ProjectRefIn; output: ProjectOut };
    /** Lists the task projects with their code, colour, owner, whether they are active and how many of their tasks (and open ones) the caller sees. Filters by text, code, name, colour, active or owner, and sorts by any column. */
    'task.project.list': { input: ProjectListIn; output: Page_ProjectOut_ };
    /** Changes a project's name, colour or owner, or takes it out of use (``is_active`` false) and back; only the fields sent change and the code never does. */
    'task.project.update': { input: ProjectPatchIn; output: ProjectOut };
    /** Assigns a task to one active staff member, by id, by name or to the caller (``to_me``), in place of whoever had it; with no person given, nobody is assigned. */
    'task.task.assign': { input: AssignIn; output: TaskOut };
    /** Marks an open task as done and stamps when; a task already done or cancelled is refused with 409 ``task.task_already_closed`` and left as it was. */
    'task.task.complete': { input: TaskRefIn; output: TaskOut };
    /** Creates a task for the team, born to do and numbered TSK-<day>-<NNNN>, optionally assigned, dated, tagged, in a project or as a subtask of another task. A subtask with no project of its own takes its parent's. The project, the parent and the assignee may be named by id or in words; a retry with the same ``attempt_key`` answers the task it made. */
    'task.task.create': { input: TaskIn; output: TaskOut };
    /** Deletes a task for good, with every subtask under it and all their comments. */
    'task.task.delete': { input: TaskRefIn; output: DeletedOut };
    /** Returns one task the caller sees, named by its id, its number (TSK-20270104-0003) or its title, with its project, parent, assignee and counts. A title matches exactly before partly, and an open task before a closed one; when several fit, it answers 409 ``task.ambiguous_task`` naming them. */
    'task.task.detail': { input: TaskRefIn; output: TaskOut };
    /** Lists the team's tasks a page at a time, with their status, priority, due date, assignee and project; an employee gets only their own. An employee's own are the ones assigned to them or created by them. Filters by text, status, priority, open or overdue, project, assignee or nobody, tag, parent and due, completed or created days, and sorts by any column. For the caller's own open to-do list, ``task.task.mine``. */
    'task.task.list': { input: TaskListIn; output: Page_TaskOut_ };
    /** Lists the caller's own open tasks (assigned to their staff record), the soonest due first and the undated ones last. Unlike ``task.task.list`` it leaves out closed tasks and the ones the caller only created; ``due_within_days`` keeps only the ones due within that many days of the business's today. */
    'task.task.mine': { input: TaskMineIn; output: Page_TaskOut_ };
    /** Moves a task to any status: todo, in_progress, blocked, done or cancelled; done stamps when it was completed and leaving done clears it. Unlike ``task.task.complete`` it also reopens a closed task; the status it already has changes nothing. */
    'task.task.set_status': { input: SetStatusIn; output: TaskOut };
    /** Lists the subtasks of one task (named by its id, number or title) that the caller sees, in the order they were added. */
    'task.task.subtasks': { input: SubtaskListIn; output: Page_TaskOut_ };
    /** Changes a task's title, description, priority, due date, project or tags; only the fields sent change, and null clears the due date or the project. The status, the assignee and the comments have their own operations: ``task.task.set_status``, ``task.task.assign`` and ``task.comment.add``. */
    'task.task.update': { input: TaskPatchIn; output: TaskOut };
  }
}
