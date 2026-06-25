export type NotificationType = "Success" | "Warning" | "Error" | "Information";

export interface Notification {
  title: string;
  message: string;
  type: NotificationType;
  timestamp: string;
  read: boolean;
}
