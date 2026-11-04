import type { ItemSource } from "../academic-items/types";

export interface ActivityEvent {
  id: string;
  title: string;
  content?: string;
  author?: string;
  courseCode: string;
  courseName: string;
  courseId?: string;
  source: ItemSource;
  timestamp: Date;
  isRead: boolean;
  relatedItemId?: string;
  isDemo: boolean;
}
